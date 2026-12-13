/**
 * Predictive Analytics Use Case
 *
 * Provides AI-powered analytics: sales forecasting, churn prediction,
 * inventory optimization, product recommendations, and customer segmentation.
 */

import { query } from '../../../../libs/db';
import {
  SalesForecast,
  ChurnPrediction,
  InventoryOptimization,
  ProductRecommendations,
  CustomerSegmentation,
} from '../../domain/entities/AnalyticsReport';
import { AnalyticsValidationError } from '../../domain/errors/AnalyticsErrors';

function calculateTrendSlope(data: Array<{ date: Date; revenueCents: number }>): number {
  if (data.length < 2) return 0;
  const n = data.length;
  const sumX = data.reduce((sum, _d, i) => sum + i, 0);
  const sumY = data.reduce((sum, d) => sum + d.revenueCents, 0);
  const sumXY = data.reduce((sum, d, i) => sum + i * d.revenueCents, 0);
  const sumXX = data.reduce((sum, _d, i) => sum + i * i, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const avgRevenueCents = sumY / n;
  return slope / avgRevenueCents;
}

function getSeasonalFactor(date: Date): number {
  const dayOfWeek = date.getDay();
  const seasonalFactors = { 0: 1.1, 1: 0.9, 2: 0.8, 3: 0.8, 4: 0.9, 5: 1.2, 6: 1.3 };
  return seasonalFactors[dayOfWeek as keyof typeof seasonalFactors] || 1.0;
}

export class PredictiveAnalyticsUseCase {
  async forecastSalesRevenue(
    historicalData: Array<{ date: Date; revenueCents: number; orders: number }>,
    forecastDays: number = 30,
  ): Promise<SalesForecast> {
    if (historicalData.length < 7) {
      throw new AnalyticsValidationError('Insufficient historical data for forecasting');
    }

    const recentData = historicalData.slice(-30);
    const avgRevenueCents = recentData.reduce((sum, d) => sum + d.revenueCents, 0) / recentData.length;
    const slope = calculateTrendSlope(recentData);

    const predictions = [];
    const lastDate = new Date(recentData[recentData.length - 1].date);

    for (let i = 1; i <= forecastDays; i++) {
      const forecastDate = new Date(lastDate);
      forecastDate.setDate(forecastDate.getDate() + i);

      const basePrediction = avgRevenueCents * (1 + slope * i);
      const seasonalFactor = getSeasonalFactor(forecastDate);
      const predicted = basePrediction * seasonalFactor;
      const confidence = Math.max(0.5, 0.9 - (i / forecastDays) * 0.4);

      predictions.push({
        date: forecastDate,
        predicted: Math.max(0, predicted),
        confidence,
      });
    }

    return {
      predictions,
      trends: { slope, seasonality: 1.05, accuracy: 0.75 },
    };
  }

  async predictCustomerChurn(
    customerId: string,
    historicalData: Array<{ date: Date; orders: number; revenueCents: number }>,
  ): Promise<ChurnPrediction> {
    const totalOrders = historicalData.reduce((sum, d) => sum + d.orders, 0);
    const totalRevenueCents = historicalData.reduce((sum, d) => sum + d.revenueCents, 0);
    const avgOrderValueCents = totalRevenueCents / totalOrders;

    const lastOrderDate = new Date(Math.max(...historicalData.map(d => d.date.getTime())));
    const daysSinceLastOrder = Math.floor((Date.now() - lastOrderDate.getTime()) / (1000 * 60 * 60 * 24));

    const recencyScore = Math.min(1, daysSinceLastOrder / 90);
    const frequencyScore = Math.min(1, 1 / Math.max(1, totalOrders / 12));
    const monetaryScore = Math.min(1, 500 / Math.max(1, avgOrderValueCents));

    const churnProbability = recencyScore * 0.4 + frequencyScore * 0.3 + monetaryScore * 0.3;

    let riskLevel: 'low' | 'medium' | 'high';
    if (churnProbability < 0.3) riskLevel = 'low';
    else if (churnProbability < 0.7) riskLevel = 'medium';
    else riskLevel = 'high';

    const factors = [
      { factor: 'Days since last order', impact: recencyScore, weight: 0.4 },
      { factor: 'Order frequency', impact: frequencyScore, weight: 0.3 },
      { factor: 'Average order value', impact: monetaryScore, weight: 0.3 },
    ];

    const recommendations: string[] = [];
    if (riskLevel === 'high') {
      recommendations.push('Send immediate re-engagement email');
      recommendations.push('Offer special discount for next purchase');
      recommendations.push('Personalized product recommendations');
    } else if (riskLevel === 'medium') {
      recommendations.push('Send win-back campaign');
      recommendations.push('Loyalty program reminder');
    }

    return { churnProbability, riskLevel, factors, recommendations };
  }

  async optimizeInventoryLevels(): Promise<InventoryOptimization> {
    const productData = await query<
      Array<{
        product_id: string;
        name: string;
        stock_quantity: string;
        reorder_point: string;
        daily_sales_avg: string;
        sales_volatility: string;
      }>
    >(
      `SELECT
        p."productId" as product_id,
        p.name,
        COALESCE(il.qty, 0) as stock_quantity,
        COALESCE(il."minStockLevel", 10) as reorder_point,
        AVG(oi.quantity) as daily_sales_avg,
        STDDEV(oi.quantity) as sales_volatility
      FROM product p
      LEFT JOIN "orderItem" oi ON p."productId" = oi."productId"
      LEFT JOIN "order" o ON oi."orderId" = o."orderId" AND o."createdAt" >= CURRENT_DATE - INTERVAL '90 days'
      LEFT JOIN (
        SELECT "productId", SUM("availableQuantity") as qty, MAX("minStockLevel") as "minStockLevel"
        FROM "inventoryLevel" GROUP BY "productId"
      ) il ON il."productId" = p."productId"
      WHERE p.status = 'active' AND p."deletedAt" IS NULL
      GROUP BY p."productId", p.name, il.qty, il."minStockLevel"`,
    );

    const recommendations: InventoryOptimization['recommendations'] = [];
    const alerts: InventoryOptimization['alerts'] = [];
    const productDataSafe = productData || [];

    for (const product of productDataSafe) {
      const currentStock = parseInt(product.stock_quantity) || 0;
      const reorderPoint = parseInt(product.reorder_point) || 10;
      const dailySalesAvg = parseFloat(product.daily_sales_avg) || 0;
      const salesVolatility = parseFloat(product.sales_volatility) || 0;

      const leadTimeDays = 7;
      const safetyStock = salesVolatility * Math.sqrt(leadTimeDays) * 1.645;
      const recommendedStock = dailySalesAvg * leadTimeDays + safetyStock + reorderPoint;
      const confidence = Math.min(0.9, Math.max(0.5, 1 - salesVolatility / dailySalesAvg));

      recommendations.push({
        productId: product.product_id,
        currentStock,
        recommendedStock: Math.ceil(recommendedStock),
        reorderPoint,
        confidence,
        reason: `Based on ${dailySalesAvg.toFixed(1)} daily sales with ${leadTimeDays}-day lead time`,
      });

      if (currentStock <= reorderPoint) {
        alerts.push({
          productId: product.product_id,
          alertType: 'reorder',
          severity: 'high',
          message: `Stock below reorder point (${currentStock} <= ${reorderPoint})`,
        });
      } else if (currentStock > recommendedStock * 1.5) {
        alerts.push({
          productId: product.product_id,
          alertType: 'overstock',
          severity: 'medium',
          message: `Potential overstock (${currentStock} vs recommended ${Math.ceil(recommendedStock)})`,
        });
      }
    }

    return { recommendations, alerts };
  }

  async generateProductRecommendations(customerId: string): Promise<ProductRecommendations> {
    const customerPurchases = await query<Array<{ product_id: string; category: string; purchased_at: string }>>(
      `SELECT DISTINCT
        oi."productId" as product_id,
        pc.name as category,
        o."createdAt" as purchased_at
      FROM "orderItem" oi
      JOIN "order" o ON oi."orderId" = o."orderId"
      JOIN product p ON oi."productId" = p."productId"
      LEFT JOIN "productCategoryMap" pcm ON pcm."productId" = p."productId" AND pcm."isPrimary" = true
      LEFT JOIN "productCategory" pc ON pc."productCategoryId" = pcm."productCategoryId"
      WHERE o."customerId" = $1 AND o.status = 'completed'
      ORDER BY o."createdAt" DESC
      LIMIT 50`,
      [customerId],
    );

    const personalized: Array<{ productId: string; score: number; reason: string }> = [];
    const categoryCounts = new Map<string, number>();

    if (customerPurchases) {
      customerPurchases.forEach(purchase => {
        const count = categoryCounts.get(purchase.category) || 0;
        categoryCounts.set(purchase.category, count + 1);
      });
    }

    for (const [category, count] of categoryCounts) {
      const categoryProducts = await query<Array<{ product_id: string }>>(
        `SELECT p."productId" as product_id FROM product p
         JOIN "productCategoryMap" pcm ON pcm."productId" = p."productId"
         JOIN "productCategory" pc ON pc."productCategoryId" = pcm."productCategoryId"
         WHERE pc.name = $1 AND p.status = 'active' AND p."deletedAt" IS NULL
         ORDER BY RANDOM() LIMIT 5`,
        [category],
      );

      if (categoryProducts) {
        categoryProducts.forEach(product => {
          personalized.push({
            productId: product.product_id,
            score: count / (customerPurchases?.length || 1),
            reason: `Based on ${count} purchases in ${category}`,
          });
        });
      }
    }

    const trending = await query<Array<{ product_id: string; sales_count: string; category: string }>>(
      `SELECT
        oi."productId" as product_id,
        COUNT(*) as sales_count,
        pc.name as category
      FROM "orderItem" oi
      JOIN "order" o ON oi."orderId" = o."orderId"
      JOIN product p ON oi."productId" = p."productId"
      LEFT JOIN "productCategoryMap" pcm ON pcm."productId" = p."productId" AND pcm."isPrimary" = true
      LEFT JOIN "productCategory" pc ON pc."productCategoryId" = pcm."productCategoryId"
      WHERE o."createdAt" >= CURRENT_DATE - INTERVAL '30 days'
        AND o.status = 'completed'
      GROUP BY oi."productId", pc.name
      ORDER BY sales_count DESC
      LIMIT 10`,
    ).then(rows =>
      rows
        ? rows.map(row => ({
            productId: row.product_id,
            trend: parseInt(row.sales_count),
            category: row.category,
          }))
        : [],
    );

    const complementary = await query<Array<{ product_a: string; product_b: string; frequency: string }>>(
      `SELECT
        o1."productId" as product_a,
        o2."productId" as product_b,
        COUNT(*) as frequency
      FROM "orderItem" o1
      JOIN "orderItem" o2 ON o1."orderId" = o2."orderId" AND o1."productId" != o2."productId"
      JOIN "order" ord ON o1."orderId" = ord."orderId"
      WHERE ord."createdAt" >= CURRENT_DATE - INTERVAL '90 days'
        AND ord.status = 'completed'
      GROUP BY o1."productId", o2."productId"
      ORDER BY frequency DESC
      LIMIT 10`,
    ).then(rows =>
      rows
        ? rows.map(row => ({
            productId: row.product_b,
            baseProductId: row.product_a,
            lift: parseInt(row.frequency),
          }))
        : [],
    );

    return {
      personalized: personalized.slice(0, 10),
      trending,
      complementary,
    };
  }

  async performCustomerSegmentation(): Promise<CustomerSegmentation> {
    const customerRFM = await query<Array<{ customer_id: string; recency: string; frequency: string; monetary: string }>>(
      `WITH customer_rfm AS (
        SELECT
          "customerId" as customer_id,
          EXTRACT(EPOCH FROM (CURRENT_DATE - MAX("createdAt"))) / 86400 as recency,
          COUNT(*) as frequency,
          SUM("totalAmountCents") as monetary
        FROM "order"
        WHERE status = 'completed' AND "createdAt" >= CURRENT_DATE - INTERVAL '1 year'
        GROUP BY "customerId"
      )
      SELECT
        customer_id,
        recency::text,
        frequency::text,
        monetary::text
      FROM customer_rfm`,
    );

    const segments: CustomerSegmentation['segments'] = [
      {
        id: 'champions',
        name: 'Champions',
        size: 0,
        characteristics: { recency: '< 30 days', frequency: 'high', monetary: 'high' },
        avgLifetimeValue: 0,
        churnRate: 0.05,
      },
      {
        id: 'loyal',
        name: 'Loyal Customers',
        size: 0,
        characteristics: { recency: '< 90 days', frequency: 'medium', monetary: 'medium' },
        avgLifetimeValue: 0,
        churnRate: 0.15,
      },
      {
        id: 'at_risk',
        name: 'At Risk',
        size: 0,
        characteristics: { recency: '90-180 days', frequency: 'low', monetary: 'medium' },
        avgLifetimeValue: 0,
        churnRate: 0.35,
      },
      {
        id: 'lost',
        name: 'Lost',
        size: 0,
        characteristics: { recency: '> 180 days', frequency: 'low', monetary: 'low' },
        avgLifetimeValue: 0,
        churnRate: 0.75,
      },
    ];

    if (customerRFM) {
      customerRFM.forEach(customer => {
        const recency = parseFloat(customer.recency);
        const frequency = parseInt(customer.frequency);
        const monetary = parseFloat(customer.monetary);

        let segmentId = 'lost';

        if (recency < 30 && frequency > 10 && monetary > 500) {
          segmentId = 'champions';
        } else if (recency < 90 && frequency > 5 && monetary > 200) {
          segmentId = 'loyal';
        } else if (recency < 180 && frequency > 2) {
          segmentId = 'at_risk';
        }

        const segment = segments.find(s => s.id === segmentId);
        if (segment) {
          segment.size++;
        }
      });
    }

    return { segments, segmentMigration: [] };
  }
}

export const predictiveAnalyticsUseCase = new PredictiveAnalyticsUseCase();
