import { jsonResponse } from 'libs/apiResponse';
import type { HttpRequest, HttpResponse } from 'libs/http';

import { generateAccessToken, verifyAccessToken } from '../../utils/jwtHelpers';
import { JobScheduler } from '../../../../libs/jobs/cronScheduler';
import type { CredentialSubjectPort } from '../../application/ports/CredentialSubjectPort';
import { emitOrganizationLogin, emitOrganizationRegistered } from '../../domain/events/emitIdentityEvent';
import {
  orgCredentialPort,
  logoutSessionUseCase,
  customerCredentialPort,
  issueOrganizationTokenPairUseCase,
  renewOrganizationAccessTokenUseCase,
  cleanupExpiredTokensUseCase,
} from '../../application/wired';
import { IssueTokenPairCommand } from '../../application/useCases/token/IssueTokenPair';
import { RenewAccessTokenCommand } from '../../application/useCases/token/RenewAccessToken';
import { getSecret } from '../../../../libs/secrets';
import { checkPermission } from '../../../../libs/rbac/checkPermission';
import { buildContextFromRequest } from '../../../../libs/rbac/middleware';
import { isAccessTokenBlacklisted } from '../../../../libs/auth';

const PASSWORD_RESET_RESPONSE_MESSAGE = 'If an account exists with that email, a password reset link has been sent';
const VALID_AUTH_USER_TYPES = new Set(['customer', 'organization']);

function isDevOrTestEnv(): boolean {
  return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';
}

function authorizeAuthManagement<P = Record<string, string>, Q = unknown, B = unknown>(
  req: HttpRequest<P, Q, B>,
  action: 'view' | 'manage',
  target?: { userType: string; userId?: string },
): { status: number; message: string } | null {
  const user = req.user;
  if (!user) {
    return { status: 401, message: 'Authentication required' };
  }

  if (target && !VALID_AUTH_USER_TYPES.has(target.userType)) {
    return { status: 400, message: 'userType must be "customer" or "organization"' };
  }

  const isPlatformAdmin = user.type === 'admin' || user.role === 'ADMIN';
  if (isPlatformAdmin) {
    return null;
  }

  // An organization-owner JWT carries role='organization'. Any other RBAC role
  // (e.g. VIEWER, CASHIER, MANAGER, SUPPORT, OPERATIONS) must explicitly pass RBAC.
  const isOrgOwner = user.role === 'organization';
  if (!isOrgOwner) {
    const ctx = buildContextFromRequest(req as unknown as HttpRequest);
    const perm = checkPermission(ctx, 'user', action);
    if (!perm.allowed) {
      return { status: 403, message: 'Insufficient permissions' };
    }
  }

  // Non-admin callers may never inspect or mutate a different organization's credentials.
  if (target?.userType === 'organization') {
    const callerOrgId = user.organizationId || user.id;
    if (!callerOrgId || !target.userId || target.userId !== callerOrgId) {
      return { status: 403, message: 'Forbidden: cannot manage another organization account' };
    }
  }

  return null;
}

// Environment configuration
const ORGANIZATION_JWT_SECRET = getSecret('ORGANIZATION_JWT_SECRET');
const ACCESS_TOKEN_DURATION = process.env.JWT_EXPIRES_IN || '7d';

const orgPort: CredentialSubjectPort = orgCredentialPort;
const customerPort: CredentialSubjectPort = customerCredentialPort;

interface LoginBody {
  email: string;
  password: string;
}

interface RegisterBody {
  email: string;
  password: string;
  name: string;
  phone?: string;
  website?: string;
  description?: string;
}

interface RefreshTokenBody {
  refreshToken: string;
}

interface TokenBody {
  token: string;
}

interface EmailBody {
  email: string;
}

interface ResetPasswordBody {
  token: string;
  newPassword?: string;
  password?: string;
}

/**
 * Authenticates a organization and returns a basic JWT token
 * Use this for simple session-based auth
 */
