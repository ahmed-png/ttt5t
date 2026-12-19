import type { AuthUser } from '../auth/AuthGate'

const permissions = [
  'dashboard.view', 'orders.view', 'orders.manage', 'traders.view', 'traders.review',
  'products.view', 'products.manage', 'inventory.view', 'inventory.manage',
  'manufacturing.view', 'manufacturing.manage', 'delivery.view', 'delivery.manage',
  'finance.view', 'finance.manage', 'finance.terms.manage', 'staff.view', 'staff.manage',
  'roles.view', 'roles.manage', 'reports.view', 'support.view', 'support.manage', 'catalog.view',
]

export function createDemoUser(fullName = 'المدير التجريبي', username = 'demo', email = 'demo@example.test'): AuthUser {
  return {
    id: 'demo-manager',
    fullName,
    username,
    email,
    jobTitle: 'المدير العام',
    status: 'active',
    roleId: 'general-manager',
    roleName: 'المدير العام',
    permissions,
  }
}

export let demoUser = createDemoUser()

export function setDemoUser(user: AuthUser) {
  demoUser = user
}
