import { redirectResponse } from 'libs/apiResponse';
/**
 * Storefront Customer Authentication Controller
 * Handles login, signup, profile, and logout for customers
 */

import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { storefrontRespond } from '../../../../libs/storefrontRespond';
import { AuthenticateCustomerCommand } from '../../application/useCases/AuthenticateCustomer';
import { RegisterCustomerCommand } from '../../application/useCases/RegisterCustomer';
import {
  getCustomerUseCase,
  updateCustomerUseCase,
  authenticateCustomerUseCase,
  registerCustomerUseCase,
  changePasswordUseCase,
} from '../../application/useCases/wired';
import { GetCustomerCommand } from '../../application/useCases/GetCustomer';
import { UpdateCustomerCommand } from '../../application/useCases/UpdateCustomer';
import { ChangePasswordCommand } from '../../application/useCases/ChangePassword';
import { MergeGuestBasketOnLoginCommand } from '../../../basket/application/useCases/MergeGuestBasketOnLogin';
import { mergeGuestBasketOnLoginUseCase } from '../../../basket/application/useCases/wired';

/** Merge the anonymous session basket into the customer's basket after authentication. Best-effort: login must not fail on merge errors. */
async function mergeGuestBasket(guestSessionId: string | undefined, customerId: string): Promise<void> {
  if (!guestSessionId) return;
  await mergeGuestBasketOnLoginUseCase.execute(new MergeGuestBasketOnLoginCommand(customerId, guestSessionId));
}

/**
 * Prevent open redirects: only allow relative same-origin paths starting with a single '/'.
 */
function sanitizeRedirectPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\') || /[\r\n]/.test(trimmed)) {
    return '/';
  }
  return trimmed;
}

/**
 * Regenerate the Express session ID upon authentication to prevent session fixation.
 */
async function regenerateSession(req: HttpRequest): Promise<void> {
  const session = req.session as unknown as { regenerate?: (cb: (err?: unknown) => void) => void } | undefined;
  if (!session?.regenerate) return;
  await new Promise<void>((resolve, reject) => {
    session.regenerate!(err => (err ? reject(err) : resolve()));
  });
}

// ============================================================================
// Sign In Form
// ============================================================================

export const signInForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  // If already logged in, redirect to profile
  if (req.user) {
    redirectResponse(res, '/profile');
    return;
  }

  storefrontRespond(req, res, 'user/signin', {
    pageName: 'Sign In',
    redirectTo: sanitizeRedirectPath(req.query.redirect),
  });
};

// ============================================================================
// Sign Up Form
// ============================================================================

export const signUpForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  // If already logged in, redirect to profile
  if (req.user) {
    redirectResponse(res, '/profile');
    return;
  }

  storefrontRespond(req, res, 'user/signup', {
    pageName: 'Sign Up',
  });
};

// ============================================================================
// Sign In Process
// ============================================================================

export const signIn = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { email, password } = body;
    const safeRedirect = sanitizeRedirectPath(body.redirectTo);

    if (!email || !password) {
      req.flash('error', 'Email and password are required');
      return redirectResponse(res, '/signin?redirect=' + encodeURIComponent(safeRedirect));
    }

    const command = new AuthenticateCustomerCommand(email as string, password as string);
    const customer = await authenticateCustomerUseCase.execute(command);

    if (!customer) {
      req.flash('error', 'Invalid email or password');
      return redirectResponse(res, '/signin?redirect=' + encodeURIComponent(safeRedirect));
    }

    const guestSessionId = req.session?.id;
    await regenerateSession(req);

    // Set customer session — persisted so later requests can hydrate req.user
    const sessionUser = {
      customerId: customer.customerId,
      email: customer.email,
      firstName: customer.firstName,
      lastName: customer.lastName,
    };
    (req as unknown as Record<string, unknown>).user = sessionUser;
    (req.session as unknown as Record<string, unknown>).user = sessionUser;

    await mergeGuestBasket(guestSessionId, customer.customerId);

    req.flash('success', `Welcome back, ${customer.firstName}!`);
    redirectResponse(res, safeRedirect);
  } catch (error: unknown) {
    logger.warn('Error:', error);

    req.flash('error', (error as Error).message || 'Failed to sign in');
    redirectResponse(res, '/signin');
  }
};

// ============================================================================
// Sign Up Process
// ============================================================================

