/**
 * Create Promotion Use Case
 * Creates a new promotion
 */

import { PromotionRepository, type Promotion } from '../../domain/repositories/PromotionRepository';
import { CouponRepository, CouponType } from '../../domain/repositories/CouponRepository';
import { PromotionCodeAlreadyExistsError, PromotionValidationError } from '../../domain/errors/PromotionErrors';
export interface CreatePromotionCommandProps {
  name: string;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  code?: string;
  description?: string;
  minOrderAmountCents?: number;
  maxDiscountAmountCents?: number;
  usageLimit?: number;
  usageLimitPerCustomer?: number;
  startsAt?: Date;
  endsAt?: Date;
  organizationId?: string;
}

// Command
export class CreatePromotionCommand {
  public readonly name: string;
  public readonly type: 'percentage' | 'fixed_amount' | 'free_shipping';
  public readonly value: number;
  public readonly code?: string;
  public readonly description?: string;
  public readonly minOrderAmountCents?: number;
  public readonly maxDiscountAmountCents?: number;
  public readonly usageLimit?: number;
  public readonly usageLimitPerCustomer?: number;
  public readonly startsAt?: Date;
  public readonly endsAt?: Date;
  public readonly organizationId?: string;

  constructor(props: CreatePromotionCommandProps) {
    this.name = props.name;
    this.type = props.type;
    this.value = props.value;
    this.code = props.code;
    this.description = props.description;
    this.minOrderAmountCents = props.minOrderAmountCents;
    this.maxDiscountAmountCents = props.maxDiscountAmountCents;
    this.usageLimit = props.usageLimit;
    this.usageLimitPerCustomer = props.usageLimitPerCustomer;
    this.startsAt = props.startsAt;
    this.endsAt = props.endsAt;
    this.organizationId = props.organizationId;
  }
}

// Response
export interface CreatePromotionResponse {
  promotionId: string;
  code?: string;
  name: string;
  status: string;
  createdAt: string;
}

// Use Case
export class CreatePromotionUseCase {
  constructor(
    private readonly promotionRepo: PromotionRepository,
    private readonly couponRepo?: Pick<CouponRepository, 'findByCode' | 'create'>,
  ) {}

  async execute(command: CreatePromotionCommand): Promise<CreatePromotionResponse> {
    // Validate command
    if (!command.name?.trim()) {
      throw new PromotionValidationError('Promotion name is required');
    }
    if (!command.type) {
      throw new PromotionValidationError('Promotion type is required');
    }
    if (command.value === undefined || command.value < 0) {
      throw new PromotionValidationError('Valid promotion value is required');
    }

    // Check for duplicate code if provided
    if (command.code) {
      const existing = this.couponRepo ? await this.couponRepo.findByCode(command.code) : null;
      if (existing) {
        throw new PromotionCodeAlreadyExistsError(command.code);
      }
    }

    // Create promotion using repository
    const promotion = await this.promotionRepo.create({
      name: command.name,
      description: command.description,
      status: command.startsAt && command.startsAt > new Date() ? 'scheduled' : 'active',
      scope: 'cart', // Default scope
      startDate: command.startsAt,
      endDate: command.endsAt,
      isActive: true,
      maxUsage: command.usageLimit,
      maxUsagePerCustomer: command.usageLimitPerCustomer,
      minOrderAmountCents: command.minOrderAmountCents,
      maxDiscountAmountCents: command.maxDiscountAmountCents,
      organizationId: command.organizationId,
      // Add actions based on type
      actions: [
        {
          type: this.mapTypeToAction(command.type),
          value: command.value,
        },
      ],
    });

    if (command.code && this.couponRepo) {
      await this.couponRepo.create({
        code: command.code,
        name: command.name,
        description: command.description,
        promotionId: promotion.promotionId,
        type: this.mapTypeToCouponType(command.type),
        discountAmountCents: command.type === 'fixed_amount' ? command.value : undefined,
        minOrderAmountCents: command.minOrderAmountCents,
        maxDiscountAmountCents: command.maxDiscountAmountCents,
        startDate: command.startsAt,
        endDate: command.endsAt,
        maxUsage: command.usageLimit,
        maxUsagePerCustomer: command.usageLimitPerCustomer,
        organizationId: command.organizationId,
      });
    }

    return this.mapToResponse(promotion);
  }

  private mapTypeToCouponType(type: string): CouponType {
    switch (type) {
      case 'percentage':
        return CouponType.PERCENTAGE;
      case 'fixed_amount':
        return CouponType.FIXED_AMOUNT;
      case 'free_shipping':
        return CouponType.FREE_SHIPPING;
      default:
        return CouponType.FIXED_AMOUNT;
    }
  }

  private mapTypeToAction(type: string): 'discountByPercentage' | 'discountByAmount' | 'discountShipping' {
    switch (type) {
      case 'percentage':
        return 'discountByPercentage';
      case 'fixed_amount':
        return 'discountByAmount';
      case 'free_shipping':
        return 'discountShipping';
      default:
        return 'discountByAmount';
    }
  }

  private mapToResponse(promotion: Promotion & { code?: string }): CreatePromotionResponse {
    return {
      promotionId: promotion.promotionId,
      code: promotion.code,
      name: promotion.name,
      status: promotion.status,
      createdAt: promotion.createdAt?.toISOString() || new Date().toISOString(),
    };
  }
}
