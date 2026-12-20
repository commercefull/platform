import { jsonResponse } from 'libs/apiResponse';

/* eslint-disable @typescript-eslint/no-unused-vars */
/**
 * Customer Controller
 * HTTP interface for customer operations
 */

import type { HttpRequest, HttpResponse } from 'libs/http';
import { CustomerAddressRecord as CustomerAddress } from '../../domain/entities/CustomerModel';
import type { AddressType } from '../../domain/entities/Customer';

import { RegisterCustomerCommand } from '../../application/useCases/RegisterCustomer';
import { GetCustomerCommand } from '../../application/useCases/GetCustomer';
import { UpdateCustomerCommand } from '../../application/useCases/UpdateCustomer';
import { DeleteCustomerCommand } from '../../application/useCases/DeleteCustomer';
import { VerifyCustomerCommand } from '../../application/useCases/VerifyCustomer';
import { DeactivateCustomerCommand } from '../../application/useCases/DeactivateCustomer';
import { ReactivateCustomerCommand } from '../../application/useCases/ReactivateCustomer';
import { ChangePasswordCommand } from '../../application/useCases/ChangePassword';
import {
  AddAddressCommand,
  UpdateAddressCommand,
  DeleteAddressCommand,
  SetDefaultAddressCommand,
} from '../../application/useCases/ManageAddresses';
import {
  changePasswordUseCase,
  deactivateCustomerUseCase,
  deleteCustomerUseCase,
  getCustomerUseCase,
  manageAddressesUseCase,
  manageCustomerGroupsUseCase,
  manageCustomersUseCase,
  reactivateCustomerUseCase,
  registerCustomerUseCase,
  updateCustomerUseCase,
  verifyCustomerUseCase,
} from '../../application/useCases/wired';

// ============================================================================
// Helpers
// ============================================================================

function respond(req: HttpRequest, res: HttpResponse, data: unknown, statusCode: number = 200): void {
  jsonResponse(res, statusCode, { success: true, data });
}

function respondError(req: HttpRequest, res: HttpResponse, message: string, statusCode: number = 500): void {
  jsonResponse(res, statusCode, { success: false, error: message });
}

// ============================================================================
// Customer Routes
// ============================================================================

export const getCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerId } = req.params;
  const command = new GetCustomerCommand(customerId);
  const useCase = getCustomerUseCase;
  const customer = await useCase.execute(command);

  if (!customer) {
    respondError(req, res, 'Customer not found', 404);
    return;
  }

  respond(req, res, customer);
};

export const getMyProfile = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const command = new GetCustomerCommand(customerId);
  const useCase = getCustomerUseCase;
  const customer = await useCase.execute(command);

  if (!customer) {
    respondError(req, res, 'Customer not found', 404);
    return;
  }

  respond(req, res, customer);
};

export const updateMyProfile = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const command = new UpdateCustomerCommand(
    customerId,
    req.body as {
      firstName?: string;
      lastName?: string;
      phone?: string;
      dateOfBirth?: Date;
      preferredCurrency?: string;
      preferredLanguage?: string;
      notes?: string;
      metadata?: Record<string, unknown>;
    },
  );
  const useCase = updateCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

// ============================================================================
// Address Routes
// ============================================================================

export const getAddresses = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const useCase = manageAddressesUseCase;
  const addresses = await useCase.getAddresses(customerId);

  respond(req, res, { addresses });
};

export const addAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const {
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
    countryCode,
    addressType,
    phone,
    firstName,
    lastName,
    company,
    isDefault,
  } = req.body as {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    countryCode?: string;
    addressType: AddressType;
    phone?: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    isDefault?: boolean;
  };

  const command = new AddAddressCommand({
    customerId: customerId,
    addressLine1: addressLine1,
    city: city,
    state: state,
    postalCode: postalCode,
    country: country,
    countryCode: countryCode || country,
    addressType: addressType,
    addressLine2: addressLine2,
    phone: phone,
    firstName: firstName,
    lastName: lastName,
    company: company,
    isDefault: isDefault,
  });

  const useCase = manageAddressesUseCase;
  const address = await useCase.addAddress(command);

  respond(req, res, address, 201);
};

// ============================================================================
// Customer Group Routes (Business)
// ============================================================================
export const getCustomerGroup = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerGroupId } = req.params;
  const group = await manageCustomerGroupsUseCase.findGroupById(customerGroupId);
  if (!group) {
    jsonResponse(res, 404, { success: false, error: 'Customer group not found' });
    return;
  }
  respond(req, res, group);
};

export const getCustomersInGroup = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { customerGroupId } = req.params;
  const customers = await manageCustomerGroupsUseCase.findCustomersInGroup(customerGroupId);
  respond(req, res, customers);
};

