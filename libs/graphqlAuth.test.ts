import { requireBusinessAuth, requireCustomerAuth } from './graphqlAuth';

describe('libs/graphqlAuth (AUTH-09)', () => {
  it('should allow organization JWT users with role=organization on requireBusinessAuth', () => {
    const user = requireBusinessAuth({
      user: { id: 'org-1', email: 'm@org.com', role: 'organization' },
    });
    expect(user.id).toBe('org-1');
  });

  it('should reject organization/admin users on requireCustomerAuth', () => {
    expect(() =>
      requireCustomerAuth({
        user: { userId: 'admin-1', type: 'admin', role: 'ADMIN' },
      }),
    ).toThrow('Customer authentication required');
  });

  it('should allow customer JWT users using id claim on requireCustomerAuth', () => {
    const res = requireCustomerAuth({
      user: { id: 'cust-1', type: 'customer', role: 'customer' },
    });
    expect(res.customerId).toBe('cust-1');
  });
});
