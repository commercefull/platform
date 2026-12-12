import { GetOrderCommand } from '../../application/useCases/GetOrder';
import { GetCustomerOrdersCommand } from '../../application/useCases/GetCustomerOrders';
import { ListOrdersCommand } from '../../application/useCases/ListOrders';
import { parsePagination } from '../../../../libs/validation';
import { requireCustomerAuth, requireBusinessAuth, type GraphQLAuthContext } from '../../../../libs/graphqlAuth';
import { getOrderUseCase, getCustomerOrdersUseCase, listOrdersUseCase } from '../../application/useCases/wired';

export const orderResolvers = {
  Query: {
    order: async (
      _parent: unknown,
      args: {
        orderId?: string;
        orderNumber?: string;
      },
      context: GraphQLAuthContext,
    ) => {
      const { customerId } = requireCustomerAuth(context);
      const useCase = getOrderUseCase;
      const command = new GetOrderCommand(args.orderId, args.orderNumber, customerId);
      return useCase.execute(command);
    },

    myOrders: async (
      _parent: unknown,
      args: {
        customerId: string;
        limit?: number;
        offset?: number;
        orderBy?: string;
        orderDirection?: 'asc' | 'desc';
      },
      context: GraphQLAuthContext,
    ) => {
      const { customerId } = requireCustomerAuth(context);
      const useCase = getCustomerOrdersUseCase;
      const { limit, offset } = parsePagination({ limit: args.limit, offset: args.offset });
      const command = new GetCustomerOrdersCommand(customerId, limit, offset, args.orderBy ?? 'createdAt', args.orderDirection ?? 'desc');
      return useCase.execute(command);
    },

    orders: async (
      _parent: unknown,
      args: {
        filters?: Record<string, unknown>;
        limit?: number;
        offset?: number;
        orderBy?: string;
        orderDirection?: 'asc' | 'desc';
      },
      context: GraphQLAuthContext,
    ) => {
      requireBusinessAuth(context);
      const useCase = listOrdersUseCase;
      const { limit, offset } = parsePagination({ limit: args.limit, offset: args.offset });
      const command = new ListOrdersCommand(args.filters as Record<string, unknown> | undefined, {
        limit,
        offset,
        orderBy: args.orderBy ?? 'createdAt',
        orderDirection: args.orderDirection ?? 'desc',
      });
      return useCase.execute(command);
    },
  },
};
