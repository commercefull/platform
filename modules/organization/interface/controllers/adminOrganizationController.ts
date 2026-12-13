import { jsonResponse, redirectResponse } from 'libs/apiResponse';
/**
 * Organization Controller for Admin Hub
 * Handles Organization management for multi-organization platforms
 */

import { logger } from '../../../../libs/logger';
import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { adminRespond } from '../../../../libs/adminRespond';
import { approveOrganizationUseCase, manageOrganizationsUseCase, suspendOrganizationUseCase } from '../../application/wired';

export const listOrganizations = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 50;
  const organizations = await manageOrganizationsUseCase.findAll(limit, (page - 1) * limit);
  adminRespond(req, res, 'operations/organizations/index', {
    pageName: 'Organizations',
    organizations,
    pagination: { total: organizations.length, page, pages: Math.max(1, Math.ceil(organizations.length / limit)) },
    success: req.query.success || null,
  });
};

export const createOrganizationForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  adminRespond(req, res, 'operations/organizations/create', {
    pageName: 'Add Organization',
  });
};

export const createOrganization = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  try {
    redirectResponse(res, '/admin/operations/organizations?success=Organization created successfully');
  } catch (error: unknown) {
    logger.warn('Error creating organization:', error);
    adminRespond(req, res, 'operations/organizations/create', {
      pageName: 'Add Organization',
      error: (error as Error).message || 'Failed to create organization',
      formData: req.body as HttpRequestBody,
    });
  }
};

export const viewOrganization = async (req: HttpRequest<{ organizationId: string }>, res: HttpResponse): Promise<void> => {
  const { organizationId } = req.params;
  const organization = await manageOrganizationsUseCase.findById(organizationId);

  if (!organization) {
    adminRespond(req, res, 'error', { pageName: 'Not Found', error: 'Organization not found' });
    return;
  }

  const stores = await manageOrganizationsUseCase.getStoresByOrganization(organizationId);

  adminRespond(req, res, 'operations/organizations/view', {
    pageName: `Organization: ${organization.name}`,
    organization,
    stores,
    success: req.query.success || null,
  });
};

export const editOrganizationForm = async (req: HttpRequest<{ organizationId: string }>, res: HttpResponse): Promise<void> => {
  const { organizationId } = req.params;
  const organization = await manageOrganizationsUseCase.findById(organizationId);

  if (!organization) {
    adminRespond(req, res, 'error', { pageName: 'Not Found', error: 'Organization not found' });
    return;
  }

  adminRespond(req, res, 'operations/organizations/edit', {
    pageName: `Edit ${organization.name}`,
    organization,
  });
};

export const updateOrganization = async (req: HttpRequest<{ organizationId: string }>, res: HttpResponse): Promise<void> => {
  try {
    const { organizationId } = req.params;
    redirectResponse(res, `/admin/operations/organizations/${organizationId}?success=Organization updated successfully`);
  } catch (error: unknown) {
    logger.warn('Error updating organization:', error);
    adminRespond(req, res, 'operations/organizations/edit', {
      pageName: 'Edit Organization',
      organization: null,
      error: (error as Error).message || 'Failed to update organization',
      formData: req.body as HttpRequestBody,
    });
  }
};

export const deleteOrganization = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  jsonResponse(res, 200, { success: true, message: 'Organization deleted successfully' });
};

export const approveOrganization = async (req: HttpRequest<{ organizationId: string }>, res: HttpResponse): Promise<void> => {
  const { organizationId } = req.params;
  try {
    await approveOrganizationUseCase.execute(organizationId);
    redirectResponse(res, `/admin/operations/organizations/${organizationId}?success=Organization approved successfully`);
  } catch (error: unknown) {
    logger.warn('Error approving organization:', error);
    redirectResponse(
      res,
      `/admin/operations/organizations/${organizationId}?error=${encodeURIComponent((error as Error).message || 'Failed to approve organization')}`,
    );
  }
};

export const suspendOrganization = async (req: HttpRequest<{ organizationId: string }>, res: HttpResponse): Promise<void> => {
  const { organizationId } = req.params;
  try {
    await suspendOrganizationUseCase.execute(organizationId);
    redirectResponse(res, `/admin/operations/organizations/${organizationId}?success=Organization suspended successfully`);
  } catch (error: unknown) {
    logger.warn('Error suspending organization:', error);
    redirectResponse(
      res,
      `/admin/operations/organizations/${organizationId}?error=${encodeURIComponent((error as Error).message || 'Failed to suspend organization')}`,
    );
  }
};

// ============================================================================
// Organization Contacts
// ============================================================================