export const updateAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  const { addressId } = req.params;

  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const command = new UpdateAddressCommand(
    customerId,
    addressId,
    req.body as Partial<Omit<CustomerAddress, 'customerAddressId' | 'customerId' | 'createdAt' | 'updatedAt'>>,
  );
  const useCase = manageAddressesUseCase;
  const address = await useCase.updateAddress(command);

  respond(req, res, address);
};

export const deleteAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  const { addressId } = req.params;

  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const command = new DeleteAddressCommand(customerId, addressId);
  const useCase = manageAddressesUseCase;
  await useCase.deleteAddress(command);

  respond(req, res, { deleted: true });
};

export const setDefaultAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  const { addressId } = req.params;
  const { addressType } = req.body as { addressType: 'billing' | 'shipping' };

  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  if (!['billing', 'shipping'].includes(addressType)) {
    respondError(req, res, 'Invalid address type', 400);
    return;
  }

  const command = new SetDefaultAddressCommand(customerId, addressId, addressType);
  const useCase = manageAddressesUseCase;
  await useCase.setDefaultAddress(command);

  respond(req, res, { success: true });
};

// ============================================================================
// Business/Admin Customer Routes
// ============================================================================

export const listCustomers = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { limit = 20, offset = 0, cursor, search, status, isVerified } = req.query;

  const filters: { search?: string; status?: 'active' | 'inactive' | 'suspended'; isVerified?: boolean } = {};
  if (search) filters.search = search as string;
  if (status) filters.status = status as 'active' | 'inactive' | 'suspended';
  if (isVerified !== undefined) filters.isVerified = isVerified === 'true';

  const customers = await manageCustomersUseCase.findAll(filters, {
    limit: Number(limit),
    offset: Number(offset),
    cursor: cursor as string | undefined,
  });

  respond(req, res, customers);
};

export const createCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { email, firstName, lastName, password, phone, dateOfBirth, preferredCurrency, preferredLanguage } = req.body as {
    email: string;
    firstName: string;
    lastName: string;
    password: string;
    phone?: string;
    dateOfBirth?: string;
    preferredCurrency?: string;
    preferredLanguage?: string;
  };

  const command = new RegisterCustomerCommand({
    email: email,
    firstName: firstName,
    lastName: lastName,
    password: password,
    phone: phone,
    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
    preferredCurrency: preferredCurrency,
    preferredLanguage: preferredLanguage,
  });

  const useCase = registerCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result, 201);
};

export const updateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const command = new UpdateCustomerCommand(
    customerId,
    req.body as {
      firstName?: string;
      lastName?: string;
      phone?: string;
      dateOfBirth?: Date;
      preferredCurrency?: string;
      preferredLanguage?: string;
      notes?: string;
      metadata?: Record<string, unknown>;
    },
  );
  const useCase = updateCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

export const deleteCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const { reason } = (req.body || {}) as { reason?: string };

  const command = new DeleteCustomerCommand(customerId, reason);
  const useCase = deleteCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

export const verifyCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const { verificationType = 'email' } = req.body as { verificationType?: 'email' | 'phone' };

  const command = new VerifyCustomerCommand(customerId, verificationType);
  const useCase = verifyCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

export const deactivateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const { reason } = (req.body || {}) as { reason?: string };

  const command = new DeactivateCustomerCommand(customerId, reason);
  const useCase = deactivateCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

export const reactivateCustomer = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;

  const command = new ReactivateCustomerCommand(customerId);
  const useCase = reactivateCustomerUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

const changePassword = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.user?.customerId || req.user?.id || req.user?._id;
  if (!customerId) {
    respondError(req, res, 'Authentication required', 401);
    return;
  }

  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  const command = new ChangePasswordCommand(customerId, currentPassword, newPassword);
  const useCase = changePasswordUseCase;
  const result = await useCase.execute(command);

  respond(req, res, result);
};

// ============================================================================
// Customer Address Routes (Business)
// ============================================================================

export const getCustomerAddresses = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const useCase = manageAddressesUseCase;
  const addresses = await useCase.getAddresses(customerId);

  respond(req, res, { addresses });
};

export const addCustomerAddress = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const customerId = req.params.customerId!;
  const {
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
    countryCode,
    addressType,
    phone,
    firstName,
    lastName,
    company,
    isDefault,
  } = req.body as {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    countryCode?: string;
    addressType: AddressType;
    phone?: string;
    firstName?: string;
    lastName?: string;
    company?: string;
    isDefault?: boolean;
  };

  const command = new AddAddressCommand({
    customerId: customerId,
    addressLine1: addressLine1,
    city: city,
    state: state,
    postalCode: postalCode,
    country: country,
    countryCode: countryCode || country,
    addressType: addressType,
    addressLine2: addressLine2,
    phone: phone,
    firstName: firstName,
    lastName: lastName,
    company: company,
    isDefault: isDefault,
  });

  const useCase = manageAddressesUseCase;
  const address = await useCase.addAddress(command);

  respond(req, res, address, 201);
};