export const loginOrganization = async (req: HttpRequest<Record<string, string>, unknown, LoginBody>, res: HttpResponse): Promise<void> => {
  const { email, password } = req.body;

  // Validate required fields
  if (!email || !password) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Email and password are required',
    });
    return;
  }

  // Authenticate organization
  const subject = await orgPort.authenticate(email, password);
  if (!subject) {
    jsonResponse(res, 401, {
      success: false,
      message: 'Invalid email or password',
    });
    return;
  }

  // Check organization account status
  if (subject.status !== 'active') {
    jsonResponse(res, 403, {
      success: false,
      message: `Your account is ${subject.status}. Please contact support for assistance.`,
    });
    return;
  }

  // Emit login event
  emitOrganizationLogin({
    organizationId: subject.id,
    email: subject.email,
    name: subject.name || '',
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  // Generate access token
  const accessToken = generateAccessToken({
    userId: subject.id,
    userEmail: subject.email,
    userRole: 'organization',
    jwtSecret: ORGANIZATION_JWT_SECRET,
    expiresIn: ACCESS_TOKEN_DURATION,
  });

  jsonResponse(res, 200, {
    success: true,
    accessToken,
    organization: {
      id: subject.id,
      email: subject.email,
      name: subject.name,
      status: subject.status,
    },
  });
};

/**
 * Registers a new organization account
 * New accounts start with 'pending' status and require admin approval
 */
export const registerOrganization = async (
  req: HttpRequest<Record<string, string>, unknown, RegisterBody>,
  res: HttpResponse,
): Promise<void> => {
  const { email, password, name, phone, website: _website, description: _description } = req.body;

  // Validate required fields
  if (!email || !password || !name) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Email, password, and business name are required',
    });
    return;
  }

  // Check for existing organization
  const existing = await orgPort.findByEmail(email);
  if (existing) {
    jsonResponse(res, 409, {
      success: false,
      message: 'A organization account with this email already exists',
    });
    return;
  }

  // Create new organization with pending status
  const newSubject = await orgPort.createWithPassword({
    name,
    email,
    phone,
    password,
    status: 'pending',
  });

  // Emit registration event
  emitOrganizationRegistered({
    organizationId: newSubject.id,
    email: newSubject.email,
    name: newSubject.name || '',
    status: newSubject.status || 'pending',
  });

  jsonResponse(res, 201, {
    success: true,
    message: 'organization account created successfully. Your account is pending approval.',
    organization: {
      id: newSubject.id,
      email: newSubject.email,
      name: newSubject.name,
      status: newSubject.status,
    },
  });
};

/**
 * Issues both access and refresh tokens for headless/mobile clients
 * More secure than simple login as refresh tokens can be revoked
 */
export const issueTokenPair = async (req: HttpRequest<Record<string, string>, unknown, LoginBody>, res: HttpResponse): Promise<void> => {
  const { email, password } = req.body;
  const result = await issueOrganizationTokenPairUseCase.execute(
    new IssueTokenPairCommand(email, password, req.headers['user-agent'] || null, req.ip || null),
  );

  jsonResponse(res, 200, {
    success: true,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    tokenType: 'Bearer',
    expiresIn: result.expiresIn,
    organization: {
      id: result.subject.id,
      email: result.subject.email,
      name: result.subject.name,
    },
  });
};

/**
 * Refreshes an expired access token using a valid refresh token
 */
export const renewAccessToken = async (
  req: HttpRequest<Record<string, string>, unknown, RefreshTokenBody>,
  res: HttpResponse,
): Promise<void> => {
  const { refreshToken } = req.body;
  const result = await renewOrganizationAccessTokenUseCase.execute(new RenewAccessTokenCommand(refreshToken, req.ip));

  jsonResponse(res, 200, {
    success: true,
    accessToken: result.accessToken,
    tokenType: 'Bearer',
    expiresIn: result.expiresIn,
  });
};

/**
 * Validates a organization access token
 */
export const checkTokenValidity = async (
  req: HttpRequest<Record<string, string>, unknown, TokenBody>,
  res: HttpResponse,
): Promise<void> => {
  const { token } = req.body;

  if (!token) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Token is required',
    });
    return;
  }

  // Verify token signature, expiration, tokenUse, and revocation status
  const decodedPayload = verifyAccessToken(token, ORGANIZATION_JWT_SECRET);

  if (
    !decodedPayload ||
    decodedPayload.tokenUse === 'refresh' ||
    decodedPayload.role !== 'organization' ||
    (await isAccessTokenBlacklisted(token, decodedPayload.jti, decodedPayload.iat, 'organization', decodedPayload.id))
  ) {
    jsonResponse(res, 401, {
      success: false,
      valid: false,
      message: 'Token is invalid or has expired',
    });
    return;
  }

  jsonResponse(res, 200, {
    success: true,
    valid: true,
    organization: {
      id: decodedPayload.id,
      email: decodedPayload.email,
      role: decodedPayload.role,
    },
  });
};

/**
 * Initiates password reset flow by generating a reset token
 */
export const requestPasswordReset = async (
  req: HttpRequest<Record<string, string>, unknown, EmailBody>,
  res: HttpResponse,
): Promise<void> => {
  const { email } = req.body;

  if (!email) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Email is required',
    });
    return;
  }

  const subject = await orgPort.findByEmail(email);

  // Always return success to prevent email enumeration attacks
  if (!subject?.id) {
    jsonResponse(res, 200, {
      success: true,
      message: PASSWORD_RESET_RESPONSE_MESSAGE,
    });
    return;
  }

  // Generate secure reset token
  const resetToken = await orgPort.createPasswordResetToken(subject.id);

  // Send password reset email
  await JobScheduler.scheduleEmail({
    to: email,
    subject: 'Password Reset Request',
    template: 'password-reset',
    data: { resetToken, email },
  });

  jsonResponse(res, 200, {
    success: true,
    message: PASSWORD_RESET_RESPONSE_MESSAGE,
    ...(isDevOrTestEnv() ? { resetToken } : {}),
  });
};