export const signUp = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    const body = req.body as HttpRequestBody;
    const { firstName, lastName, email, password, confirmPassword, _acceptsMarketing = false, _acceptsAnalytics = false } = body;

    // Basic validation
    if (!firstName || !lastName || !email || !password) {
      req.flash('error', 'All fields are required');
      return redirectResponse(res, '/signup');
    }

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return redirectResponse(res, '/signup');
    }

    if ((password as string).length < 8) {
      req.flash('error', 'Password must be at least 8 characters long');
      return redirectResponse(res, '/signup');
    }

    const command = new RegisterCustomerCommand({
      email: email as string,
      firstName: firstName as string,
      lastName: lastName as string,
      password: password as string,
    });

    const customer = await registerCustomerUseCase.execute(command);

    const guestSessionId = req.session?.id;
    await regenerateSession(req);

    // Auto-login after registration — persisted so later requests can hydrate req.user
    const sessionUser = {
      customerId: customer.customerId,
      email: customer.email,
      firstName: customer.firstName,
      lastName: customer.lastName,
    };
    (req as unknown as Record<string, unknown>).user = sessionUser;
    (req.session as unknown as Record<string, unknown>).user = sessionUser;

    await mergeGuestBasket(guestSessionId, customer.customerId);

    req.flash('success', `Welcome to our store, ${customer.firstName}!`);
    redirectResponse(res, '/profile');
  } catch (error: unknown) {
    logger.warn('Error:', error);

    req.flash('error', (error as Error).message || 'Failed to create account');
    redirectResponse(res, '/signup');
  }
};

// ============================================================================
// Profile View
// ============================================================================

export const profile = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  if (!req.user) {
    return redirectResponse(res, '/signin?redirect=/profile');
  }

  const command = new GetCustomerCommand(req.user.customerId);
  const customer = await getCustomerUseCase.execute(command);

  if (!customer) {
    // Clear invalid session
    req.user = undefined;
    return redirectResponse(res, '/signin');
  }

  storefrontRespond(req, res, 'user/profile', {
    pageName: 'My Profile',
    customer,
  });
};

// ============================================================================
// Update Profile
// ============================================================================

export const updateProfile = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    if (!req.user) {
      return redirectResponse(res, '/signin');
    }

    const body = req.body as HttpRequestBody;
    const { firstName, lastName, phone, _acceptsMarketing, _acceptsAnalytics } = body;

    const command = new UpdateCustomerCommand(req.user.customerId as string, {
      firstName: firstName as string | undefined,
      lastName: lastName as string | undefined,
      phone: phone as string | undefined,
    });

    await updateCustomerUseCase.execute(command);

    req.flash('success', 'Profile updated successfully');
    redirectResponse(res, '/profile');
  } catch (error: unknown) {
    logger.warn('Error:', error);

    req.flash('error', (error as Error).message || 'Failed to update profile');
    redirectResponse(res, '/profile');
  }
};

// ============================================================================
// Sign Out
// ============================================================================

export const signOut = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieOpts = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    ...(isProd && process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };

  try {
    // Clear user session and await store destruction before responding
    req.user = undefined;
    const session = req.session as unknown as { destroy?: (cb: (err?: unknown) => void) => void } | undefined;
    if (session?.destroy) {
      await new Promise<void>(resolve => {
        session.destroy!(() => resolve());
      });
    }

    res.clearCookie('sesId', cookieOpts);
    redirectResponse(res, '/');
  } catch (error: unknown) {
    logger.warn('Error:', error);

    res.clearCookie('sesId', cookieOpts);
    redirectResponse(res, '/');
  }
};

// ============================================================================
// Change Password
// ============================================================================

export const changePassword = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    if (!req.user) {
      return redirectResponse(res, '/signin');
    }

    const body = req.body as HttpRequestBody;
    const { currentPassword, newPassword, confirmPassword } = body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      req.flash('error', 'All password fields are required');
      return redirectResponse(res, '/profile');
    }

    if (newPassword !== confirmPassword) {
      req.flash('error', 'New passwords do not match');
      return redirectResponse(res, '/profile');
    }

    if ((newPassword as string).length < 8) {
      req.flash('error', 'New password must be at least 8 characters long');
      return redirectResponse(res, '/profile');
    }

    // Use ChangePassword use case
    const changeCommand = new ChangePasswordCommand(req.user.customerId as string, currentPassword as string, newPassword as string);

    await changePasswordUseCase.execute(changeCommand);

    req.flash('success', 'Password changed successfully');
    redirectResponse(res, '/profile');
  } catch (error: unknown) {
    logger.warn('Error:', error);

    req.flash('error', (error as Error).message || 'Failed to change password');
    redirectResponse(res, '/profile');
  }
};
