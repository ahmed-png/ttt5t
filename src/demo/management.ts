// Session-only data for the original management screens. No network or storage is used.
import {
  approveCommerceDemoTrader,
  createCommerceDemoFactory,
  getCommerceDemoSnapshot,
  listCommerceDemoFactories,
  updateCommerceDemoFactory,
} from './commerce'
type Permission = { key: string; group: string; labelAr: string; labelEn: string }
type Role = { id: string; name: string; description: string; isSystem: boolean; permissions: string[]; createdAt: string }
type Staff = { id: string; fullName: string; email: string; jobTitle: string; status: 'active' | 'suspended'; roleId: string; createdAt: string }
type Trader = {
  id: string; fullName: string; email: string; phone: string; companyName: string
  businessLocation: string; hasBusinessPhoto: false; deferredPercent: number
  reviewStatus: 'pending' | 'approved'; reviewedAt: string | null; orderCount: number
  firstOrderNumber: string | null; firstOrderAt: string | null; createdAt: string
}
type ManufacturingStatus = 'submitted' | 'reviewing' | 'quoted' | 'accepted' | 'in_production' | 'ready' | 'completed' | 'declined' | 'cancelled'
type Manufacturing = {
  id: string; requestNumber: string; traderName: string; companyName: string
  productName: string; productType: string; brandMode: 'business_name' | 'private_brand'
  brandName: string; quantity: number; specifications: string; traderNotes: string
  status: ManufacturingStatus; quoteTotal: number | null; quoteLeadTimeDays: number | null
  quoteNotes: string; staffNotes: string; createdAt: string; updatedAt: string
}
type TicketStatus = 'open' | 'in_progress' | 'resolved'
type Ticket = {
  id: string; ticketNumber: string; traderId: string; traderName: string; companyName: string
  email: string; subject: string; status: TicketStatus; createdAt: string; updatedAt: string
  messages: { id: string; authorType: 'trader' | 'staff'; authorName: string; message: string; createdAt: string }[]
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const permissions: Permission[] = [
  ['dashboard.view', 'عرض لوحة التحكم', 'View dashboard'],
  ['orders.view', 'عرض الطلبات', 'View orders'], ['orders.manage', 'إدارة الطلبات', 'Manage orders'],
  ['traders.view', 'عرض التجار', 'View traders'], ['traders.review', 'مراجعة واعتماد التجار', 'Review traders'],
  ['products.view', 'عرض المنتجات', 'View products'], ['products.manage', 'إضافة وتعديل المنتجات', 'Manage products'],
  ['inventory.view', 'عرض المخزون', 'View inventory'], ['inventory.manage', 'تعديل كميات المخزون', 'Manage inventory'],
  ['manufacturing.view', 'عرض التصنيع الخاص', 'View private label'], ['manufacturing.manage', 'إدارة طلبات التصنيع', 'Manage private label'],
  ['delivery.view', 'عرض التسليم والشحن', 'View delivery'], ['delivery.manage', 'إدارة التسليم والشحن', 'Manage delivery'],
  ['finance.view', 'عرض المالية والفواتير', 'View finance'], ['finance.manage', 'تأكيد الدفعات وإدارة الفواتير', 'Manage payments and invoices'],
  ['finance.terms.manage', 'تحديد نسب الأجل والاستثناءات', 'Manage credit terms and exceptions'],
  ['staff.view', 'عرض الموظفين', 'View staff'], ['staff.manage', 'إنشاء وإدارة حسابات الموظفين', 'Manage staff accounts'],
  ['roles.view', 'عرض الأدوار والصلاحيات', 'View roles'], ['roles.manage', 'إدارة الأدوار والصلاحيات', 'Manage roles and permissions'],
  ['reports.view', 'عرض التقارير', 'View reports'], ['support.view', 'عرض طلبات الدعم الفني', 'View support tickets'],
  ['support.manage', 'إدارة طلبات الدعم الفني', 'Manage support tickets'], ['catalog.view', 'عرض كتالوج المنتجات فقط', 'View product catalog only'],
].map(([key, labelAr, labelEn]) => ({ key, group: key.split('.')[0], labelAr, labelEn }))

const roles: Role[] = [
  { id: 'general-manager', name: 'المدير العام', description: 'وصول كامل لجميع أقسام المنصة وإعداداتها.', isSystem: true, permissions: permissions.map(p => p.key), createdAt: daysAgo(120) },
  { id: 'accountant', name: 'محاسب', description: 'الدفعات والفواتير والمخزون.', isSystem: true, permissions: ['dashboard.view', 'orders.view', 'finance.view', 'finance.manage', 'inventory.view', 'inventory.manage'], createdAt: daysAgo(120) },
  { id: 'delivery-coordinator', name: 'مسؤول التسليم', description: 'متابعة الشحن وتسليم الطلبات.', isSystem: true, permissions: ['dashboard.view', 'orders.view', 'delivery.view', 'delivery.manage'], createdAt: daysAgo(120) },
  { id: 'technical-support', name: 'الدعم الفني', description: 'مساعدة المستخدمين ومتابعة المشكلات.', isSystem: true, permissions: ['dashboard.view', 'staff.view', 'traders.view', 'orders.view', 'support.view', 'support.manage'], createdAt: daysAgo(120) },
  { id: 'promoter', name: 'مروج', description: 'عرض كتالوج المنتجات.', isSystem: true, permissions: ['catalog.view'], createdAt: daysAgo(120) },
  { id: 'catalog-editor', name: 'موظف إدخال المنتجات', description: 'إضافة بيانات المنتجات وصورها وخياراتها.', isSystem: true, permissions: ['dashboard.view', 'products.view', 'products.manage'], createdAt: daysAgo(120) },
]
const staff: Staff[] = [
  { id: 'staff-manager', fullName: 'أحمد علي', email: 'manager@example.com', jobTitle: 'المدير العام', status: 'active', roleId: 'general-manager', createdAt: daysAgo(110) },
  { id: 'staff-accountant', fullName: 'سارة حسن', email: 'sara@example.com', jobTitle: 'محاسبة', status: 'active', roleId: 'accountant', createdAt: daysAgo(75) },
  { id: 'staff-support', fullName: 'عمر كريم', email: 'omar@example.com', jobTitle: 'الدعم الفني', status: 'active', roleId: 'technical-support', createdAt: daysAgo(45) },
]
const traders: Trader[] = [
  { id: 'demo-trader-1', fullName: 'أحمد علي', email: 'ahmed@example.test', phone: '07701234567', companyName: 'شركة الرافدين', businessLocation: 'بغداد', hasBusinessPhoto: false, deferredPercent: 30, reviewStatus: 'pending', reviewedAt: null, orderCount: 1, firstOrderNumber: 'DJ-2026-1001', firstOrderAt: daysAgo(1), createdAt: daysAgo(8) },
  { id: 'demo-trader-2', fullName: 'سارة حسن', email: 'sara@example.test', phone: '07801234567', companyName: 'أسواق النخيل', businessLocation: 'البصرة', hasBusinessPhoto: false, deferredPercent: 50, reviewStatus: 'approved', reviewedAt: daysAgo(2), orderCount: 1, firstOrderNumber: 'DJ-2026-1002', firstOrderAt: daysAgo(3), createdAt: daysAgo(50) },
  { id: 'demo-trader-3', fullName: 'عمر كريم', email: 'omar@example.test', phone: '07901234567', companyName: 'متاجر دجلة', businessLocation: 'أربيل', hasBusinessPhoto: false, deferredPercent: 30, reviewStatus: 'approved', reviewedAt: daysAgo(4), orderCount: 1, firstOrderNumber: 'DJ-2026-1003', firstOrderAt: daysAgo(5), createdAt: daysAgo(30) },
  { id: 'demo-trader-4', fullName: 'حيدر عباس', email: 'haider@example.test', phone: '07704567890', companyName: 'متجر بغداد', businessLocation: 'بغداد', hasBusinessPhoto: false, deferredPercent: 0, reviewStatus: 'pending', reviewedAt: null, orderCount: 0, firstOrderNumber: null, firstOrderAt: null, createdAt: daysAgo(3) },
]
const requests: Manufacturing[] = [
  { id: 'mfg-1', requestNumber: 'MFG-1001', traderName: traders[0].fullName, companyName: traders[0].companyName, productName: 'مناديل ورقية', productType: 'منتجات منزلية', brandMode: 'private_brand', brandName: 'الرافدين', quantity: 5000, specifications: 'عبوات مناديل ناعمة بثلاث طبقات وتصميم خاص بالعلامة.', traderNotes: 'يرجى إرسال عينة قبل الإنتاج.', status: 'submitted', quoteTotal: null, quoteLeadTimeDays: null, quoteNotes: '', staffNotes: '', createdAt: daysAgo(2), updatedAt: daysAgo(2) },
  { id: 'mfg-2', requestNumber: 'MFG-1002', traderName: traders[1].fullName, companyName: traders[1].companyName, productName: 'أكواب ورقية', productType: 'مستلزمات ضيافة', brandMode: 'business_name', brandName: traders[1].companyName, quantity: 10000, specifications: 'أكواب ورقية مطبوعة بشعار الشركة، سعة ٢٥٠ مل.', traderNotes: '', status: 'reviewing', quoteTotal: null, quoteLeadTimeDays: null, quoteNotes: '', staffNotes: '', createdAt: daysAgo(8), updatedAt: daysAgo(6) },
  { id: 'mfg-3', requestNumber: 'MFG-1003', traderName: traders[1].fullName, companyName: traders[1].companyName, productName: 'أكياس تسوق', productType: 'تغليف', brandMode: 'private_brand', brandName: 'النور', quantity: 3000, specifications: 'أكياس متينة قابلة لإعادة الاستخدام مع شعار المتجر.', traderNotes: '', status: 'accepted', quoteTotal: 2250000, quoteLeadTimeDays: 14, quoteNotes: 'يشمل الطباعة والتغليف.', staffNotes: '', createdAt: daysAgo(25), updatedAt: daysAgo(4) },
]
const tickets: Ticket[] = [
  { id: 'ticket-1', ticketNumber: 'SUP-1001', traderId: traders[0].id, traderName: traders[0].fullName, companyName: traders[0].companyName, email: traders[0].email, subject: 'استفسار عن التوصيل', status: 'open', createdAt: daysAgo(1), updatedAt: daysAgo(1), messages: [{ id: 'message-1', authorType: 'trader', authorName: traders[0].fullName, message: 'متى يتوقع وصول طلبي الأخير إلى الكرادة؟', createdAt: daysAgo(1) }] },
  { id: 'ticket-2', ticketNumber: 'SUP-1002', traderId: traders[1].id, traderName: traders[1].fullName, companyName: traders[1].companyName, email: traders[1].email, subject: 'نسخة من الفاتورة', status: 'in_progress', createdAt: daysAgo(4), updatedAt: daysAgo(3), messages: [{ id: 'message-2', authorType: 'trader', authorName: traders[1].fullName, message: 'أحتاج نسخة من فاتورة الطلب الأخير.', createdAt: daysAgo(4) }, { id: 'message-3', authorType: 'staff', authorName: 'عمر كريم', message: 'نعمل على تجهيز نسخة من الفاتورة.', createdAt: daysAgo(3) }] },
]
let sequence = 0
const id = (prefix: string) => `${prefix}-demo-${++sequence}`
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
function objectBody(body: unknown): Record<string, unknown> {
  if (typeof body === 'string') {
    try { body = JSON.parse(body) as unknown } catch { throw new Error('Invalid JSON body') }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid request body')
  return body as Record<string, unknown>
}
function text(value: unknown, name: string, min: number, max: number, trim = true): string {
  if (typeof value !== 'string') throw new Error(`Invalid ${name}`)
  const result = trim ? value.trim() : value
  if (result.length < min || result.length > max) throw new Error(`Invalid ${name}`)
  return result
}
function integer(value: unknown, name: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${name}`)
  return value
}
function getRole(roleId: string): Role {
  const role = roles.find(item => item.id === roleId)
  if (!role) throw new Error('ROLE_NOT_FOUND')
  return role
}
function staffRecord(member: Staff) {
  return { ...member, roleName: getRole(member.roleId).name }
}
function roleRecord(role: Role) {
  return { ...role, staffCount: staff.filter(member => member.roleId === role.id).length }
}
function traderRecord(trader: Trader) {
  const orders = getCommerceDemoSnapshot().orders
    .filter(order => order.traderId === trader.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return { ...trader, orderCount: orders.length, firstOrderNumber: orders[0]?.orderNumber ?? null, firstOrderAt: orders[0]?.createdAt ?? null }
}
function roleInput(body: unknown) {
  const data = objectBody(body)
  const name = text(data.name, 'name', 2, 60)
  const description = text(data.description ?? '', 'description', 0, 240)
  if (!Array.isArray(data.permissions) || data.permissions.length > 100 || data.permissions.some(key => typeof key !== 'string' || !permissions.some(p => p.key === key)) || new Set(data.permissions).size !== data.permissions.length) throw new Error('Invalid permissions')
  return { name, description, permissions: data.permissions as string[] }
}
function report(rangeDays: 7 | 30 | 90) {
  const { orders, products: inventory } = getCommerceDemoSnapshot()
  const recent = orders.filter(order => Date.parse(order.createdAt) >= Date.now() - rangeDays * 86_400_000)
  const active = recent.filter(order => order.status !== 'cancelled')
  const daily = new Map<string, { date: string; orderCount: number; sales: number }>()
  const products = new Map<string, { productName: string; quantity: number; sales: number }>()
  const topTraders = new Map<string, { companyName: string; orderCount: number; sales: number }>()
  for (const order of active) {
    const date = order.createdAt.slice(0, 10)
    const day = daily.get(date) ?? { date, orderCount: 0, sales: 0 }
    day.orderCount++; day.sales += order.totalAmount; daily.set(date, day)
    for (const item of order.items) {
      const product = products.get(item.productName) ?? { productName: item.productName, quantity: 0, sales: 0 }
      product.quantity += item.quantity; product.sales += item.lineTotal + item.customsTotal; products.set(item.productName, product)
    }
    const trader = topTraders.get(order.traderId) ?? { companyName: order.companyName, orderCount: 0, sales: 0 }
    trader.orderCount++; trader.sales += order.totalAmount; topTraders.set(order.traderId, trader)
  }
  return {
    rangeDays, orderCount: active.length, cancelledOrderCount: recent.length - active.length,
    totalSales: active.reduce((sum, order) => sum + order.totalAmount, 0),
    receivedAmount: recent.reduce((sum, order) => sum + order.amountReceived, 0),
    outstandingAmount: active.reduce((sum, order) => sum + Math.max(0, order.remainingAmount), 0),
    activeTraderCount: topTraders.size, newTraderCount: traders.filter(t => Date.parse(t.createdAt) >= Date.now() - rangeDays * 86_400_000).length,
    pendingTraderReviews: traders.filter(t => t.reviewStatus === 'pending').length,
    totalStock: inventory.reduce((sum, product) => sum + product.totalStock, 0),
    lowStockVariantCount: inventory.flatMap(product => product.variants).filter(variant => variant.stock <= 25).length,
    dailySales: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)),
    topProducts: [...products.values()].sort((a, b) => b.sales - a.sales).slice(0, 5),
    topTraders: [...topTraders.values()].sort((a, b) => b.sales - a.sales).slice(0, 5),
  }
}

export function handleManagementDemo(path: string, method: string, body: unknown): unknown {
  const url = new URL(path, 'http://demo.local')
  const pathname = url.pathname
  method = method.toUpperCase()
  let match: RegExpMatchArray | null
  if (pathname === '/api/permissions') {
    if (method !== 'GET') throw new Error('Unsupported permissions action')
    return copy({ permissions })
  }
  if (pathname === '/api/roles') {
    if (method === 'GET') return copy({ roles: roles.map(roleRecord) })
    if (method === 'POST') {
      const input = roleInput(body)
      const role: Role = { id: id('role'), ...input, permissions: [...input.permissions], isSystem: false, createdAt: new Date().toISOString() }
      roles.push(role)
      return copy({ role: roleRecord(role) })
    }
    throw new Error('Unsupported roles action')
  }
  if ((match = pathname.match(/^\/api\/roles\/([^/]+)$/))) {
    if (method !== 'PUT') throw new Error('Unsupported role action')
    const input = roleInput(body)
    const role = getRole(decodeURIComponent(match[1]))
    if (role.id === 'general-manager') throw new Error('SYSTEM_ROLE_LOCKED')
    Object.assign(role, input, { permissions: [...input.permissions] })
    return copy({ role: roleRecord(role) })
  }
  if (pathname === '/api/staff') {
    if (method === 'GET') return copy({ staff: staff.map(staffRecord) })
    if (method === 'POST') {
      const data = objectBody(body)
      const fullName = text(data.fullName, 'fullName', 2, 100)
      const email = text(data.email, 'email', 3, 254).toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email')
      if (staff.some(member => member.email.toLowerCase() === email)) throw new Error('EMAIL_ALREADY_EXISTS')
      const jobTitle = text(data.jobTitle, 'jobTitle', 2, 80)
      const roleId = text(data.roleId, 'roleId', 1, 80, false)
      getRole(roleId)
      if (roleId === 'general-manager') throw new Error('GENERAL_MANAGER_ROLE_LOCKED')
      const password = text(data.password, 'password', 12, 72, false)
      if (new TextEncoder().encode(password).length > 72) throw new Error('PASSWORD_TOO_LONG')
      const member: Staff = { id: id('staff'), fullName, email, jobTitle, roleId, status: 'active', createdAt: new Date().toISOString() }
      staff.push(member)
      return copy({ staff: staffRecord(member) })
    }
    throw new Error('Unsupported staff action')
  }
  if ((match = pathname.match(/^\/api\/staff\/([^/]+)(\/status)?$/))) {
    if (method !== 'PATCH') throw new Error('Unsupported staff action')
    const member = staff.find(item => item.id === decodeURIComponent(match![1]))
    if (!member) throw new Error('STAFF_NOT_FOUND')
    if (member.roleId === 'general-manager') throw new Error('GENERAL_MANAGER_PROTECTED')
    const data = objectBody(body)
    if (match[2]) {
      if (data.status !== 'active' && data.status !== 'suspended') throw new Error('Invalid status')
      member.status = data.status
    } else {
      const jobTitle = text(data.jobTitle, 'jobTitle', 2, 80)
      const roleId = text(data.roleId, 'roleId', 1, 80, false)
      getRole(roleId)
      if (roleId === 'general-manager') throw new Error('GENERAL_MANAGER_ROLE_LOCKED')
      Object.assign(member, { jobTitle, roleId })
    }
    return copy({ staff: staffRecord(member) })
  }
  if (pathname === '/api/traders') {
    if (method !== 'GET') throw new Error('Unsupported traders action')
    return copy({ traders: traders.map(traderRecord) })
  }
  if ((match = pathname.match(/^\/api\/traders\/([^/]+)\/review$/))) {
    if (method !== 'PATCH') throw new Error('Unsupported trader review action')
    if (objectBody(body).decision !== 'approve') throw new Error('Invalid review decision')
    const trader = traders.find(item => item.id === decodeURIComponent(match![1]))
    if (!trader) throw new Error('TRADER_NOT_FOUND')
    if (!traderRecord(trader).orderCount) throw new Error('TRADER_FIRST_ORDER_REQUIRED')
    if (trader.reviewStatus !== 'approved') { trader.reviewStatus = 'approved'; trader.reviewedAt = new Date().toISOString() }
    approveCommerceDemoTrader(trader.id)
    return copy({ trader })
  }
  if (pathname === '/api/factories') {
    if (method === 'GET') return copy({ factories: listCommerceDemoFactories() })
    if (method === 'POST') return copy({ factory: createCommerceDemoFactory(body) })
    throw new Error('Unsupported factories action')
  }
  if ((match = pathname.match(/^\/api\/factories\/([^/]+)$/))) {
    if (method !== 'PATCH') throw new Error('Unsupported factory action')
    return copy({ factory: updateCommerceDemoFactory(decodeURIComponent(match[1]), body) })
  }
  if (pathname === '/api/manufacturing/requests') {
    if (method !== 'GET') throw new Error('Unsupported manufacturing action')
    return copy({ requests })
  }
  if ((match = pathname.match(/^\/api\/manufacturing\/requests\/([^/]+)$/))) {
    if (method !== 'PATCH') throw new Error('Unsupported manufacturing action')
    const data = objectBody(body)
    const request = requests.find(item => item.id === decodeURIComponent(match![1]))
    if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
    const transitions: Partial<Record<ManufacturingStatus, string[]>> = { submitted: ['reviewing', 'declined'], reviewing: ['quoted', 'declined'], accepted: ['in_production'], in_production: ['ready'], ready: ['completed'] }
    if (typeof data.status !== 'string' || !transitions[request.status]?.includes(data.status)) throw new Error('INVALID_MANUFACTURING_TRANSITION')
    const staffNotes = data.staffNotes === undefined ? request.staffNotes : text(data.staffNotes, 'staffNotes', 0, 1000)
    let quoteTotal = request.quoteTotal, quoteLeadTimeDays = request.quoteLeadTimeDays, quoteNotes = request.quoteNotes
    if (data.status === 'quoted') {
      quoteTotal = integer(data.quoteTotal, 'quoteTotal', 1, 1_000_000_000_000)
      quoteLeadTimeDays = integer(data.quoteLeadTimeDays, 'quoteLeadTimeDays', 1, 365)
      if (data.quoteNotes !== undefined) quoteNotes = text(data.quoteNotes, 'quoteNotes', 0, 1000)
    } else if (data.quoteTotal !== undefined || data.quoteLeadTimeDays !== undefined || data.quoteNotes !== undefined) throw new Error('Quote details require quoted status')
    Object.assign(request, { status: data.status, quoteTotal, quoteLeadTimeDays, quoteNotes, staffNotes, updatedAt: new Date().toISOString() })
    return copy({ request })
  }
  if (pathname === '/api/support/tickets') {
    if (method !== 'GET') throw new Error('Unsupported support action')
    const rank: Record<TicketStatus, number> = { open: 0, in_progress: 1, resolved: 2 }
    return copy({ tickets: [...tickets].sort((a, b) => rank[a.status] - rank[b.status] || b.updatedAt.localeCompare(a.updatedAt)) })
  }
  if ((match = pathname.match(/^\/api\/support\/tickets\/([^/]+)$/))) {
    if (method !== 'PATCH') throw new Error('Unsupported support action')
    const data = objectBody(body)
    const message = text(data.message, 'message', 1, 2000)
    if (data.status !== undefined && data.status !== 'open' && data.status !== 'in_progress' && data.status !== 'resolved') throw new Error('Invalid status')
    const ticket = tickets.find(item => item.id === decodeURIComponent(match![1]))
    if (!ticket) throw new Error('SUPPORT_TICKET_NOT_FOUND')
    const now = new Date().toISOString()
    ticket.messages.push({ id: id('message'), authorType: 'staff', authorName: staff[0].fullName, message, createdAt: now })
    ticket.status = data.status ?? 'in_progress'
    ticket.updatedAt = now
    return copy({ ticket })
  }
  if (pathname === '/api/reports/summary') {
    if (method !== 'GET') throw new Error('Unsupported reports action')
    const range = url.searchParams.get('rangeDays') ?? '30'
    if (range !== '7' && range !== '30' && range !== '90') throw new Error('REPORT_RANGE_INVALID')
    return copy({ report: report(Number(range) as 7 | 30 | 90) })
  }
  return undefined
}