/**
 * Completes password reset using a valid reset token
 */
export const resetPassword = async (
  req: HttpRequest<Record<string, string>, unknown, ResetPasswordBody>,
  res: HttpResponse,
): Promise<void> => {
  const { token, newPassword, password } = req.body;
  const finalPassword = newPassword || password;

  if (!token || !finalPassword) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Reset token and new password are required',
    });
    return;
  }

  if (finalPassword.length < 8) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Password must be at least 8 characters long',
    });
    return;
  }

  // Verify reset token and get organization ID
  const organizationId = await orgPort.verifyPasswordResetToken(token);
  if (!organizationId) {
    jsonResponse(res, 400, {
      success: false,
      message: 'Password reset token is invalid or has expired',
    });
    return;
  }

  // Update organization password and revoke existing refresh tokens
  await orgPort.changePassword(organizationId, finalPassword);
  await logoutSessionUseCase.revokeAllForUser(organizationId, 'organization');

  jsonResponse(res, 200, {
    success: true,
    message: 'Your password has been successfully reset',
  });
};

// ============================================================================
// Admin Auth Management
// ============================================================================

interface RevokeTokensBody {
  userId: string;
  userType: string;
}

interface ForceResetBody {
  userId: string;
  userType: string;
  newPassword: string;
}

export const getUserAuthDetails = async (
  req: HttpRequest<Record<string, string>, { userType?: string }>,
  res: HttpResponse,
): Promise<void> => {
  const userId = String(req.params.userId);
  const userType = (req.query.userType as string) || 'customer';

  const authError = authorizeAuthManagement(req, 'view', { userType, userId });
  if (authError) {
    jsonResponse(res, authError.status, { success: false, message: authError.message });
    return;
  }

  if (userType === 'customer') {
    const subject = await customerPort.findById(userId);
    if (!subject) {
      jsonResponse(res, 404, { success: false, message: 'User not found' });
      return;
    }
    jsonResponse(res, 200, {
      success: true,
      data: {
        id: subject.id,
        email: subject.email,
        lastLogin: subject.lastLoginAt || null,
        emailVerified: subject.isVerified || false,
        status: subject.status,
      },
    });
  } else {
    const subject = await orgPort.findById(userId);
    if (!subject) {
      jsonResponse(res, 404, { success: false, message: 'User not found' });
      return;
    }
    jsonResponse(res, 200, {
      success: true,
      data: {
        id: subject.id,
        email: subject.email,
        lastLogin: null,
        emailVerified: false,
        status: subject.status,
      },
    });
  }
};

export const revokeUserTokens = async (
  req: HttpRequest<Record<string, string>, unknown, RevokeTokensBody>,
  res: HttpResponse,
): Promise<void> => {
  const { userId, userType } = req.body;

  if (!userId || !userType) {
    jsonResponse(res, 400, { success: false, message: 'userId and userType are required' });
    return;
  }

  const authError = authorizeAuthManagement(req, 'manage', { userType, userId });
  if (authError) {
    jsonResponse(res, authError.status, { success: false, message: authError.message });
    return;
  }

  const revokedCount = await logoutSessionUseCase.revokeAllForUser(userId, userType);
  jsonResponse(res, 200, { success: true, data: { revokedCount } });
};

export const forceResetPassword = async (
  req: HttpRequest<Record<string, string>, unknown, ForceResetBody>,
  res: HttpResponse,
): Promise<void> => {
  const { userId, userType, newPassword } = req.body;

  if (!userId || !userType || !newPassword) {
    jsonResponse(res, 400, { success: false, message: 'userId, userType, and newPassword are required' });
    return;
  }

  const authError = authorizeAuthManagement(req, 'manage', { userType, userId });
  if (authError) {
    jsonResponse(res, authError.status, { success: false, message: authError.message });
    return;
  }

  if (newPassword.length < 8) {
    jsonResponse(res, 400, { success: false, message: 'Password must be at least 8 characters long' });
    return;
  }

  if (userType === 'customer') {
    await customerPort.changePassword(userId, newPassword);
  } else {
    await orgPort.changePassword(userId, newPassword);
  }
  await logoutSessionUseCase.revokeAllForUser(userId, userType);

  jsonResponse(res, 200, { success: true, message: 'Password has been reset successfully' });
};

export const cleanupExpiredTokens = async (req: HttpRequest<Record<string, string>, unknown>, res: HttpResponse): Promise<void> => {
  const authError = authorizeAuthManagement(req, 'manage');
  if (authError) {
    jsonResponse(res, authError.status, { success: false, message: authError.message });
    return;
  }

  const { refreshTokens, blacklistTokens } = await cleanupExpiredTokensUseCase.execute();

  jsonResponse(res, 200, {
    success: true,
    data: {
      passwordReset: 0,
      emailVerification: 0,
      refreshTokens,
      blacklistTokens,
    },
  });
};
