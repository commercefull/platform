import { jsonResponse, redirectResponse } from 'libs/apiResponse';
/**
 * Customer Controller for Admin Hub
 * Uses customer use cases directly from modules - no HTTP API calls
 */

import type { HttpRequest, HttpRequestBody, HttpResponse } from 'libs/http';
import { VerifyCustomerCommand } from '../../application/useCases/VerifyCustomer';
import { AddAddressCommand } from '../../application/useCases/ManageAddresses';
import type { AddressType } from '../../domain/entities/Customer';
import {
  getCustomerUseCase,
  updateCustomerUseCase,
  deactivateCustomerUseCase,
  reactivateCustomerUseCase,
  verifyCustomerUseCase,
  manageAddressesUseCase,
  manageCustomersUseCase,
} from '../../application/useCases/wired';
import { adminRespond } from '../../../../libs/adminRespond';
import { parsePagination } from 'libs/validation';

// ============================================================================
// List Customers
// ============================================================================

export const listCustomers = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { search, status, limit, offset, orderBy, orderDirection } = req.query;

  // For now, using direct repo query until we create ListCustomersUseCase
  // TODO: Create ListCustomersUseCase in modules/customer/useCases
  const queryOptions = {
    limit: parsePagination({ limit }, 50).limit,
    offset: parsePagination({ offset }).offset,
    orderBy: (orderBy as string) || 'createdAt',
    orderDirection: (orderDirection as 'asc' | 'desc') || 'desc',
    search: search as string | undefined,
    status: status as 'active' | 'inactive' | 'suspended' | undefined,
  };

  const result = await manageCustomersUseCase.findAll(undefined, queryOptions);

  // Calculate pagination info
  const page = Math.floor(queryOptions.offset / queryOptions.limit) + 1;
  const pages = Math.ceil((result.total || 0) / queryOptions.limit);

  adminRespond(req, res, 'customers/index', {
    pageName: 'Customers',
    customers: result.data || result,
    pagination: {
      total: result.total || (result.data ? result.data.length : 0),
      limit: queryOptions.limit,
      offset: queryOptions.offset,
      page,
      pages,
      hasMore: (result.total || 0) > queryOptions.offset + queryOptions.limit,
    },
    filters: {
      search: search || '',
      status: status || '',
      orderBy: orderBy || 'createdAt',
      orderDirection: orderDirection || 'desc',
    },

    success: req.query.success || null,
  });
};

// ============================================================================
// View Customer
// ============================================================================

export const viewCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;

  const customer = await getCustomerUseCase.execute({ customerId });

  if (!customer) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Customer not found',
    });
    return;
  }

  // Get customer addresses
  const addresses = await manageAddressesUseCase.getAddresses(customerId);

  adminRespond(req, res, 'customers/view', {
    pageName: `Customer: ${customer.firstName} ${customer.lastName}`,
    customer,
    addresses,

    success: req.query.success || null,
  });
};

// ============================================================================
// Edit Customer Form
// ============================================================================

export const editCustomerForm = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;

  const customer = await getCustomerUseCase.execute({ customerId });

  if (!customer) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Customer not found',
    });
    return;
  }

  adminRespond(req, res, 'customers/edit', {
    pageName: `Edit: ${customer.firstName} ${customer.lastName}`,
    customer,
  });
};

// ============================================================================
// Update Customer
// ============================================================================

export const updateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;
  const updates = req.body as HttpRequestBody;

  await updateCustomerUseCase.execute({ customerId, updates });

  redirectResponse(res, `/admin/customers/${customerId}?success=Customer updated successfully`);
};

// ============================================================================
// Deactivate Customer (AJAX)
// ============================================================================

export const deactivateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;
  const body = req.body as HttpRequestBody;
  const { reason } = body as { reason?: string };

  await deactivateCustomerUseCase.execute({ customerId, reason });

  jsonResponse(res, 200, { success: true, message: 'Customer deactivated' });
};

// ============================================================================
// Reactivate Customer (AJAX)
// ============================================================================

export const reactivateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;

  await reactivateCustomerUseCase.execute({ customerId });

  jsonResponse(res, 200, { success: true, message: 'Customer reactivated' });
};

// ============================================================================
// Verify Customer (AJAX)
// ============================================================================

export const verifyCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;
  const verificationType = ((req.body as HttpRequestBody).verificationType as 'email' | 'phone') || 'email';

  const command = new VerifyCustomerCommand(customerId, verificationType);
  await verifyCustomerUseCase.execute(command);

  jsonResponse(res, 200, { success: true, message: 'Customer verified' });
};

// ============================================================================
// Customer Addresses
// ============================================================================

export const customerAddresses = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;

  const customer = await getCustomerUseCase.execute({ customerId });

  if (!customer) {
    adminRespond(req, res, 'error', {
      pageName: 'Not Found',
      error: 'Customer not found',
    });
    return;
  }

  const addresses = await manageAddressesUseCase.getAddresses(customerId);

  adminRespond(req, res, 'customers/addresses', {
    pageName: `Addresses: ${customer.firstName} ${customer.lastName}`,
    customer,
    addresses,

    success: req.query.success || null,
  });
};

// ============================================================================
// Add Customer Address
// ============================================================================

export const addCustomerAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;
  const addressData = req.body as {
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    countryCode?: string;
    addressType?: AddressType;
    addressLine2?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    isDefault?: string | boolean;
  };

  const addCommand = new AddAddressCommand({
    customerId: customerId,
    addressLine1: addressData.addressLine1,
    city: addressData.city,
    state: addressData.state,
    postalCode: addressData.postalCode,
    country: addressData.country,
    countryCode: addressData.countryCode || 'US',
    addressType: addressData.addressType || 'shipping',
    addressLine2: addressData.addressLine2,
    phone: addressData.phone,
    firstName: addressData.firstName,
    lastName: addressData.lastName,
    company: addressData.company,
    isDefault: addressData.isDefault === 'true' || addressData.isDefault === true,
  });
  await manageAddressesUseCase.addAddress(addCommand);

  if (req.xhr || req.headers.accept?.includes('application/json')) {
    jsonResponse(res, 200, { success: true, message: 'Address added' });
  } else {
    redirectResponse(res, `/admin/customers/${customerId}/addresses?success=Address added`);
  }
};
