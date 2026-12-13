import type { HttpRequest, HttpResponse } from 'libs/http';
import { logger } from '../libs/logger';
import { popFlashMessages } from '../libs/flash';

type ResponseData = Record<string, unknown>;

/**
 * Admin Portal Response Helper
 * Renders admin portal views with common admin data
 */
export async function adminRespond(req: HttpRequest, res: HttpResponse, view: string, data: ResponseData) {
  // Get flash messages from middleware
  const { successMsg, errorMsg } = popFlashMessages(req);

  const noAdminLayoutViews = ['login', 'register', 'forgot-password', 'reset-password'];

  // Render the specific view content first
  const viewData = {
    // Common variables needed by admin portal
    user: req.user,
    session: req.session,
    successMsg,
    errorMsg,
    // Safe defaults — create-form views share templates with edit mode and
    // reference these vars unconditionally; controllers override via `data`.
    item: null,
    formData: {},
    success: null,
    error: null,
    // User-provided data
    ...data,
  };

  // Render the view content
  res.render(`admin/views/${view}`, viewData, (err, bodyContent) => {
    if (err) {
      logger.error('Error rendering view', { error: err, message: err?.message });
      return res.status(500).send('Internal Server Error');
    }

    // Now render the layout with the body content
    const layoutData = {
      ...viewData,
      body: bodyContent,
    };

    if (noAdminLayoutViews.includes(view)) {
      res.render('admin/views/layout-public', layoutData);
    } else {
      res.render('admin/views/layout', layoutData);
    }
  });
}

/**
 * Storefront Response Helper (existing)
 * Renders customer-facing storefront views
 */
export async function storefrontRespond(req: HttpRequest, res: HttpResponse, view: string, data: ResponseData) {
  // Get flash messages from middleware
  const { successMsg, errorMsg } = popFlashMessages(req);

  res.render(`storefront/themes/default/${view}`, {
    // Common variables needed by header/navbar partials
    user: req.user,
    session: req.session,
    categories: res.locals.categories || [],
    successMsg,
    errorMsg,
    // User-provided data
    ...data,
  });
}
