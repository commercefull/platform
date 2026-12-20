/**
 * Carrier Adapter Port — live carrier API operations.
 *
 * ShippingCarrierPort (domain/repositories) manages configured carrier
 * records; this port is the runtime seam for talking to a carrier's API
 * (rate quotes, label purchase, tracking, address validation).
 *
 * Follows the payment PSPAdapter pattern: adapters self-describe via
 * capabilities and are resolved through a registry keyed by carrier code.
 * Carriers without a registered adapter stay manual/DB-only — labels are
 * recorded with caller-supplied tracking numbers, exactly as before.
 */

export interface CarrierAdapterCapabilities {
  rates: boolean;
  labels: boolean;
  tracking: boolean;
  addressValidation: boolean;
}

export interface CarrierAddress {
  name?: string;
  street1?: string;
  street2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country: string;
}

export interface CarrierParcel {
  weight?: number;
  weightUnit?: 'kg' | 'lb' | 'g' | 'oz';
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
    unit?: 'cm' | 'in';
  };
}

export interface CarrierRateQuoteInput {
  shipFrom: CarrierAddress;
  shipTo: CarrierAddress;
  parcel: CarrierParcel;
  serviceCode?: string;
}

export interface CarrierRateQuote {
  serviceCode: string;
  serviceName: string;
  amountCents: number;
  currency: string;
  estimatedDays?: number;
}

export interface CarrierLabelInput {
  serviceCode?: string;
  shipFrom?: Partial<CarrierAddress>;
  shipTo: Partial<CarrierAddress> & { country: string };
  parcel?: CarrierParcel;
  /** Merchant reference (e.g. order number) printed on the label. */
  reference?: string;
}

export interface CarrierLabelResult {
  trackingNumber: string;
  labelUrl?: string;
  labelFormat?: string;
  amountCents?: number;
  currency?: string;
}

export interface CarrierTrackingEvent {
  status: string;
  description?: string;
  occurredAt?: Date;
  location?: string;
}

export interface CarrierTrackingResult {
  trackingNumber: string;
  status: string;
  events: CarrierTrackingEvent[];
}

export interface CarrierAddressValidationResult {
  valid: boolean;
  normalizedAddress?: CarrierAddress;
  messages: string[];
}

export interface CarrierAdapter {
  /** Stable carrier code matching the configured carrier record (e.g. 'ups', 'fedex', 'easypost'). */
  readonly carrierCode: string;
  readonly capabilities: CarrierAdapterCapabilities;
  getRates(input: CarrierRateQuoteInput): Promise<CarrierRateQuote[]>;
  createLabel(input: CarrierLabelInput): Promise<CarrierLabelResult>;
  voidLabel(trackingNumber: string): Promise<void>;
  track(trackingNumber: string): Promise<CarrierTrackingResult>;
  validateAddress(address: CarrierAddress): Promise<CarrierAddressValidationResult>;
}

/** Resolves the adapter for a carrier code; undefined → manual/DB-only carrier. */
export interface CarrierAdapterRegistry {
  get(carrierCode: string): CarrierAdapter | undefined;
  register(adapter: CarrierAdapter): void;
}
