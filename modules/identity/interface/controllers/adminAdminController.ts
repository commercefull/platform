import { clearCookieResponse, cookieResponse, redirectResponse, setStatus } from 'libs/apiResponse';
import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { compareString } from '../../../../libs/hash';
import { SessionService } from '../../../../libs/session';
import { adminAuthUseCase, getDashboardDataUseCase } from '../../application/wired';
import { adminRespond } from '../../../../libs/adminRespond';

// Session cookie name
const SESSION_COOKIE_NAME = 'cf_session';

function getAdminCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    ...(isProd && process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
}

// GET: admin dashboard
export const getAdminDashboard = async (req: HttpRequest, res: HttpResponse) => {
  // Fetch real dashboard data using query repository
  const [stats, recentOrders, topProducts, revenueByDay] = await Promise.all([
    getDashboardDataUseCase.getAdminDashboardStats(),
    getDashboardDataUseCase.getRecentOrders(5),
    getDashboardDataUseCase.getTopProducts(5),
    getDashboardDataUseCase.getRevenueByDay(7),
  ]);

  const dashboardData = {
    pageName: 'Dashboard',
    stats,
    recentOrders,
    topProducts,
    revenueByDay,
  };

  adminRespond(req, res, 'dashboard', dashboardData);
};

// GET: admin login page
export const getAdminLogin = async (req: HttpRequest, res: HttpResponse) => {
  // Check if already logged in via session
  const sessionId = req.cookies?.[SESSION_COOKIE_NAME];
  if (sessionId) {
    const session = await SessionService.getSession(sessionId);
    if (session && session.userType === 'admin') {
      return redirectResponse(res, '/admin');
    }
  }

  adminRespond(req, res, 'login', {
    pageName: 'Admin Login',
  });
};

// POST: admin login (handled by auth routes)

// GET: admin logout (handled by auth routes)

// POST: admin login form submission
export const postAdminLogin = async (req: HttpRequest, res: HttpResponse) => {
  try {
    const body = req.body as HttpRequestBody;
    const { email, password, rememberMe } = body as { email?: string; password?: string; rememberMe?: string };

    // Basic validation
    if (!email || !password) {
      setStatus(res, 500);
      return adminRespond(req, res, 'login', {
        pageName: 'Admin Login',
        error: 'Email and password are required',
      });
    }

    // Authenticate against admin database
    const admin = await adminAuthUseCase.findByEmail(email);

    if (!admin) {
      setStatus(res, 500);
      return adminRespond(req, res, 'login', {
        pageName: 'Admin Login',
        error: 'Invalid email or password',
      });
    }

    // Verify password
    const isValidPassword = await compareString(password, admin.passwordHash);
    if (!isValidPassword) {
      setStatus(res, 500);
      return adminRespond(req, res, 'login', {
        pageName: 'Admin Login',
        error: 'Invalid email or password',
      });
    }

    // Check admin status
    if (admin.status !== 'active') {
      setStatus(res, 500);
      return adminRespond(req, res, 'login', {
        pageName: 'Admin Login',
        error: 'Account is not active. Please contact super admin.',
      });
    }

    const storeAssignments = await adminAuthUseCase.findStoreAssignmentsByUserId(admin.adminId);
    const primaryStore = storeAssignments.find(assignment => assignment.isPrimary) || storeAssignments[0];

    // Create session
    const sessionId = await SessionService.createSession({
      userId: admin.adminId,
      userType: 'admin',
      email: admin.email,
      name: admin.name,
      role: admin.role,
      storeId: primaryStore?.storeId,
      storeRole: primaryStore?.role,
      storeIds: storeAssignments.map(assignment => assignment.storeId),
      permissions: admin.permissions,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresInHours: rememberMe ? 168 : 8, // 7 days or 8 hours
    });

    // Set session cookie
    cookieResponse(res, SESSION_COOKIE_NAME, sessionId, {
      ...getAdminCookieOptions(),
      maxAge: rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000,
    });

    // Update last login
    await adminAuthUseCase.updateLastLogin(admin.adminId);

    // Redirect to dashboard
    return redirectResponse(res, '/admin');
  } catch (error) {
    logger.warn('Error:', error);

    adminRespond(req, res, 'login', {
      pageName: 'Admin Login',
      error: 'An error occurred during login',
    });
  }
};

// POST: admin logout
export const postAdminLogout = async (req: HttpRequest, res: HttpResponse) => {
  const cookieOpts = getAdminCookieOptions();
  try {
    // Get session ID from cookie
    const sessionId = req.cookies?.[SESSION_COOKIE_NAME];

    // Invalidate session in database
    if (sessionId) {
      await SessionService.invalidateSession(sessionId);
    }

    // Clear session cookie with matching attributes
    clearCookieResponse(res, SESSION_COOKIE_NAME, cookieOpts);

    // Redirect to login page
    redirectResponse(res, '/admin/login');
  } catch (error) {
    logger.warn('Error:', error);

    clearCookieResponse(res, SESSION_COOKIE_NAME, cookieOpts);
    redirectResponse(res, '/admin/login');
  }
};

// GET: admin profile
export const getAdminProfile = async (req: HttpRequest, res: HttpResponse) => {
  adminRespond(req, res, 'profile', {
    pageName: 'Admin Profile',
  });
};
