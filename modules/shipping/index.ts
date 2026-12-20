/**
 * shipping module public API.
 * Consumers must import from this root — never from infrastructure/.
 */

export * from './application/useCases';
export * from './domain/repositories/ShippingRepository';
export * from './domain/services/CarrierAdapter';
export * from './domain/errors/ShippingErrors';
export * from './domain/entities/ShippingRate';

// Interface exports (routers, GraphQL)
export { shippingCustomerRouter } from './interface/routers/shippingCustomerRouter';
export { shippingBusinessRouter } from './interface/routers/shippingBusinessRouter';
export { shippingTypeDefs } from './interface/graphql/typeDefs';
export { shippingResolvers } from './interface/graphql/resolvers';
export * from './interface/controllers';

// Domain entity exports
export { ShippingMethodType, CarrierType, ShippingMethodProps, ShippingMethod } from './domain/entities/ShippingMethod';
export {
  SurchargeType,
  SurchargeCalculationType,
  ShippingSurchargeProps,
  SurchargeContext,
  ShippingSurcharge,
} from './domain/entities/ShippingSurcharge';
export { ZoneLocation, ShippingZoneProps, ShippingZone } from './domain/entities/ShippingZone';
