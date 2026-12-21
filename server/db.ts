import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import Database from 'better-sqlite3'
import type { Database as DatabaseInstance } from 'better-sqlite3'

export type PermissionDefinition = {
  key: string
  group: string
  labelAr: string
  labelEn: string
}

export type SessionUser = {
  id: string
  fullName: string
  email: string
  username: string | null
  jobTitle: string
  status: 'active' | 'suspended'
  roleId: string
  roleName: string
  permissions: string[]
}

export type StaffRecord = Omit<SessionUser, 'permissions'> & {
  createdAt: string
}

export type TraderAccount = {
  id: string
  fullName: string
  email: string
  phone: string
  companyName: string
  businessLocation: string
  hasBusinessPhoto: boolean
  deferredPercent: number
  reviewStatus: 'pending' | 'approved'
  reviewedAt: string | null
  reviewedBy: string | null
  createdAt: string
}

export type TraderReviewRecord = TraderAccount & {
  orderCount: number
  firstOrderNumber: string | null
  firstOrderAt: string | null
}

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved'

export type SupportTicketRecord = {
  id: string
  ticketNumber: string
  traderId: string
  traderName: string
  companyName: string
  email: string
  subject: string
  status: SupportTicketStatus
  createdAt: string
  updatedAt: string
  messages: {
    id: string
    authorType: 'trader' | 'staff'
    authorName: string
    message: string
    createdAt: string
  }[]
}

export type BusinessReport = {
  rangeDays: 7 | 30 | 90
  orderCount: number
  cancelledOrderCount: number
  totalSales: number
  receivedAmount: number
  outstandingAmount: number
  activeTraderCount: number
  newTraderCount: number
  pendingTraderReviews: number
  totalStock: number
  lowStockVariantCount: number
  dailySales: { date: string; orderCount: number; sales: number }[]
  topProducts: { productName: string; quantity: number; sales: number }[]
  topTraders: { companyName: string; orderCount: number; sales: number }[]
}

export type TraderBusinessPhoto = {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp'
  data: Buffer
}

export type ProductVariant = {
  id: string
  productId: string
  color: string
  size: string
  stock: number
}

export type ProductMediaKind = 'image' | 'video'
export type ProductMediaContentType = 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm'
export type ProductMediaInput = {
  kind: ProductMediaKind
  contentType: ProductMediaContentType
  data: Buffer
}
export type ProductMediaRecord = {
  id: string
  kind: ProductMediaKind
  contentType: ProductMediaContentType
  size: number
}

export type ProductRecord = {
  id: string
  factoryId: string | null
  factoryName: string | null
  name: string
  category: string
  description: string
  customsDetails: string
  customsFeePerUnit: number
  shippingFeePerUnit: number
  wholesalePrice: number
  minimumOrderQuantity: number
  totalStock: number
  variants: ProductVariant[]
  media: ProductMediaRecord[]
  createdAt: string
  updatedAt: string
}

export type TraderCartLine = {
  variantId: string
  productId: string
  productName: string
  color: string
  size: string
  unitPrice: number
  customsDetails: string
  customsFeePerUnit: number
  shippingFeePerUnit: number
  minimumOrderQuantity: number
  quantity: number
  availableStock: number
  lineTotal: number
}

export type OrderRecord = {
  id: string
  orderNumber: string
  traderId: string
  traderName: string
  companyName: string
  email: string
  businessLocation: string
  hasBusinessPhoto: boolean
  requiresTraderReview: boolean
  status: 'submitted' | 'confirmed' | 'processing' | 'completed' | 'cancelled'
  deliveryMethod: 'company_pickup' | 'trader_company'
  deliveryStatus: 'pending' | 'preparing' | 'in_transit' | 'arrived_in_iraq' | 'ready_for_pickup' | 'delivered'
  deliveryAddress: string
  carrier: string
  trackingNumber: string
  deliveryNotes: string
  shippingCost: number
  productShippingAmount: number
  customsAmount: number
  subtotal: number
  totalAmount: number
  deferredPercent: number
  upfrontPercent: number
  upfrontAmount: number
  balanceAmount: number
  amountReceived: number
  remainingAmount: number
  upfrontPaymentRequired: boolean
  upfrontPaid: boolean
  balancePaid: boolean
  shippedAt: string | null
  readyForPickupAt: string | null
  arrivedInIraqAt: string | null
  deliveredAt: string | null
  createdAt: string
  payments: OrderPaymentRecord[]
  items: {
    productName: string
    color: string
    size: string
    customsDetails: string
    customsFeePerUnit: number
    shippingFeePerUnit: number
    customsTotal: number
    unitPrice: number
    quantity: number
    lineTotal: number
  }[]
}

export type OrderPaymentRecord = {
  id: string
  stage: 'upfront' | 'balance'
  amount: number
  method: 'cash' | 'bank_transfer' | 'card' | 'other'
  reference: string
  receivedAt: string
}

export type StaffNotification = {
  id: string
  kind: 'order' | 'manufacturing'
  orderId: string | null
  orderNumber: string | null
  manufacturingRequestId: string | null
  titleAr: string
  titleEn: string
  messageAr: string
  messageEn: string
  createdAt: string
  readAt: string | null
}

export type ManufacturingRequestStatus =
  | 'submitted'
  | 'reviewing'
  | 'quoted'
  | 'accepted'
  | 'in_production'
  | 'ready'
  | 'completed'
  | 'declined'
  | 'cancelled'

export type ManufacturingRequestRecord = {
  id: string
  requestNumber: string
  traderId: string
  traderName: string
  companyName: string
  factoryName: string | null
  productName: string
  productType: string
  brandMode: 'business_name' | 'private_brand'
  brandName: string
  quantity: number
  specifications: string
  traderNotes: string
  status: ManufacturingRequestStatus
  quoteTotal: number | null
  quoteLeadTimeDays: number | null
  quoteNotes: string
  staffNotes: string
  quotedAt: string | null
  acceptedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

export type FactoryRecord = {
  id: string
  name: string
  location: string
  description: string
  specialties: string
  active: boolean
  productCount: number
  createdAt: string
  updatedAt: string
}

export type RoleRecord = {
  id: string
  name: string
  description: string
  isSystem: boolean
  permissions: string[]
  staffCount: number
  createdAt: string
}

export const permissionCatalog: PermissionDefinition[] = [
  { key: 'dashboard.view', group: 'dashboard', labelAr: 'عرض لوحة التحكم', labelEn: 'View dashboard' },
  { key: 'orders.view', group: 'orders', labelAr: 'عرض الطلبات', labelEn: 'View orders' },
  { key: 'orders.manage', group: 'orders', labelAr: 'إدارة الطلبات', labelEn: 'Manage orders' },
  { key: 'traders.view', group: 'traders', labelAr: 'عرض التجار', labelEn: 'View traders' },
  { key: 'traders.review', group: 'traders', labelAr: 'مراجعة واعتماد التجار', labelEn: 'Review traders' },
  { key: 'products.view', group: 'products', labelAr: 'عرض المنتجات', labelEn: 'View products' },
  { key: 'products.manage', group: 'products', labelAr: 'إضافة وتعديل المنتجات', labelEn: 'Manage products' },
  { key: 'inventory.view', group: 'inventory', labelAr: 'عرض المخزون', labelEn: 'View inventory' },
  { key: 'inventory.manage', group: 'inventory', labelAr: 'تعديل كميات المخزون', labelEn: 'Manage inventory' },
  { key: 'manufacturing.view', group: 'manufacturing', labelAr: 'عرض التصنيع الخاص', labelEn: 'View private label' },
  { key: 'manufacturing.manage', group: 'manufacturing', labelAr: 'إدارة طلبات التصنيع', labelEn: 'Manage private label' },
  { key: 'delivery.view', group: 'delivery', labelAr: 'عرض التسليم والشحن', labelEn: 'View delivery' },
  { key: 'delivery.manage', group: 'delivery', labelAr: 'إدارة التسليم والشحن', labelEn: 'Manage delivery' },
  { key: 'finance.view', group: 'finance', labelAr: 'عرض المالية والفواتير', labelEn: 'View finance' },
  { key: 'finance.manage', group: 'finance', labelAr: 'تأكيد الدفعات وإدارة الفواتير', labelEn: 'Manage payments and invoices' },
  { key: 'finance.terms.manage', group: 'finance', labelAr: 'تحديد نسب الأجل والاستثناءات', labelEn: 'Manage credit terms and exceptions' },
  { key: 'staff.view', group: 'staff', labelAr: 'عرض الموظفين', labelEn: 'View staff' },
  { key: 'staff.manage', group: 'staff', labelAr: 'إنشاء وإدارة حسابات الموظفين', labelEn: 'Manage staff accounts' },
  { key: 'roles.view', group: 'roles', labelAr: 'عرض الأدوار والصلاحيات', labelEn: 'View roles' },
  { key: 'roles.manage', group: 'roles', labelAr: 'إدارة الأدوار والصلاحيات', labelEn: 'Manage roles and permissions' },
  { key: 'reports.view', group: 'reports', labelAr: 'عرض التقارير', labelEn: 'View reports' },
  { key: 'support.view', group: 'support', labelAr: 'عرض طلبات الدعم الفني', labelEn: 'View support tickets' },
  { key: 'support.manage', group: 'support', labelAr: 'إدارة طلبات الدعم الفني', labelEn: 'Manage support tickets' },
  { key: 'catalog.view', group: 'catalog', labelAr: 'عرض كتالوج المنتجات فقط', labelEn: 'View product catalog only' },
]

const roleSeeds: {
  id: string
  name: string
  description: string
  permissions: string[]
}[] = [
  {
    id: 'general-manager',
    name: 'المدير العام',
    description: 'وصول كامل لجميع أقسام المنصة وإعداداتها.',
    permissions: permissionCatalog.map(({ key }) => key),
  },
  {
    id: 'accountant',
    name: 'محاسب',
    description: 'الدفعات والفواتير والمخزون وفق الصلاحيات المحددة.',
    permissions: ['dashboard.view', 'orders.view', 'finance.view', 'finance.manage', 'inventory.view', 'inventory.manage'],
  },
  {
    id: 'delivery-coordinator',
    name: 'مسؤول التسليم',
    description: 'متابعة الشحن والاستلام وتسجيل تسليم الطلبات.',
    permissions: ['dashboard.view', 'orders.view', 'delivery.view', 'delivery.manage'],
  },
  {
    id: 'technical-support',
    name: 'الدعم الفني',
    description: 'مساعدة المستخدمين ومتابعة المشكلات الفنية.',
    permissions: ['dashboard.view', 'staff.view', 'traders.view', 'orders.view', 'support.view', 'support.manage'],
  },
  {
    id: 'promoter',
    name: 'مروج',
    description: 'عرض كتالوج المنتجات دون الوصول للبيانات المالية أو العملاء.',
    permissions: ['catalog.view'],
  },
  {
    id: 'catalog-editor',
    name: 'موظف إدخال المنتجات',
    description: 'إضافة بيانات المنتجات وصورها وخياراتها.',
    permissions: ['dashboard.view', 'products.view', 'products.manage'],
  },
]

export function createDatabase(databasePath = resolve(process.cwd(), 'data', 'dijla.sqlite')): DatabaseInstance {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(databasePath), { recursive: true })
  }

  const db = new Database(databasePath)
  db.pragma('foreign_keys = ON')
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.exec(`
    CREATE TABLE IF NOT EXISTS permissions (
      key TEXT PRIMARY KEY,
      group_name TEXT NOT NULL,
      label_ar TEXT NOT NULL,
      label_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      permission_key TEXT NOT NULL REFERENCES permissions(key) ON DELETE CASCADE,
      PRIMARY KEY (role_id, permission_key)
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      username TEXT,
      job_title TEXT NOT NULL,
      role_id TEXT NOT NULL REFERENCES roles(id),
      password_hash TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trader_accounts (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      company_name TEXT NOT NULL,
      business_location TEXT NOT NULL DEFAULT '',
      deferred_percent INTEGER NOT NULL DEFAULT 30 CHECK (deferred_percent BETWEEN 0 AND 100),
      business_photo BLOB,
      business_photo_mime TEXT,
      password_hash TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved')),
      reviewed_at TEXT,
      reviewed_by TEXT REFERENCES staff_users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trader_sessions (
      token_hash TEXT PRIMARY KEY,
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS factories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      specialties TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      factory_id TEXT REFERENCES factories(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      customs_details TEXT NOT NULL DEFAULT '',
      customs_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (customs_fee_per_unit >= 0),
      shipping_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_per_unit >= 0),
      wholesale_price INTEGER NOT NULL CHECK (wholesale_price > 0),
      minimum_order_quantity INTEGER NOT NULL CHECK (minimum_order_quantity > 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color TEXT NOT NULL,
      size TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      created_at TEXT NOT NULL,
      UNIQUE (product_id, color COLLATE NOCASE, size COLLATE NOCASE)
    );

    CREATE TABLE IF NOT EXISTS product_media (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('image', 'video')),
      content_type TEXT NOT NULL CHECK (content_type IN (
        'image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'
      )),
      data BLOB NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventory_adjustments (
      id TEXT PRIMARY KEY,
      variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
      actor_id TEXT NOT NULL REFERENCES staff_users(id),
      delta INTEGER NOT NULL CHECK (delta != 0),
      stock_before INTEGER NOT NULL CHECK (stock_before >= 0),
      stock_after INTEGER NOT NULL CHECK (stock_after >= 0),
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trader_cart_items (
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (trader_id, variant_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id),
      trader_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      email TEXT NOT NULL,
      business_location TEXT NOT NULL DEFAULT '',
      requires_trader_review INTEGER NOT NULL CHECK (requires_trader_review IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'confirmed', 'processing', 'completed', 'cancelled')),
      delivery_method TEXT NOT NULL CHECK (delivery_method IN ('company_pickup', 'trader_company')),
      delivery_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (delivery_status IN ('pending', 'preparing', 'in_transit', 'arrived_in_iraq', 'ready_for_pickup', 'delivered')),
      delivery_address TEXT NOT NULL DEFAULT '',
      carrier TEXT NOT NULL DEFAULT '',
      tracking_number TEXT NOT NULL DEFAULT '',
      delivery_notes TEXT NOT NULL DEFAULT '',
      shipping_cost INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
      product_shipping_amount INTEGER NOT NULL DEFAULT 0 CHECK (product_shipping_amount >= 0),
      subtotal INTEGER NOT NULL CHECK (subtotal > 0),
      deferred_percent INTEGER NOT NULL DEFAULT 30 CHECK (deferred_percent BETWEEN 0 AND 100),
      shipped_at TEXT,
      ready_for_pickup_at TEXT,
      arrived_in_iraq_at TEXT,
      delivered_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
      product_name TEXT NOT NULL,
      color TEXT NOT NULL,
      size TEXT NOT NULL,
      customs_details TEXT NOT NULL DEFAULT '',
      customs_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (customs_fee_per_unit >= 0),
      shipping_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_per_unit >= 0),
      unit_price INTEGER NOT NULL CHECK (unit_price > 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total INTEGER NOT NULL CHECK (line_total > 0)
    );

    CREATE TABLE IF NOT EXISTS order_inventory_movements (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
      variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
      quantity_before INTEGER NOT NULL CHECK (quantity_before >= 0),
      quantity_after INTEGER NOT NULL CHECK (quantity_after >= 0),
      created_at TEXT NOT NULL,
      UNIQUE (order_id, variant_id)
    );

    CREATE TABLE IF NOT EXISTS order_payments (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      stage TEXT NOT NULL CHECK (stage IN ('upfront', 'balance')),
      amount INTEGER NOT NULL CHECK (amount > 0),
      method TEXT NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'card', 'other')),
      reference TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL REFERENCES staff_users(id),
      received_at TEXT NOT NULL,
      UNIQUE (order_id, stage)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      staff_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_notifications (
      id TEXT PRIMARY KEY,
      staff_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES staff_users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS manufacturing_requests (
      id TEXT PRIMARY KEY,
      request_number TEXT NOT NULL UNIQUE,
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id) ON DELETE CASCADE,
      factory_id TEXT REFERENCES factories(id) ON DELETE SET NULL,
      trader_name TEXT NOT NULL,
      company_name TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_type TEXT NOT NULL,
      brand_mode TEXT NOT NULL CHECK (brand_mode IN ('business_name', 'private_brand')),
      brand_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      specifications TEXT NOT NULL,
      trader_notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'reviewing', 'quoted', 'accepted', 'in_production', 'ready', 'completed', 'declined', 'cancelled')),
      quote_total INTEGER CHECK (quote_total IS NULL OR quote_total > 0),
      quote_lead_time_days INTEGER CHECK (quote_lead_time_days IS NULL OR quote_lead_time_days BETWEEN 1 AND 365),
      quote_notes TEXT NOT NULL DEFAULT '',
      staff_notes TEXT NOT NULL DEFAULT '',
      quoted_at TEXT,
      accepted_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS manufacturing_staff_notifications (
      id TEXT PRIMARY KEY,
      staff_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
      manufacturing_request_id TEXT NOT NULL REFERENCES manufacturing_requests(id) ON DELETE CASCADE,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      ticket_number TEXT NOT NULL UNIQUE,
      trader_id TEXT NOT NULL REFERENCES trader_accounts(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS support_ticket_messages (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
      author_type TEXT NOT NULL CHECK (author_type IN ('trader', 'staff')),
      author_id TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_staff_users_role_id ON staff_users(role_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_staff_id ON sessions(staff_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_trader_sessions_trader_id ON trader_sessions(trader_id);
    CREATE INDEX IF NOT EXISTS idx_trader_sessions_expires_at ON trader_sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_product_media_product_created_at ON product_media(product_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_created_at ON inventory_adjustments(created_at);
    CREATE INDEX IF NOT EXISTS idx_inventory_adjustments_actor_id ON inventory_adjustments(actor_id);
    CREATE INDEX IF NOT EXISTS idx_trader_cart_items_trader_id ON trader_cart_items(trader_id);
    CREATE INDEX IF NOT EXISTS idx_orders_trader_created_at ON orders(trader_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_payments_order_id ON order_payments(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_inventory_movements_order_id ON order_inventory_movements(order_id);
    CREATE INDEX IF NOT EXISTS idx_staff_notifications_staff_created_at ON staff_notifications(staff_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);
    CREATE INDEX IF NOT EXISTS idx_manufacturing_trader_created_at ON manufacturing_requests(trader_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_manufacturing_status_created_at ON manufacturing_requests(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_manufacturing_staff_notifications_staff_created_at
      ON manufacturing_staff_notifications(staff_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_support_trader_created_at ON support_tickets(trader_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_support_status_updated_at ON support_tickets(status, updated_at);
    CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_created_at ON support_ticket_messages(ticket_id, created_at);
  `)

  const staffColumns = db.prepare('PRAGMA table_info(staff_users)').all() as { name: string }[]
  if (!staffColumns.some(({ name }) => name === 'username')) {
    db.exec('ALTER TABLE staff_users ADD COLUMN username TEXT')
  }
  const traderColumns = db.prepare('PRAGMA table_info(trader_accounts)').all() as { name: string }[]
  if (!traderColumns.some(({ name }) => name === 'business_location')) {
    db.exec("ALTER TABLE trader_accounts ADD COLUMN business_location TEXT NOT NULL DEFAULT ''")
  }
  if (!traderColumns.some(({ name }) => name === 'business_photo')) {
    db.exec('ALTER TABLE trader_accounts ADD COLUMN business_photo BLOB')
  }
  if (!traderColumns.some(({ name }) => name === 'business_photo_mime')) {
    db.exec('ALTER TABLE trader_accounts ADD COLUMN business_photo_mime TEXT')
  }
  if (!traderColumns.some(({ name }) => name === 'deferred_percent')) {
    db.exec('ALTER TABLE trader_accounts ADD COLUMN deferred_percent INTEGER NOT NULL DEFAULT 30 CHECK (deferred_percent BETWEEN 0 AND 100)')
  }
  if (!traderColumns.some(({ name }) => name === 'reviewed_at')) {
    db.exec('ALTER TABLE trader_accounts ADD COLUMN reviewed_at TEXT')
  }
  if (!traderColumns.some(({ name }) => name === 'reviewed_by')) {
    db.exec('ALTER TABLE trader_accounts ADD COLUMN reviewed_by TEXT REFERENCES staff_users(id) ON DELETE SET NULL')
  }
  const productColumns = db.prepare('PRAGMA table_info(products)').all() as { name: string }[]
  if (!productColumns.some(({ name }) => name === 'factory_id')) {
    db.exec('ALTER TABLE products ADD COLUMN factory_id TEXT REFERENCES factories(id) ON DELETE SET NULL')
  }
  if (!productColumns.some(({ name }) => name === 'customs_details')) {
    db.exec("ALTER TABLE products ADD COLUMN customs_details TEXT NOT NULL DEFAULT ''")
  }
  if (!productColumns.some(({ name }) => name === 'customs_fee_per_unit')) {
    db.exec('ALTER TABLE products ADD COLUMN customs_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (customs_fee_per_unit >= 0)')
  }
  if (!productColumns.some(({ name }) => name === 'shipping_fee_per_unit')) {
    db.exec('ALTER TABLE products ADD COLUMN shipping_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_per_unit >= 0)')
  }
  const orderColumns = db.prepare('PRAGMA table_info(orders)').all() as { name: string }[]
  if (!orderColumns.some(({ name }) => name === 'product_shipping_amount')) {
    db.exec('ALTER TABLE orders ADD COLUMN product_shipping_amount INTEGER NOT NULL DEFAULT 0 CHECK (product_shipping_amount >= 0)')
  }
  const orderItemColumns = db.prepare('PRAGMA table_info(order_items)').all() as { name: string }[]
  if (!orderItemColumns.some(({ name }) => name === 'shipping_fee_per_unit')) {
    db.exec('ALTER TABLE order_items ADD COLUMN shipping_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee_per_unit >= 0)')
  }
  const manufacturingColumns = db.prepare('PRAGMA table_info(manufacturing_requests)').all() as { name: string }[]
  if (!manufacturingColumns.some(({ name }) => name === 'factory_id')) {
    db.exec('ALTER TABLE manufacturing_requests ADD COLUMN factory_id TEXT REFERENCES factories(id) ON DELETE SET NULL')
  }
  if (!orderColumns.some(({ name }) => name === 'business_location')) {
    db.exec("ALTER TABLE orders ADD COLUMN business_location TEXT NOT NULL DEFAULT ''")
  }
  if (!orderColumns.some(({ name }) => name === 'deferred_percent')) {
    db.exec('ALTER TABLE orders ADD COLUMN deferred_percent INTEGER NOT NULL DEFAULT 30 CHECK (deferred_percent BETWEEN 0 AND 100)')
  }
  if (!orderColumns.some(({ name }) => name === 'arrived_in_iraq_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN arrived_in_iraq_at TEXT')
  }
  if (!orderColumns.some(({ name }) => name === 'delivery_status')) {
    db.exec("ALTER TABLE orders ADD COLUMN delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'preparing', 'in_transit', 'arrived_in_iraq', 'ready_for_pickup', 'delivered'))")
  }
  if (!orderColumns.some(({ name }) => name === 'delivery_address')) {
    db.exec("ALTER TABLE orders ADD COLUMN delivery_address TEXT NOT NULL DEFAULT ''")
  }
  if (!orderColumns.some(({ name }) => name === 'carrier')) {
    db.exec("ALTER TABLE orders ADD COLUMN carrier TEXT NOT NULL DEFAULT ''")
  }
  if (!orderColumns.some(({ name }) => name === 'tracking_number')) {
    db.exec("ALTER TABLE orders ADD COLUMN tracking_number TEXT NOT NULL DEFAULT ''")
  }
  if (!orderColumns.some(({ name }) => name === 'delivery_notes')) {
    db.exec("ALTER TABLE orders ADD COLUMN delivery_notes TEXT NOT NULL DEFAULT ''")
  }
  if (!orderColumns.some(({ name }) => name === 'shipping_cost')) {
    db.exec('ALTER TABLE orders ADD COLUMN shipping_cost INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0)')
  }
  if (!orderColumns.some(({ name }) => name === 'shipped_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN shipped_at TEXT')
  }
  if (!orderColumns.some(({ name }) => name === 'ready_for_pickup_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN ready_for_pickup_at TEXT')
  }
  if (!orderColumns.some(({ name }) => name === 'delivered_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN delivered_at TEXT')
  }
  if (!orderItemColumns.some(({ name }) => name === 'customs_details')) {
    db.exec("ALTER TABLE order_items ADD COLUMN customs_details TEXT NOT NULL DEFAULT ''")
  }
  if (!orderItemColumns.some(({ name }) => name === 'customs_fee_per_unit')) {
    db.exec('ALTER TABLE order_items ADD COLUMN customs_fee_per_unit INTEGER NOT NULL DEFAULT 0 CHECK (customs_fee_per_unit >= 0)')
  }
  db.prepare("UPDATE staff_users SET username = 'ali' WHERE role_id = 'general-manager' AND username IS NULL").run()
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_users_username ON staff_users(username)')

  const seed = db.transaction(() => {
    const now = new Date().toISOString()
    const addPermission = db.prepare(`
      INSERT OR IGNORE INTO permissions (key, group_name, label_ar, label_en)
      VALUES (@key, @group, @labelAr, @labelEn)
    `)
    for (const permission of permissionCatalog) addPermission.run(permission)

    const addRole = db.prepare(`
      INSERT OR IGNORE INTO roles (id, name, description, is_system, created_at)
      VALUES (@id, @name, @description, 1, @createdAt)
    `)
    const addRolePermission = db.prepare(`
      INSERT OR IGNORE INTO role_permissions (role_id, permission_key)
      VALUES (?, ?)
    `)
    for (const role of roleSeeds) {
      addRole.run({ ...role, createdAt: now })
      for (const permission of role.permissions) addRolePermission.run(role.id, permission)
    }
  })
  seed()

  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString())
  db.prepare('DELETE FROM trader_sessions WHERE expires_at <= ?').run(new Date().toISOString())
  return db
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function createSession(db: DatabaseInstance, staffId: string, ttlHours: number): { token: string; expiresAt: string } {
  const token = randomUUID() + randomUUID()
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString()
  db.prepare('INSERT INTO sessions (token_hash, staff_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(hashSessionToken(token), staffId, expiresAt, new Date().toISOString())
  return { token, expiresAt }
}

export function getSessionUser(db: DatabaseInstance, token: string): SessionUser | undefined {
  const row = db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, u.username, u.job_title AS jobTitle,
      u.status, u.role_id AS roleId, r.name AS roleName
    FROM sessions s
    JOIN staff_users u ON u.id = s.staff_id
    JOIN roles r ON r.id = u.role_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'
  `).get(hashSessionToken(token), new Date().toISOString()) as Omit<SessionUser, 'permissions'> | undefined
  if (!row) return undefined

  const permissions = db.prepare(`
    SELECT permission_key AS permissionKey
    FROM role_permissions WHERE role_id = ?
  `).all(row.roleId) as { permissionKey: string }[]
  return { ...row, permissions: permissions.map(({ permissionKey }) => permissionKey) }
}

export function hasPermission(user: SessionUser, permission: string): boolean {
  return user.permissions.includes(permission)
}

export function updateAccountProfile(
  db: DatabaseInstance,
  actorId: string,
  input: { fullName: string; email: string; username: string },
): void {
  const transaction = db.transaction(() => {
    const result = db.prepare(`
      UPDATE staff_users SET full_name = ?, email = ?, username = ? WHERE id = ?
    `).run(input.fullName, input.email, input.username, actorId)
    if (result.changes === 0) throw new Error('STAFF_NOT_FOUND')
    writeAudit(db, actorId, 'account.profile.updated', 'staff', actorId, {
      email: input.email,
      username: input.username,
    })
  })
  transaction()
}

export function updateAccountPassword(
  db: DatabaseInstance,
  actorId: string,
  passwordHash: string,
  retainedSessionHash: string,
): void {
  const transaction = db.transaction(() => {
    db.prepare('UPDATE staff_users SET password_hash = ? WHERE id = ?').run(passwordHash, actorId)
    db.prepare('DELETE FROM sessions WHERE staff_id = ? AND token_hash != ?').run(actorId, retainedSessionHash)
    writeAudit(db, actorId, 'account.password.updated', 'staff', actorId)
  })
  transaction()
}

export function writeAudit(
  db: DatabaseInstance,
  actorId: string | null,
  action: string,
  resourceType: string,
  resourceId: string | null,
  details: Record<string, unknown> = {},
): void {
  db.prepare(`
    INSERT INTO audit_log (id, actor_id, action, resource_type, resource_id, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), actorId, action, resourceType, resourceId, JSON.stringify(details), new Date().toISOString())
}

function getManufacturingRequest(db: DatabaseInstance, requestId: string): ManufacturingRequestRecord | undefined {
  return db.prepare(`
    SELECT r.id, r.request_number AS requestNumber, r.trader_id AS traderId,
      r.trader_name AS traderName, r.company_name AS companyName, f.name AS factoryName,
      r.product_name AS productName, r.product_type AS productType,
      r.brand_mode AS brandMode, r.brand_name AS brandName, r.quantity,
      r.specifications, r.trader_notes AS traderNotes, r.status,
      r.quote_total AS quoteTotal, r.quote_lead_time_days AS quoteLeadTimeDays,
      r.quote_notes AS quoteNotes, r.staff_notes AS staffNotes,
      r.quoted_at AS quotedAt, r.accepted_at AS acceptedAt, r.completed_at AS completedAt,
      r.created_at AS createdAt, r.updated_at AS updatedAt
    FROM manufacturing_requests r
    LEFT JOIN factories f ON f.id = r.factory_id
    WHERE r.id = ?
  `).get(requestId) as ManufacturingRequestRecord | undefined
}

function listManufacturingRequests(
  db: DatabaseInstance,
  whereClause: string,
  value?: string,
): ManufacturingRequestRecord[] {
  return db.prepare(`
    SELECT r.id, r.request_number AS requestNumber, r.trader_id AS traderId,
      r.trader_name AS traderName, r.company_name AS companyName, f.name AS factoryName,
      r.product_name AS productName, r.product_type AS productType,
      r.brand_mode AS brandMode, r.brand_name AS brandName, r.quantity,
      r.specifications, r.trader_notes AS traderNotes, r.status,
      r.quote_total AS quoteTotal, r.quote_lead_time_days AS quoteLeadTimeDays,
      r.quote_notes AS quoteNotes, r.staff_notes AS staffNotes,
      r.quoted_at AS quotedAt, r.accepted_at AS acceptedAt, r.completed_at AS completedAt,
      r.created_at AS createdAt, r.updated_at AS updatedAt
    FROM manufacturing_requests r
    LEFT JOIN factories f ON f.id = r.factory_id
    ${whereClause}
    ORDER BY r.created_at DESC
    LIMIT 200
  `).all(...(value === undefined ? [] : [value])) as ManufacturingRequestRecord[]
}

export function createFactoryQuoteRequest(
  db: DatabaseInstance,
  trader: TraderAccount,
  factoryId: string,
  productId: string,
  quantity: number,
): ManufacturingRequestRecord {
  const offering = db.prepare(`
    SELECT f.id AS factoryId, f.name AS factoryName, f.active,
      p.name AS productName, p.category, p.description, p.minimum_order_quantity AS minimumOrderQuantity
    FROM factories f
    JOIN products p ON p.factory_id = f.id
    WHERE f.id = ? AND p.id = ?
  `).get(factoryId, productId) as {
    factoryId: string
    factoryName: string
    active: number
    productName: string
    category: string
    description: string
    minimumOrderQuantity: number
  } | undefined
  if (!offering || !offering.active) throw new Error('FACTORY_OFFERING_NOT_FOUND')
  if (quantity < offering.minimumOrderQuantity) throw new Error('MINIMUM_ORDER_NOT_MET')
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const requestNumber = `MFG-${createdAt.slice(2, 10).replaceAll('-', '')}-${id.slice(0, 6).toUpperCase()}`
  const transaction = db.transaction(() => {
    db.prepare(`
      INSERT INTO manufacturing_requests
        (id, request_number, trader_id, factory_id, trader_name, company_name,
          product_name, product_type, brand_mode, brand_name, quantity,
          specifications, trader_notes, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'business_name', ?, ?, ?, '', 'submitted', ?, ?)
    `).run(
      id,
      requestNumber,
      trader.id,
      factoryId,
      trader.fullName,
      trader.companyName,
      offering.productName,
      offering.category,
      trader.companyName,
      quantity,
      `${offering.description}\nالمصنع: ${offering.factoryName}`.trim(),
      createdAt,
      createdAt,
    )
    writeAudit(db, null, 'manufacturing.factory_quote_requested', 'manufacturing_request', id, {
      requestNumber,
      traderId: trader.id,
      factoryId,
      productId,
      quantity,
    })
    notifyManufacturingTeam(db, {
      id,
      requestNumber,
      companyName: trader.companyName,
      productName: offering.productName,
      quantity,
    }, createdAt)
  })
  transaction.immediate()
  const request = getManufacturingRequest(db, id)
  if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
  return request
}

export function listAllManufacturingRequests(db: DatabaseInstance): ManufacturingRequestRecord[] {
  return listManufacturingRequests(db, '')
}

export function listTraderManufacturingRequests(
  db: DatabaseInstance,
  traderId: string,
): ManufacturingRequestRecord[] {
  return listManufacturingRequests(db, 'WHERE trader_id = ?', traderId)
}

export function createManufacturingRequest(
  db: DatabaseInstance,
  trader: TraderAccount,
  input: {
    productName: string
    productType: string
    brandMode: ManufacturingRequestRecord['brandMode']
    brandName: string
    quantity: number
    specifications: string
    traderNotes: string
  },
): ManufacturingRequestRecord {
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const requestNumber = `MFG-${createdAt.slice(2, 10).replaceAll('-', '')}-${id.slice(0, 6).toUpperCase()}`
  const brandName = input.brandMode === 'business_name' ? trader.companyName : input.brandName
  const transaction = db.transaction(() => {
    db.prepare(`
      INSERT INTO manufacturing_requests
        (id, request_number, trader_id, trader_name, company_name,
          product_name, product_type, brand_mode, brand_name, quantity,
          specifications, trader_notes, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
    `).run(
      id,
      requestNumber,
      trader.id,
      trader.fullName,
      trader.companyName,
      input.productName,
      input.productType,
      input.brandMode,
      brandName,
      input.quantity,
      input.specifications,
      input.traderNotes,
      createdAt,
      createdAt,
    )
    writeAudit(db, null, 'manufacturing.request.created', 'manufacturing_request', id, {
      requestNumber,
      traderId: trader.id,
      quantity: input.quantity,
      brandMode: input.brandMode,
    })
    notifyManufacturingTeam(db, {
      id,
      requestNumber,
      companyName: trader.companyName,
      productName: input.productName,
      quantity: input.quantity,
    }, createdAt)
  })
  transaction.immediate()
  const request = getManufacturingRequest(db, id)
  if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
  return request
}

export function updateManufacturingRequest(
  db: DatabaseInstance,
  requestId: string,
  actorId: string,
  input: {
    status: ManufacturingRequestStatus
    quoteTotal?: number
    quoteLeadTimeDays?: number
    quoteNotes?: string
    staffNotes?: string
  },
): ManufacturingRequestRecord {
  const transaction = db.transaction(() => {
    const request = getManufacturingRequest(db, requestId)
    if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
    const allowedTransitions: Partial<Record<ManufacturingRequestStatus, ManufacturingRequestStatus[]>> = {
      submitted: ['reviewing', 'declined'],
      reviewing: ['quoted', 'declined'],
      accepted: ['in_production'],
      in_production: ['ready'],
      ready: ['completed'],
    }
    if (!allowedTransitions[request.status]?.includes(input.status)) {
      throw new Error('INVALID_MANUFACTURING_TRANSITION')
    }
    if (input.status === 'quoted'
      && (!Number.isSafeInteger(input.quoteTotal) || (input.quoteTotal ?? 0) <= 0
        || !Number.isInteger(input.quoteLeadTimeDays) || (input.quoteLeadTimeDays ?? 0) < 1
        || (input.quoteLeadTimeDays ?? 0) > 365)) {
      throw new Error('MANUFACTURING_QUOTE_REQUIRED')
    }
    const updatedAt = new Date().toISOString()
    db.prepare(`
      UPDATE manufacturing_requests SET status = ?,
        quote_total = COALESCE(?, quote_total),
        quote_lead_time_days = COALESCE(?, quote_lead_time_days),
        quote_notes = COALESCE(?, quote_notes),
        staff_notes = COALESCE(?, staff_notes),
        quoted_at = CASE WHEN ? = 'quoted' THEN ? ELSE quoted_at END,
        completed_at = CASE WHEN ? = 'completed' THEN ? ELSE completed_at END,
        updated_at = ?
      WHERE id = ?
    `).run(
      input.status,
      input.quoteTotal ?? null,
      input.quoteLeadTimeDays ?? null,
      input.quoteNotes ?? null,
      input.staffNotes ?? null,
      input.status,
      updatedAt,
      input.status,
      updatedAt,
      updatedAt,
      requestId,
    )
    writeAudit(db, actorId, 'manufacturing.request.updated', 'manufacturing_request', requestId, {
      requestNumber: request.requestNumber,
      fromStatus: request.status,
      toStatus: input.status,
      quoteTotal: input.status === 'quoted' ? input.quoteTotal : undefined,
    })
  })
  transaction.immediate()
  const request = getManufacturingRequest(db, requestId)
  if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
  return request
}

export function decideManufacturingQuote(
  db: DatabaseInstance,
  requestId: string,
  traderId: string,
  decision: 'accept' | 'decline' | 'cancel',
): ManufacturingRequestRecord {
  const transaction = db.transaction(() => {
    const request = db.prepare(`
      SELECT id, request_number AS requestNumber, status
      FROM manufacturing_requests WHERE id = ? AND trader_id = ?
    `).get(requestId, traderId) as {
      id: string
      requestNumber: string
      status: ManufacturingRequestStatus
    } | undefined
    if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
    const nextStatus: ManufacturingRequestStatus = decision === 'accept'
      ? 'accepted'
      : decision === 'decline'
        ? 'declined'
        : 'cancelled'
    const canAcceptOrDecline = request.status === 'quoted' && decision !== 'cancel'
    const canCancel = (request.status === 'submitted' || request.status === 'reviewing')
      && decision === 'cancel'
    if (!canAcceptOrDecline && !canCancel) {
      throw new Error('MANUFACTURING_DECISION_NOT_ALLOWED')
    }
    const updatedAt = new Date().toISOString()
    db.prepare(`
      UPDATE manufacturing_requests SET status = ?,
        accepted_at = CASE WHEN ? = 'accepted' THEN ? ELSE accepted_at END,
        updated_at = ? WHERE id = ?
    `).run(nextStatus, nextStatus, updatedAt, updatedAt, requestId)
    writeAudit(db, null, 'manufacturing.request.decided', 'manufacturing_request', requestId, {
      requestNumber: request.requestNumber,
      fromStatus: request.status,
      toStatus: nextStatus,
      traderId,
    })
  })
  transaction.immediate()
  const request = getManufacturingRequest(db, requestId)
  if (!request) throw new Error('MANUFACTURING_REQUEST_NOT_FOUND')
  return request
}

export function createAdministrator(
  db: DatabaseInstance,
  input: { fullName: string; email: string; username: string; jobTitle: string; passwordHash: string },
): string {
  const id = randomUUID()
  const transaction = db.transaction(() => {
    const existing = db.prepare('SELECT COUNT(*) AS count FROM staff_users').get() as { count: number }
    if (existing.count > 0) throw new Error('SETUP_ALREADY_COMPLETED')
    db.prepare(`
      INSERT INTO staff_users (id, full_name, email, username, job_title, role_id, password_hash, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'general-manager', ?, 'active', ?)
    `).run(id, input.fullName, input.email, input.username, input.jobTitle, input.passwordHash, new Date().toISOString())
    writeAudit(db, id, 'administrator.created', 'staff', id)
  })
  transaction()
  return id
}

export function verifyPassword(db: DatabaseInstance, identifier: string): { id: string; passwordHash: string; status: string } | undefined {
  return db.prepare(`
    SELECT id, password_hash AS passwordHash, status
    FROM staff_users
    WHERE email = ? COLLATE NOCASE OR username = ? COLLATE NOCASE
  `).get(identifier, identifier) as { id: string; passwordHash: string; status: string } | undefined
}

export function createTrader(
  db: DatabaseInstance,
  input: {
    fullName: string
    email: string
    phone: string
    companyName: string
    businessLocation: string
    businessPhoto: Buffer
    businessPhotoMime: TraderBusinessPhoto['contentType']
    passwordHash: string
  },
): string {
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const transaction = db.transaction(() => {
    db.prepare(`
      INSERT INTO trader_accounts
        (id, full_name, email, phone, company_name, business_location,
          business_photo, business_photo_mime, password_hash, review_status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(
      id,
      input.fullName,
      input.email,
      input.phone,
      input.companyName,
      input.businessLocation,
      input.businessPhoto,
      input.businessPhotoMime,
      input.passwordHash,
      createdAt,
    )
    writeAudit(db, null, 'trader.registered', 'trader', id)
  })
  transaction()
  return id
}

export function verifyTraderPassword(
  db: DatabaseInstance,
  email: string,
): { id: string; passwordHash: string } | undefined {
  return db.prepare(`
    SELECT id, password_hash AS passwordHash FROM trader_accounts WHERE email = ? COLLATE NOCASE
  `).get(email) as { id: string; passwordHash: string } | undefined
}

export function createTraderSession(
  db: DatabaseInstance,
  traderId: string,
  ttlHours: number,
): { token: string; expiresAt: string } {
  const token = randomUUID() + randomUUID()
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString()
  db.prepare('INSERT INTO trader_sessions (token_hash, trader_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(hashSessionToken(token), traderId, expiresAt, new Date().toISOString())
  return { token, expiresAt }
}

export function getTraderBySession(db: DatabaseInstance, token: string): TraderAccount | undefined {
  const trader = db.prepare(`
    SELECT t.id, t.full_name AS fullName, t.email, t.phone, t.company_name AS companyName,
      t.business_location AS businessLocation,
      CASE WHEN t.business_photo IS NULL THEN 0 ELSE 1 END AS hasBusinessPhoto,
      t.deferred_percent AS deferredPercent,
      t.review_status AS reviewStatus, t.reviewed_at AS reviewedAt,
      t.reviewed_by AS reviewedBy, t.created_at AS createdAt
    FROM trader_sessions s
    JOIN trader_accounts t ON t.id = s.trader_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashSessionToken(token), new Date().toISOString()) as
    (Omit<TraderAccount, 'hasBusinessPhoto'> & { hasBusinessPhoto: number }) | undefined
  return trader ? { ...trader, hasBusinessPhoto: Boolean(trader.hasBusinessPhoto) } : undefined
}

export function listTraders(db: DatabaseInstance): TraderReviewRecord[] {
  const rows = db.prepare(`
    SELECT t.id, t.full_name AS fullName, t.email, t.phone, t.company_name AS companyName,
      t.business_location AS businessLocation,
      CASE WHEN t.business_photo IS NULL THEN 0 ELSE 1 END AS hasBusinessPhoto,
      t.deferred_percent AS deferredPercent,
      t.review_status AS reviewStatus, t.reviewed_at AS reviewedAt,
      t.reviewed_by AS reviewedBy, t.created_at AS createdAt,
      COUNT(o.id) AS orderCount,
      (SELECT first_order.order_number FROM orders first_order
       WHERE first_order.trader_id = t.id ORDER BY first_order.created_at ASC LIMIT 1) AS firstOrderNumber,
      (SELECT MIN(first_order.created_at) FROM orders first_order
       WHERE first_order.trader_id = t.id) AS firstOrderAt
    FROM trader_accounts t
    LEFT JOIN orders o ON o.trader_id = t.id
    GROUP BY t.id
    ORDER BY CASE t.review_status WHEN 'pending' THEN 0 ELSE 1 END, t.created_at DESC
  `).all() as (Omit<TraderReviewRecord, 'hasBusinessPhoto'> & { hasBusinessPhoto: number })[]
  return rows.map((trader) => ({ ...trader, hasBusinessPhoto: Boolean(trader.hasBusinessPhoto) }))
}

export function approveTrader(
  db: DatabaseInstance,
  traderId: string,
  actorId: string,
): TraderAccount {
  const transaction = db.transaction(() => {
    const trader = db.prepare(`
      SELECT review_status AS reviewStatus,
        EXISTS(SELECT 1 FROM orders WHERE trader_id = trader_accounts.id) AS hasOrder
      FROM trader_accounts WHERE id = ?
    `).get(traderId) as { reviewStatus: TraderAccount['reviewStatus']; hasOrder: number } | undefined
    if (!trader) throw new Error('TRADER_NOT_FOUND')
    if (!trader.hasOrder) throw new Error('TRADER_FIRST_ORDER_REQUIRED')
    if (trader.reviewStatus === 'approved') return

    db.prepare(`
      UPDATE trader_accounts SET review_status = 'approved', reviewed_at = ?, reviewed_by = ?
      WHERE id = ? AND review_status = 'pending'
    `).run(new Date().toISOString(), actorId, traderId)
    db.prepare('UPDATE orders SET requires_trader_review = 0 WHERE trader_id = ?').run(traderId)
    writeAudit(db, actorId, 'trader.approved', 'trader', traderId)
  })
  transaction.immediate()
  const approved = db.prepare(`
    SELECT id, full_name AS fullName, email, phone, company_name AS companyName,
      business_location AS businessLocation,
      CASE WHEN business_photo IS NULL THEN 0 ELSE 1 END AS hasBusinessPhoto,
      deferred_percent AS deferredPercent, review_status AS reviewStatus,
      reviewed_at AS reviewedAt, reviewed_by AS reviewedBy, created_at AS createdAt
    FROM trader_accounts WHERE id = ?
  `).get(traderId) as (Omit<TraderAccount, 'hasBusinessPhoto'> & { hasBusinessPhoto: number }) | undefined
  if (!approved) throw new Error('TRADER_NOT_FOUND')
  return { ...approved, hasBusinessPhoto: Boolean(approved.hasBusinessPhoto) }
}

export function updateTraderBusinessProfile(
  db: DatabaseInstance,
  traderId: string,
  businessLocation: string,
  photo?: TraderBusinessPhoto,
): TraderAccount | undefined {
  const transaction = db.transaction(() => {
    const existing = db.prepare(`
      SELECT business_photo IS NOT NULL AS hasBusinessPhoto
      FROM trader_accounts WHERE id = ?
    `).get(traderId) as { hasBusinessPhoto: number } | undefined
    if (!existing) return undefined
    if (!photo && !existing.hasBusinessPhoto) throw new Error('BUSINESS_PHOTO_REQUIRED')

    db.prepare(`
      UPDATE trader_accounts
      SET business_location = ?,
        business_photo = COALESCE(?, business_photo),
        business_photo_mime = COALESCE(?, business_photo_mime)
      WHERE id = ?
    `).run(businessLocation, photo?.data ?? null, photo?.contentType ?? null, traderId)
    writeAudit(db, null, 'trader.business_profile.updated', 'trader', traderId, {
      traderId,
      hasPhotoUpdate: Boolean(photo),
      locationUpdated: true,
    })
    const trader = db.prepare(`
      SELECT id, full_name AS fullName, email, phone, company_name AS companyName,
        business_location AS businessLocation,
        CASE WHEN business_photo IS NULL THEN 0 ELSE 1 END AS hasBusinessPhoto,
        deferred_percent AS deferredPercent,
        review_status AS reviewStatus, reviewed_at AS reviewedAt,
        reviewed_by AS reviewedBy, created_at AS createdAt
      FROM trader_accounts WHERE id = ?
    `).get(traderId) as (Omit<TraderAccount, 'hasBusinessPhoto'> & { hasBusinessPhoto: number }) | undefined
    return trader ? { ...trader, hasBusinessPhoto: Boolean(trader.hasBusinessPhoto) } : undefined
  })
  return transaction()
}

export function getTraderBusinessPhoto(
  db: DatabaseInstance,
  traderId: string,
): TraderBusinessPhoto | undefined {
  const photo = db.prepare(`
    SELECT business_photo AS data, business_photo_mime AS contentType
    FROM trader_accounts WHERE id = ? AND business_photo IS NOT NULL
  `).get(traderId) as { data: Buffer; contentType: TraderBusinessPhoto['contentType'] } | undefined
  return photo
}

export function getBusinessReport(db: DatabaseInstance, rangeDays: 7 | 30 | 90): BusinessReport {
  const start = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString()
  const orderRows = db.prepare(`
    SELECT o.id, o.trader_id AS traderId, o.company_name AS companyName,
      o.created_at AS createdAt, o.status,
      o.subtotal + o.shipping_cost + COALESCE(SUM((i.customs_fee_per_unit + i.shipping_fee_per_unit) * i.quantity), 0) AS total,
      COALESCE((SELECT SUM(p.amount) FROM order_payments p WHERE p.order_id = o.id), 0) AS received
    FROM orders o
    LEFT JOIN order_items i ON i.order_id = o.id
    WHERE o.created_at >= ?
    GROUP BY o.id
  `).all(start) as {
    id: string
    traderId: string
    companyName: string
    createdAt: string
    status: OrderRecord['status']
    total: number
    received: number
  }[]
  const daily = new Map<string, { date: string; orderCount: number; sales: number }>()
  const traders = new Map<string, { companyName: string; orderCount: number; sales: number }>()
  let cancelledOrderCount = 0
  let totalSales = 0
  let receivedAmount = 0
  let outstandingAmount = 0
  const activeTraderIds = new Set<string>()
  for (const order of orderRows) {
    receivedAmount += order.received
    if (order.status === 'cancelled') {
      cancelledOrderCount += 1
      continue
    }
    totalSales += order.total
    outstandingAmount += Math.max(order.total - order.received, 0)
    activeTraderIds.add(order.traderId)
    const date = order.createdAt.slice(0, 10)
    const dailyEntry = daily.get(date) ?? { date, orderCount: 0, sales: 0 }
    dailyEntry.orderCount += 1
    dailyEntry.sales += order.total
    daily.set(date, dailyEntry)
    const trader = traders.get(order.traderId) ?? {
      companyName: order.companyName,
      orderCount: 0,
      sales: 0,
    }
    trader.orderCount += 1
    trader.sales += order.total
    traders.set(order.traderId, trader)
  }
  const topProducts = db.prepare(`
    SELECT i.product_name AS productName, SUM(i.quantity) AS quantity,
      SUM(i.line_total + i.customs_fee_per_unit * i.quantity) AS sales
    FROM order_items i
    JOIN orders o ON o.id = i.order_id
    WHERE o.created_at >= ? AND o.status != 'cancelled'
    GROUP BY i.product_id, i.product_name
    ORDER BY sales DESC, quantity DESC
    LIMIT 5
  `).all(start) as BusinessReport['topProducts']
  const traderCount = db.prepare(`
    SELECT COUNT(*) AS count FROM trader_accounts WHERE created_at >= ?
  `).get(start) as { count: number }
  const pendingReviews = db.prepare(`
    SELECT COUNT(*) AS count FROM trader_accounts WHERE review_status = 'pending'
  `).get() as { count: number }
  const stock = db.prepare(`
    SELECT COALESCE(SUM(stock), 0) AS totalStock,
      SUM(CASE WHEN stock <= 25 THEN 1 ELSE 0 END) AS lowStockVariantCount
    FROM product_variants
  `).get() as { totalStock: number; lowStockVariantCount: number | null }

  return {
    rangeDays,
    orderCount: orderRows.length - cancelledOrderCount,
    cancelledOrderCount,
    totalSales,
    receivedAmount,
    outstandingAmount,
    activeTraderCount: activeTraderIds.size,
    newTraderCount: traderCount.count,
    pendingTraderReviews: pendingReviews.count,
    totalStock: stock.totalStock,
    lowStockVariantCount: stock.lowStockVariantCount ?? 0,
    dailySales: [...daily.values()].sort((left, right) => left.date.localeCompare(right.date)),
    topProducts,
    topTraders: [...traders.values()]
      .sort((left, right) => right.sales - left.sales)
      .slice(0, 5),
  }
}

function readSupportTickets(
  db: DatabaseInstance,
  whereClause: string,
  values: string[] = [],
): SupportTicketRecord[] {
  const tickets = db.prepare(`
    SELECT s.id, s.ticket_number AS ticketNumber, s.trader_id AS traderId,
      t.full_name AS traderName, t.company_name AS companyName, t.email,
      s.subject, s.status, s.created_at AS createdAt, s.updated_at AS updatedAt
    FROM support_tickets s
    JOIN trader_accounts t ON t.id = s.trader_id
    ${whereClause}
    ORDER BY CASE s.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
      s.updated_at DESC
    LIMIT 100
  `).all(...values) as Omit<SupportTicketRecord, 'messages'>[]
  const getMessages = db.prepare(`
    SELECT m.id, m.author_type AS authorType,
      CASE WHEN m.author_type = 'trader' THEN t.full_name ELSE COALESCE(u.full_name, 'موظف') END AS authorName,
      m.message, m.created_at AS createdAt
    FROM support_ticket_messages m
    JOIN support_tickets s ON s.id = m.ticket_id
    JOIN trader_accounts t ON t.id = s.trader_id
    LEFT JOIN staff_users u ON m.author_type = 'staff' AND u.id = m.author_id
    WHERE m.ticket_id = ?
    ORDER BY m.created_at ASC, m.rowid ASC
  `)
  return tickets.map((ticket) => ({
    ...ticket,
    messages: getMessages.all(ticket.id) as SupportTicketRecord['messages'],
  }))
}

export function listSupportTickets(db: DatabaseInstance): SupportTicketRecord[] {
  return readSupportTickets(db, '')
}

export function listTraderSupportTickets(
  db: DatabaseInstance,
  traderId: string,
): SupportTicketRecord[] {
  return readSupportTickets(db, 'WHERE s.trader_id = ?', [traderId])
}

export function createSupportTicket(
  db: DatabaseInstance,
  traderId: string,
  subject: string,
  message: string,
): SupportTicketRecord {
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const ticketNumber = `SUP-${createdAt.slice(2, 10).replaceAll('-', '')}-${id.slice(0, 6).toUpperCase()}`
  const transaction = db.transaction(() => {
    const trader = db.prepare('SELECT id FROM trader_accounts WHERE id = ?').get(traderId)
    if (!trader) throw new Error('TRADER_NOT_FOUND')
    db.prepare(`
      INSERT INTO support_tickets (id, ticket_number, trader_id, subject, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'open', ?, ?)
    `).run(id, ticketNumber, traderId, subject, createdAt, createdAt)
    db.prepare(`
      INSERT INTO support_ticket_messages (id, ticket_id, author_type, author_id, message, created_at)
      VALUES (?, ?, 'trader', ?, ?, ?)
    `).run(randomUUID(), id, traderId, message, createdAt)
    writeAudit(db, null, 'support.ticket.created', 'support_ticket', id, { traderId, ticketNumber })
  })
  transaction()
  const ticket = readSupportTickets(db, 'WHERE s.id = ?', [id])[0]
  if (!ticket) throw new Error('SUPPORT_TICKET_NOT_FOUND')
  return ticket
}

export function addSupportTicketMessage(
  db: DatabaseInstance,
  ticketId: string,
  authorType: 'trader' | 'staff',
  authorId: string,
  message: string,
  status?: SupportTicketStatus,
): SupportTicketRecord {
  const transaction = db.transaction(() => {
    const ticket = db.prepare(`
      SELECT trader_id AS traderId, status FROM support_tickets WHERE id = ?
    `).get(ticketId) as { traderId: string; status: SupportTicketStatus } | undefined
    if (!ticket) throw new Error('SUPPORT_TICKET_NOT_FOUND')
    if (authorType === 'trader' && ticket.traderId !== authorId) throw new Error('SUPPORT_TICKET_NOT_FOUND')
    if (authorType === 'trader' && ticket.status === 'resolved') throw new Error('SUPPORT_TICKET_RESOLVED')

    const createdAt = new Date().toISOString()
    const nextStatus: SupportTicketStatus = authorType === 'trader'
      ? 'open'
      : (status ?? 'in_progress')
    db.prepare(`
      INSERT INTO support_ticket_messages (id, ticket_id, author_type, author_id, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), ticketId, authorType, authorId, message, createdAt)
    db.prepare(`
      UPDATE support_tickets
      SET status = ?, updated_at = ?, resolved_at = ?
      WHERE id = ?
    `).run(nextStatus, createdAt, nextStatus === 'resolved' ? createdAt : null, ticketId)
    writeAudit(
      db,
      authorType === 'staff' ? authorId : null,
      authorType === 'staff' ? 'support.ticket.replied' : 'support.ticket.message_added',
      'support_ticket',
      ticketId,
      authorType === 'trader' ? { traderId: authorId } : { status: nextStatus },
    )
  })
  transaction.immediate()
  const ticket = readSupportTickets(db, 'WHERE s.id = ?', [ticketId])[0]
  if (!ticket) throw new Error('SUPPORT_TICKET_NOT_FOUND')
  return ticket
}

export function listFactories(db: DatabaseInstance, activeOnly = false): FactoryRecord[] {
  return db.prepare(`
    SELECT f.id, f.name, f.location, f.description, f.specialties,
      f.active, COUNT(DISTINCT p.id) AS productCount,
      f.created_at AS createdAt, f.updated_at AS updatedAt
    FROM factories f
    LEFT JOIN products p ON p.factory_id = f.id
    ${activeOnly ? 'WHERE f.active = 1' : ''}
    GROUP BY f.id
    ORDER BY f.active DESC, f.name COLLATE NOCASE
  `).all().map((row) => {
    const factory = row as Omit<FactoryRecord, 'active'> & { active: number }
    return { ...factory, active: Boolean(factory.active) }
  })
}

export function createFactory(
  db: DatabaseInstance,
  actorId: string,
  input: Pick<FactoryRecord, 'name' | 'location' | 'description' | 'specialties'>,
): string {
  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(`
    INSERT INTO factories (id, name, location, description, specialties, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, input.name, input.location, input.description, input.specialties, now, now)
  writeAudit(db, actorId, 'factory.created', 'factory', id, { name: input.name })
  return id
}

export function updateFactory(
  db: DatabaseInstance,
  actorId: string,
  factoryId: string,
  input: Pick<FactoryRecord, 'name' | 'location' | 'description' | 'specialties' | 'active'>,
): void {
  const result = db.prepare(`
    UPDATE factories SET name = ?, location = ?, description = ?, specialties = ?,
      active = ?, updated_at = ? WHERE id = ?
  `).run(input.name, input.location, input.description, input.specialties, input.active ? 1 : 0, new Date().toISOString(), factoryId)
  if (!result.changes) throw new Error('FACTORY_NOT_FOUND')
  writeAudit(db, actorId, 'factory.updated', 'factory', factoryId, {
    name: input.name,
    active: input.active,
  })
}

export function listProducts(db: DatabaseInstance, activeFactoriesOnly = false): ProductRecord[] {
  const products = db.prepare(`
    SELECT p.id, p.factory_id AS factoryId, f.name AS factoryName,
      p.name, p.category, p.description, p.wholesale_price AS wholesalePrice,
      p.customs_details AS customsDetails, p.customs_fee_per_unit AS customsFeePerUnit,
      p.shipping_fee_per_unit AS shippingFeePerUnit,
      p.minimum_order_quantity AS minimumOrderQuantity, p.created_at AS createdAt,
      p.updated_at AS updatedAt
    FROM products p
    LEFT JOIN factories f ON f.id = p.factory_id
    WHERE (? = 0 OR p.factory_id IS NULL OR f.active = 1)
    ORDER BY p.created_at DESC
  `).all(activeFactoriesOnly ? 1 : 0) as Omit<ProductRecord, 'variants' | 'totalStock' | 'media'>[]
  const variants = db.prepare(`
    SELECT id, product_id AS productId, color, size, stock
    FROM product_variants ORDER BY created_at ASC
  `).all() as ProductVariant[]
  const variantsByProduct = new Map<string, ProductVariant[]>()
  for (const variant of variants) {
    const productVariants = variantsByProduct.get(variant.productId) ?? []
    productVariants.push(variant)
    variantsByProduct.set(variant.productId, productVariants)
  }
  const media = db.prepare(`
    SELECT id, product_id AS productId, kind, content_type AS contentType,
      length(data) AS size
    FROM product_media ORDER BY created_at ASC
  `).all() as (ProductMediaRecord & { productId: string })[]
  const mediaByProduct = new Map<string, ProductMediaRecord[]>()
  for (const item of media) {
    const productMedia = mediaByProduct.get(item.productId) ?? []
    productMedia.push({
      id: item.id,
      kind: item.kind,
      contentType: item.contentType,
      size: item.size,
    })
    mediaByProduct.set(item.productId, productMedia)
  }
  return products.map((product) => {
    const productVariants = variantsByProduct.get(product.id) ?? []
    return {
      ...product,
      variants: productVariants,
      totalStock: productVariants.reduce((total, variant) => total + variant.stock, 0),
      media: mediaByProduct.get(product.id) ?? [],
    }
  })
}

function appendProductMedia(
  db: DatabaseInstance,
  productId: string,
  media: ProductMediaInput[],
): void {
  if (!media.length) return
  const counts = db.prepare(`
    SELECT
      SUM(CASE WHEN kind = 'image' THEN 1 ELSE 0 END) AS images,
      SUM(CASE WHEN kind = 'video' THEN 1 ELSE 0 END) AS videos,
      COALESCE(SUM(length(data)), 0) AS size
    FROM product_media WHERE product_id = ?
  `).get(productId) as { images: number | null; videos: number | null; size: number }
  const addedImages = media.filter(({ kind }) => kind === 'image').length
  const addedVideos = media.filter(({ kind }) => kind === 'video').length
  if ((counts.images ?? 0) + addedImages > 3 || (counts.videos ?? 0) + addedVideos > 1) {
    throw new Error('PRODUCT_MEDIA_LIMIT_EXCEEDED')
  }
  if (counts.size + media.reduce((total, item) => total + item.data.length, 0) > 20 * 1024 * 1024) {
    throw new Error('PRODUCT_MEDIA_TOTAL_LIMIT_EXCEEDED')
  }
  const insert = db.prepare(`
    INSERT INTO product_media (id, product_id, kind, content_type, data, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  const createdAt = new Date().toISOString()
  for (const item of media) {
    insert.run(randomUUID(), productId, item.kind, item.contentType, item.data, createdAt)
  }
}

export function getProductMedia(
  db: DatabaseInstance,
  productId: string,
  mediaId: string,
): ProductMediaInput | undefined {
  return db.prepare(`
    SELECT kind, content_type AS contentType, data
    FROM product_media WHERE id = ? AND product_id = ?
  `).get(mediaId, productId) as ProductMediaInput | undefined
}

export function deleteProductMedia(
  db: DatabaseInstance,
  actorId: string,
  productId: string,
  mediaId: string,
): boolean {
  const transaction = db.transaction(() => {
    const result = db.prepare(`
      DELETE FROM product_media WHERE id = ? AND product_id = ?
    `).run(mediaId, productId)
    if (!result.changes) return false
    writeAudit(db, actorId, 'product.media.deleted', 'product_media', mediaId, { productId })
    return true
  })
  return transaction()
}

export function createProduct(
  db: DatabaseInstance,
  actorId: string,
  input: {
    name: string
    category: string
    description: string
    factoryId: string | null
    customsDetails: string
    customsFeePerUnit: number
    shippingFeePerUnit: number
    wholesalePrice: number
    minimumOrderQuantity: number
    variants: { color: string; size: string; stock: number }[]
    media?: ProductMediaInput[]
  },
): string {
  const id = randomUUID()
  const now = new Date().toISOString()
  const transaction = db.transaction(() => {
    db.prepare(`
      INSERT INTO products
        (id, factory_id, name, category, description, customs_details, customs_fee_per_unit,
          shipping_fee_per_unit,
          wholesale_price, minimum_order_quantity, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.factoryId,
      input.name,
      input.category,
      input.description,
      input.customsDetails,
      input.customsFeePerUnit,
      input.shippingFeePerUnit,
      input.wholesalePrice,
      input.minimumOrderQuantity,
      now,
      now,
    )
    const insertVariant = db.prepare(`
      INSERT INTO product_variants (id, product_id, color, size, stock, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    const addAdjustment = db.prepare(`
      INSERT INTO inventory_adjustments
        (id, variant_id, actor_id, delta, stock_before, stock_after, reason, created_at)
      VALUES (?, ?, ?, ?, 0, ?, ?, ?)
    `)
    for (const variant of input.variants) {
      const variantId = randomUUID()
      insertVariant.run(variantId, id, variant.color, variant.size, variant.stock, now)
      if (variant.stock > 0) {
        addAdjustment.run(randomUUID(), variantId, actorId, variant.stock, variant.stock, 'رصيد افتتاحي', now)
      }
    }
    appendProductMedia(db, id, input.media ?? [])
    writeAudit(db, actorId, 'product.created', 'product', id, {
      name: input.name,
      variantCount: input.variants.length,
      mediaCount: input.media?.length ?? 0,
    })
  })
  transaction()
  return id
}

export function updateProduct(
  db: DatabaseInstance,
  actorId: string,
  productId: string,
  input: {
    name: string
    category: string
    description: string
    factoryId: string | null
    customsDetails: string
    customsFeePerUnit: number
    shippingFeePerUnit: number
    wholesalePrice: number
    minimumOrderQuantity: number
    media?: ProductMediaInput[]
  },
): void {
  const transaction = db.transaction(() => {
    const result = db.prepare(`
      UPDATE products SET factory_id = ?, name = ?, category = ?, description = ?, customs_details = ?,
        customs_fee_per_unit = ?, shipping_fee_per_unit = ?, wholesale_price = ?, minimum_order_quantity = ?,
        updated_at = ? WHERE id = ?
    `).run(
      input.factoryId,
      input.name,
      input.category,
      input.description,
      input.customsDetails,
      input.customsFeePerUnit,
      input.shippingFeePerUnit,
      input.wholesalePrice,
      input.minimumOrderQuantity,
      new Date().toISOString(),
      productId,
    )
    if (!result.changes) throw new Error('PRODUCT_NOT_FOUND')
    appendProductMedia(db, productId, input.media ?? [])
    writeAudit(db, actorId, 'product.updated', 'product', productId, {
      name: input.name,
      wholesalePrice: input.wholesalePrice,
      customsFeePerUnit: input.customsFeePerUnit,
      minimumOrderQuantity: input.minimumOrderQuantity,
      mediaAdded: input.media?.length ?? 0,
    })
  })
  transaction.immediate()
}

export function addProductVariant(
  db: DatabaseInstance,
  actorId: string,
  productId: string,
  input: { color: string; size: string },
): string {
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId)
  if (!product) throw new Error('PRODUCT_NOT_FOUND')
  const id = randomUUID()
  db.prepare(`
    INSERT INTO product_variants (id, product_id, color, size, stock, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(id, productId, input.color, input.size, new Date().toISOString())
  writeAudit(db, actorId, 'product.variant.created', 'product_variant', id, { productId })
  return id
}

export function adjustInventory(
  db: DatabaseInstance,
  actorId: string,
  input: { variantId: string; delta: number; reason: string },
): { stockBefore: number; stockAfter: number } {
  const transaction = db.transaction(() => {
    const variant = db.prepare(`
      SELECT stock FROM product_variants WHERE id = ?
    `).get(input.variantId) as { stock: number } | undefined
    if (!variant) throw new Error('PRODUCT_VARIANT_NOT_FOUND')
    const stockAfter = variant.stock + input.delta
    if (stockAfter < 0) throw new Error('INSUFFICIENT_STOCK')
    const now = new Date().toISOString()
    db.prepare('UPDATE product_variants SET stock = ? WHERE id = ?').run(stockAfter, input.variantId)
    db.prepare(`
      INSERT INTO inventory_adjustments
        (id, variant_id, actor_id, delta, stock_before, stock_after, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), input.variantId, actorId, input.delta, variant.stock, stockAfter, input.reason, now)
    writeAudit(db, actorId, 'inventory.adjusted', 'product_variant', input.variantId, {
      delta: input.delta,
      stockBefore: variant.stock,
      stockAfter,
      reason: input.reason,
    })
    return { stockBefore: variant.stock, stockAfter }
  })
  return transaction()
}

export function listTraderCatalog(db: DatabaseInstance): ProductRecord[] {
  return listProducts(db, true)
}

export function listTraderCart(db: DatabaseInstance, traderId: string): TraderCartLine[] {
  const rows = db.prepare(`
    SELECT v.id AS variantId, p.id AS productId, p.name AS productName,
      v.color, v.size, p.wholesale_price AS unitPrice,
      p.customs_details AS customsDetails, p.customs_fee_per_unit AS customsFeePerUnit,
      p.shipping_fee_per_unit AS shippingFeePerUnit,
      p.minimum_order_quantity AS minimumOrderQuantity, c.quantity,
      v.stock AS availableStock
    FROM trader_cart_items c
    JOIN product_variants v ON v.id = c.variant_id
    JOIN products p ON p.id = v.product_id
    LEFT JOIN factories f ON f.id = p.factory_id
    WHERE c.trader_id = ?
      AND (p.factory_id IS NULL OR f.active = 1)
    ORDER BY p.name COLLATE NOCASE, v.color COLLATE NOCASE, v.size COLLATE NOCASE
  `).all(traderId) as Omit<TraderCartLine, 'lineTotal'>[]
  return rows.map((row) => ({ ...row, lineTotal: row.unitPrice * row.quantity }))
}

export function setTraderCartItem(
  db: DatabaseInstance,
  traderId: string,
  variantId: string,
  quantity: number,
): void {
  const variant = db.prepare(`
    SELECT v.stock
    FROM product_variants v
    JOIN products p ON p.id = v.product_id
    LEFT JOIN factories f ON f.id = p.factory_id
    WHERE v.id = ? AND (p.factory_id IS NULL OR f.active = 1)
  `).get(variantId) as { stock: number } | undefined
  if (!variant) throw new Error('PRODUCT_VARIANT_NOT_FOUND')
  if (quantity > variant.stock) throw new Error('INSUFFICIENT_STOCK')
  db.prepare(`
    INSERT INTO trader_cart_items (trader_id, variant_id, quantity, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT (trader_id, variant_id) DO UPDATE SET
      quantity = excluded.quantity, updated_at = excluded.updated_at
  `).run(traderId, variantId, quantity, new Date().toISOString())
}

export function removeTraderCartItem(
  db: DatabaseInstance,
  traderId: string,
  variantId: string,
): void {
  db.prepare('DELETE FROM trader_cart_items WHERE trader_id = ? AND variant_id = ?')
    .run(traderId, variantId)
}

function readOrders(
  db: DatabaseInstance,
  whereClause: string,
  values: string[],
): OrderRecord[] {
  type StoredOrder = Omit<
    OrderRecord,
    | 'items'
    | 'customsAmount'
    | 'totalAmount'
    | 'requiresTraderReview'
    | 'hasBusinessPhoto'
    | 'upfrontPercent'
    | 'upfrontAmount'
    | 'balanceAmount'
    | 'amountReceived'
    | 'remainingAmount'
    | 'upfrontPaymentRequired'
    | 'upfrontPaid'
    | 'balancePaid'
    | 'payments'
  > & {
    requiresTraderReview: number
    hasBusinessPhoto: number
  }
  const rows = db.prepare(`
    SELECT o.id, o.order_number AS orderNumber, o.trader_id AS traderId,
      o.trader_name AS traderName, o.company_name AS companyName, o.email,
      o.business_location AS businessLocation,
      CASE WHEN t.business_photo IS NULL THEN 0 ELSE 1 END AS hasBusinessPhoto,
      o.requires_trader_review AS requiresTraderReview, o.status,
      o.delivery_method AS deliveryMethod, o.delivery_status AS deliveryStatus,
      o.delivery_address AS deliveryAddress, o.carrier,
      o.tracking_number AS trackingNumber, o.delivery_notes AS deliveryNotes,
      o.shipping_cost AS shippingCost, o.product_shipping_amount AS productShippingAmount,
      o.subtotal,
      o.deferred_percent AS deferredPercent,
      o.shipped_at AS shippedAt, o.ready_for_pickup_at AS readyForPickupAt,
      o.arrived_in_iraq_at AS arrivedInIraqAt,
      o.delivered_at AS deliveredAt,
      o.created_at AS createdAt
    FROM orders o
    JOIN trader_accounts t ON t.id = o.trader_id
    ${whereClause}
    ORDER BY o.created_at DESC
  `).all(...values) as StoredOrder[]

  const getItems = db.prepare(`
    SELECT product_name AS productName, color, size, customs_details AS customsDetails,
      customs_fee_per_unit AS customsFeePerUnit, shipping_fee_per_unit AS shippingFeePerUnit,
      unit_price AS unitPrice,
      quantity, line_total AS lineTotal
    FROM order_items WHERE order_id = ?
    ORDER BY rowid ASC
  `)
  const getPayments = db.prepare(`
    SELECT p.id, p.stage, p.amount, p.method, p.reference,
      p.received_at AS receivedAt
    FROM order_payments p
    WHERE p.order_id = ?
    ORDER BY p.received_at ASC
  `)
  return rows.map((row) => {
    const payments = getPayments.all(row.id) as OrderPaymentRecord[]
    const items = getItems.all(row.id).map((item) => {
      const orderItem = item as OrderRecord['items'][number]
      return {
        ...orderItem,
        customsTotal: orderItem.customsFeePerUnit * orderItem.quantity,
      }
    })
    const customsAmount = items.reduce((total, item) => total + item.customsTotal, 0)
    const productShippingAmount = items.reduce((total, item) => total + item.shippingFeePerUnit * item.quantity, 0)
    const amountReceived = payments.reduce((total, payment) => total + payment.amount, 0)
    const upfrontPercent = 100 - row.deferredPercent
    const paymentBase = row.subtotal + customsAmount + productShippingAmount
    const totalAmount = paymentBase + row.shippingCost
    const upfrontAmount = percentOf(paymentBase, upfrontPercent)
    return {
      ...row,
      requiresTraderReview: Boolean(row.requiresTraderReview),
      hasBusinessPhoto: Boolean(row.hasBusinessPhoto),
      customsAmount,
      productShippingAmount,
      totalAmount,
      upfrontPercent,
      upfrontAmount,
      balanceAmount: totalAmount - upfrontAmount,
      amountReceived,
      remainingAmount: totalAmount - amountReceived,
      upfrontPaymentRequired: upfrontAmount > 0,
      upfrontPaid: payments.some(({ stage }) => stage === 'upfront'),
      balancePaid: payments.some(({ stage }) => stage === 'balance'),
      payments,
      items,
    }
  })
}

function percentOf(amount: number, percent: number): number {
  return Number((BigInt(amount) * BigInt(percent) + 50n) / 100n)
}

export function listTraderOrders(db: DatabaseInstance, traderId: string): OrderRecord[] {
  return readOrders(db, 'WHERE o.trader_id = ?', [traderId])
}

export function listAdminOrders(db: DatabaseInstance): OrderRecord[] {
  return readOrders(db, '', [])
}

export function getAdminOrder(db: DatabaseInstance, orderId: string): OrderRecord | undefined {
  return readOrders(db, 'WHERE o.id = ?', [orderId])[0]
}

export function getTraderOrder(
  db: DatabaseInstance,
  orderId: string,
  traderId: string,
): OrderRecord | undefined {
  return readOrders(db, 'WHERE o.id = ? AND o.trader_id = ?', [orderId, traderId])[0]
}

export function updateOrderPaymentTerms(
  db: DatabaseInstance,
  orderId: string,
  deferredPercent: number,
  actorId: string,
): OrderRecord {
  const transaction = db.transaction(() => {
    const order = db.prepare(`
      SELECT trader_id AS traderId, status, delivery_status AS deliveryStatus,
        arrived_in_iraq_at AS arrivedInIraqAt
      FROM orders WHERE id = ?
    `).get(orderId) as {
      traderId: string
      status: OrderRecord['status']
      deliveryStatus: OrderRecord['deliveryStatus']
      arrivedInIraqAt: string | null
    } | undefined
    if (!order) throw new Error('ORDER_NOT_FOUND')
    if (order.status === 'cancelled' || order.status === 'completed' || order.deliveryStatus !== 'pending' || order.arrivedInIraqAt) {
      throw new Error('ORDER_TERMS_LOCKED')
    }
    const existingPayment = db.prepare(
      'SELECT 1 FROM order_payments WHERE order_id = ? LIMIT 1',
    ).get(orderId)
    if (existingPayment) throw new Error('ORDER_TERMS_LOCKED')

    db.prepare('UPDATE trader_accounts SET deferred_percent = ? WHERE id = ?')
      .run(deferredPercent, order.traderId)
    db.prepare('UPDATE orders SET deferred_percent = ? WHERE id = ?')
      .run(deferredPercent, orderId)
    writeAudit(db, actorId, 'order.payment_terms.updated', 'order', orderId, {
      deferredPercent,
      traderId: order.traderId,
    })
  })
  transaction.immediate()
  const order = getAdminOrder(db, orderId)
  if (!order) throw new Error('ORDER_NOT_FOUND')
  return order
}

export function recordOrderPayment(
  db: DatabaseInstance,
  orderId: string,
  stage: OrderPaymentRecord['stage'],
  method: OrderPaymentRecord['method'],
  reference: string,
  actorId: string,
): OrderRecord {
  const transaction = db.transaction(() => {
    const order = getAdminOrder(db, orderId)
    if (!order) throw new Error('ORDER_NOT_FOUND')
    if (order.status === 'cancelled' || order.status === 'completed') throw new Error('ORDER_NOT_PAYABLE')
    if (stage === 'upfront' && order.deliveryStatus !== 'pending' && order.deliveryStatus !== 'preparing') {
      throw new Error('UPFRONT_PAYMENT_CLOSED')
    }
    if (stage === 'balance') {
      const balanceIsDue = order.deliveryMethod === 'company_pickup'
        ? order.deliveryStatus === 'ready_for_pickup'
        : order.deliveryStatus === 'arrived_in_iraq'
      if (!balanceIsDue) throw new Error('BALANCE_NOT_DUE')
    }
    if (order[stage === 'upfront' ? 'upfrontPaid' : 'balancePaid']) {
      throw new Error('PAYMENT_ALREADY_RECORDED')
    }
    const amount = stage === 'upfront' ? order.upfrontAmount : order.balanceAmount
    if (amount <= 0) throw new Error('PAYMENT_NOT_REQUIRED')
    db.prepare(`
      INSERT INTO order_payments
        (id, order_id, stage, amount, method, reference, recorded_by, received_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(randomUUID(), orderId, stage, amount, method, reference, actorId, new Date().toISOString())
    writeAudit(db, actorId, 'order.payment.recorded', 'order', orderId, {
      stage,
      amount,
      method,
    })
  })
  transaction.immediate()
  const order = getAdminOrder(db, orderId)
  if (!order) throw new Error('ORDER_NOT_FOUND')
  return order
}

function notifyManufacturingTeam(
  db: DatabaseInstance,
  request: Pick<ManufacturingRequestRecord, 'id' | 'requestNumber' | 'companyName' | 'productName' | 'quantity'>,
  createdAt: string,
): void {
  const recipients = db.prepare(`
    SELECT DISTINCT u.id
    FROM staff_users u
    JOIN role_permissions rp ON rp.role_id = u.role_id
    WHERE u.status = 'active'
      AND rp.permission_key IN ('manufacturing.view', 'manufacturing.manage')
  `).all() as { id: string }[]
  const managerRecipients = recipients.length
    ? recipients
    : db.prepare(`
      SELECT id FROM staff_users WHERE status = 'active' AND role_id = 'general-manager'
    `).all() as { id: string }[]
  const insertNotification = db.prepare(`
    INSERT INTO manufacturing_staff_notifications
      (id, staff_id, manufacturing_request_id, title_ar, title_en, message_ar, message_en, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const recipient of managerRecipients) {
    insertNotification.run(
      randomUUID(),
      recipient.id,
      request.id,
      'طلب تصنيع جديد',
      'New manufacturing request',
      `طلب ${request.requestNumber} من ${request.companyName}: ${request.productName}، بكمية ${request.quantity.toLocaleString('en-US')}.`,
      `Request ${request.requestNumber} from ${request.companyName}: ${request.productName}, quantity ${request.quantity.toLocaleString('en-US')}.`,
      createdAt,
    )
  }
}

function notifyDeliveryTeam(
  db: DatabaseInstance,
  order: OrderRecord,
  titleAr: string,
  titleEn: string,
  eventAr: string,
  eventEn: string,
  createdAt: string,
): void {
  const recipients = db.prepare(`
    SELECT DISTINCT u.id
    FROM staff_users u
    JOIN role_permissions rp ON rp.role_id = u.role_id
    WHERE u.status = 'active' AND rp.permission_key = 'delivery.manage'
  `).all() as { id: string }[]
  const managerRecipients = recipients.length
    ? recipients
    : db.prepare(`
      SELECT id FROM staff_users WHERE status = 'active' AND role_id = 'general-manager'
    `).all() as { id: string }[]
  const balanceMessageAr = order.balanceAmount > 0
    ? `الرصيد المتبقي ${order.balanceAmount.toLocaleString('en-US')} د.ع يُحصّل عند التسليم.`
    : 'لا يوجد رصيد مستحق عند التسليم.'
  const balanceMessageEn = order.balanceAmount > 0
    ? `The remaining IQD ${order.balanceAmount.toLocaleString('en-US')} is due at handover.`
    : 'No balance is due at handover.'
  const insertNotification = db.prepare(`
    INSERT INTO staff_notifications
      (id, staff_id, order_id, title_ar, title_en, message_ar, message_en, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const recipient of managerRecipients) {
    insertNotification.run(
      randomUUID(),
      recipient.id,
      order.id,
      titleAr,
      titleEn,
      `الطلب ${order.orderNumber} ${eventAr}. ${balanceMessageAr}`,
      `Order ${order.orderNumber} ${eventEn}. ${balanceMessageEn}`,
      createdAt,
    )
  }
}

function notifyTraderReviewTeam(
  db: DatabaseInstance,
  orderId: string,
  orderNumber: string,
  companyName: string,
  createdAt: string,
): void {
  const recipients = db.prepare(`
    SELECT DISTINCT u.id
    FROM staff_users u
    JOIN role_permissions rp ON rp.role_id = u.role_id
    WHERE u.status = 'active' AND rp.permission_key = 'traders.review'
  `).all() as { id: string }[]
  const managerRecipients = recipients.length
    ? recipients
    : db.prepare(`
      SELECT id FROM staff_users WHERE status = 'active' AND role_id = 'general-manager'
    `).all() as { id: string }[]
  const insertNotification = db.prepare(`
    INSERT INTO staff_notifications
      (id, staff_id, order_id, title_ar, title_en, message_ar, message_en, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  for (const recipient of managerRecipients) {
    insertNotification.run(
      randomUUID(),
      recipient.id,
      orderId,
      'طلب أول من تاجر جديد',
      'First order from a new trader',
      `الطلب ${orderNumber} من ${companyName} مرتبط بمراجعة حساب التاجر.`,
      `Order ${orderNumber} from ${companyName} is awaiting trader account review.`,
      createdAt,
    )
  }
}

export function updateOrderDelivery(
  db: DatabaseInstance,
  orderId: string,
  actorId: string,
  input: {
    status?: 'preparing' | 'in_transit' | 'ready_for_pickup' | 'delivered'
    deliveryAddress?: string
    carrier?: string
    trackingNumber?: string
    deliveryNotes?: string
    shippingCost?: number
  },
): OrderRecord {
  const transaction = db.transaction(() => {
    const order = getAdminOrder(db, orderId)
    if (!order) throw new Error('ORDER_NOT_FOUND')
    if (order.status === 'cancelled' || order.status === 'completed' || order.deliveryStatus === 'delivered') {
      throw new Error('DELIVERY_UPDATE_LOCKED')
    }
    if (input.shippingCost !== undefined) {
      if (order.deliveryMethod === 'company_pickup' && input.shippingCost > 0) {
        throw new Error('PICKUP_CANNOT_HAVE_DELIVERY_FEE')
      }
      if (order.balancePaid && input.shippingCost !== order.shippingCost) {
        throw new Error('SHIPPING_FEE_LOCKED')
      }
    }
    if (!Number.isSafeInteger(order.subtotal + order.customsAmount + order.productShippingAmount + (input.shippingCost ?? order.shippingCost))) {
      throw new Error('ORDER_TOTAL_OUT_OF_RANGE')
    }

    const nextStatus = input.status
    if (nextStatus) {
      const validTransition = (order.deliveryStatus === 'pending' && nextStatus === 'preparing')
        || (order.deliveryStatus === 'preparing'
          && ((order.deliveryMethod === 'trader_company' && nextStatus === 'in_transit')
            || (order.deliveryMethod === 'company_pickup' && nextStatus === 'ready_for_pickup')))
        || ((order.deliveryStatus === 'arrived_in_iraq' || order.deliveryStatus === 'ready_for_pickup')
          && nextStatus === 'delivered')
      if (!validTransition) throw new Error('INVALID_DELIVERY_TRANSITION')
      if ((nextStatus === 'in_transit' || nextStatus === 'ready_for_pickup')
        && order.upfrontPaymentRequired && !order.upfrontPaid) {
        throw new Error('UPFRONT_PAYMENT_REQUIRED')
      }
      const address = input.deliveryAddress ?? order.deliveryAddress
      if (nextStatus === 'in_transit' && address.trim().length < 5) {
        throw new Error('DELIVERY_ADDRESS_REQUIRED')
      }
      if (nextStatus === 'delivered' && order.remainingAmount > 0) {
        throw new Error('BALANCE_PAYMENT_REQUIRED')
      }
    }

    const now = new Date().toISOString()
    const updates = {
      deliveryAddress: input.deliveryAddress ?? order.deliveryAddress,
      carrier: input.carrier ?? order.carrier,
      trackingNumber: input.trackingNumber ?? order.trackingNumber,
      deliveryNotes: input.deliveryNotes ?? order.deliveryNotes,
      shippingCost: input.shippingCost ?? order.shippingCost,
      deliveryStatus: nextStatus ?? order.deliveryStatus,
      shippedAt: nextStatus === 'in_transit' ? now : order.shippedAt,
      readyForPickupAt: nextStatus === 'ready_for_pickup' ? now : order.readyForPickupAt,
      deliveredAt: nextStatus === 'delivered' ? now : order.deliveredAt,
    }
    db.prepare(`
      UPDATE orders SET delivery_address = ?, carrier = ?, tracking_number = ?,
        delivery_notes = ?, shipping_cost = ?, delivery_status = ?,
        shipped_at = ?, ready_for_pickup_at = ?, delivered_at = ?,
        status = CASE WHEN ? IN ('preparing', 'in_transit', 'ready_for_pickup') THEN 'processing'
          WHEN ? = 'delivered' THEN 'completed' ELSE status END
      WHERE id = ?
    `).run(
      updates.deliveryAddress,
      updates.carrier,
      updates.trackingNumber,
      updates.deliveryNotes,
      updates.shippingCost,
      updates.deliveryStatus,
      updates.shippedAt,
      updates.readyForPickupAt,
      updates.deliveredAt,
      nextStatus ?? '',
      nextStatus ?? '',
      orderId,
    )
    if (nextStatus === 'ready_for_pickup') {
      notifyDeliveryTeam(db, order, 'الطلب جاهز للاستلام', 'Order ready for pickup', 'جاهز للاستلام', 'is ready for pickup', now)
    }
    writeAudit(db, actorId, 'order.delivery.updated', 'order', orderId, {
      status: updates.deliveryStatus,
      shippingCost: updates.shippingCost,
      deliveryMethod: order.deliveryMethod,
    })
  })
  transaction.immediate()
  const order = getAdminOrder(db, orderId)
  if (!order) throw new Error('ORDER_NOT_FOUND')
  return order
}

export function markOrderArrivedInIraq(db: DatabaseInstance, orderId: string, actorId: string): OrderRecord {
  const transaction = db.transaction(() => {
    const order = getAdminOrder(db, orderId)
    if (!order) throw new Error('ORDER_NOT_FOUND')
    if (order.status === 'cancelled' || order.status === 'completed') {
      throw new Error('ORDER_NOT_IN_TRANSIT')
    }
    if (order.deliveryMethod !== 'trader_company' || order.deliveryStatus !== 'in_transit') {
      throw new Error(order.arrivedInIraqAt ? 'ORDER_ALREADY_ARRIVED' : 'ORDER_NOT_IN_TRANSIT')
    }
    if (order.upfrontAmount > 0 && !order.upfrontPaid) throw new Error('UPFRONT_PAYMENT_REQUIRED')

    const arrivedAt = new Date().toISOString()
    db.prepare(`UPDATE orders SET arrived_in_iraq_at = ?, delivery_status = 'arrived_in_iraq'
      WHERE id = ?`)
      .run(arrivedAt, orderId)
    notifyDeliveryTeam(db, order, 'وصل الطلب إلى العراق', 'Order arrived in Iraq', 'وصل إلى العراق', 'arrived in Iraq', arrivedAt)
    writeAudit(db, actorId, 'order.arrived_in_iraq', 'order', orderId, {
      orderNumber: order.orderNumber,
      balanceAmount: order.balanceAmount,
    })
  })
  transaction.immediate()
  const order = getAdminOrder(db, orderId)
  if (!order) throw new Error('ORDER_NOT_FOUND')
  return order
}

export function listStaffNotifications(db: DatabaseInstance, staffId: string): StaffNotification[] {
  return db.prepare(`
    SELECT n.id, 'order' AS kind, n.order_id AS orderId,
      o.order_number AS orderNumber, NULL AS manufacturingRequestId,
      n.title_ar AS titleAr, n.title_en AS titleEn,
      n.message_ar AS messageAr, n.message_en AS messageEn,
      n.created_at AS createdAt, n.read_at AS readAt
    FROM staff_notifications n
    JOIN orders o ON o.id = n.order_id
    WHERE n.staff_id = ?
    UNION ALL
    SELECT n.id, 'manufacturing' AS kind, NULL AS orderId,
      NULL AS orderNumber, n.manufacturing_request_id AS manufacturingRequestId,
      n.title_ar AS titleAr, n.title_en AS titleEn,
      n.message_ar AS messageAr, n.message_en AS messageEn,
      n.created_at AS createdAt, n.read_at AS readAt
    FROM manufacturing_staff_notifications n
    WHERE n.staff_id = ?
    ORDER BY createdAt DESC
    LIMIT 50
  `).all(staffId, staffId) as StaffNotification[]
}

export function markStaffNotificationRead(
  db: DatabaseInstance,
  notificationId: string,
  staffId: string,
): boolean {
  const orderNotification = db.prepare(`
    UPDATE staff_notifications SET read_at = ?
    WHERE id = ? AND staff_id = ? AND read_at IS NULL
  `).run(new Date().toISOString(), notificationId, staffId)
  if (orderNotification.changes === 1) return true
  return db.prepare(`
    UPDATE manufacturing_staff_notifications SET read_at = ?
    WHERE id = ? AND staff_id = ? AND read_at IS NULL
  `).run(new Date().toISOString(), notificationId, staffId).changes === 1
}

export function createTraderOrder(
  db: DatabaseInstance,
  trader: TraderAccount,
  deliveryMethod: OrderRecord['deliveryMethod'],
  deliveryAddress: string,
): string {
  const transaction = db.transaction(() => {
    const rows = db.prepare(`
      SELECT v.id AS variantId, p.id AS productId, p.name AS productName,
        v.color, v.size, p.wholesale_price AS unitPrice,
        p.customs_details AS customsDetails, p.customs_fee_per_unit AS customsFeePerUnit,
        p.shipping_fee_per_unit AS shippingFeePerUnit,
        p.minimum_order_quantity AS minimumOrderQuantity,
        c.quantity, v.stock AS availableStock
      FROM trader_cart_items c
      JOIN product_variants v ON v.id = c.variant_id
      JOIN products p ON p.id = v.product_id
      LEFT JOIN factories f ON f.id = p.factory_id
      WHERE c.trader_id = ?
        AND (p.factory_id IS NULL OR f.active = 1)
      ORDER BY p.id, v.id
    `).all(trader.id) as Omit<TraderCartLine, 'lineTotal'>[]
    if (!rows.length) throw new Error('ORDER_CART_EMPTY')

    const quantitiesByProduct = new Map<string, number>()
    for (const row of rows) {
      if (row.quantity > row.availableStock) throw new Error('INSUFFICIENT_STOCK')
      quantitiesByProduct.set(
        row.productId,
        (quantitiesByProduct.get(row.productId) ?? 0) + row.quantity,
      )
      const lineTotal = row.unitPrice * row.quantity
      if (!Number.isSafeInteger(lineTotal) || lineTotal <= 0) {
        throw new Error('ORDER_TOTAL_OUT_OF_RANGE')
      }
      if (!Number.isSafeInteger(row.shippingFeePerUnit * row.quantity)) {
        throw new Error('ORDER_TOTAL_OUT_OF_RANGE')
      }
    }

    for (const row of rows) {
      const productQuantity = quantitiesByProduct.get(row.productId) ?? 0
      if (productQuantity < row.minimumOrderQuantity) {
        throw new Error('MINIMUM_ORDER_NOT_MET')
      }
    }

    const subtotal = rows.reduce((total, row) => total + row.unitPrice * row.quantity, 0)
    const customsAmount = rows.reduce((total, row) => total + row.customsFeePerUnit * row.quantity, 0)
    const productShippingAmount = rows.reduce((total, row) => total + row.shippingFeePerUnit * row.quantity, 0)
    if (!Number.isSafeInteger(subtotal) || subtotal <= 0
      || !Number.isSafeInteger(customsAmount) || customsAmount < 0
      || !Number.isSafeInteger(productShippingAmount) || productShippingAmount < 0
      || !Number.isSafeInteger(subtotal + customsAmount + productShippingAmount)) {
      throw new Error('ORDER_TOTAL_OUT_OF_RANGE')
    }

    const id = randomUUID()
    const createdAt = new Date().toISOString()
    const orderNumber = `DJ-${createdAt.slice(2, 10).replaceAll('-', '')}-${id.slice(0, 6).toUpperCase()}`
    db.prepare(`
      INSERT INTO orders
        (id, order_number, trader_id, trader_name, company_name, email, business_location,
          requires_trader_review, status, delivery_method, delivery_address, subtotal,
          product_shipping_amount,
          deferred_percent, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      orderNumber,
      trader.id,
      trader.fullName,
      trader.companyName,
      trader.email,
      trader.businessLocation,
      trader.reviewStatus === 'pending' ? 1 : 0,
      deliveryMethod,
      deliveryMethod === 'trader_company' ? deliveryAddress : '',
      subtotal,
      productShippingAmount,
      trader.deferredPercent,
      createdAt,
    )

    const updateStock = db.prepare(`
      UPDATE product_variants SET stock = stock - ? WHERE id = ? AND stock >= ?
    `)
    const insertItem = db.prepare(`
      INSERT INTO order_items
        (id, order_id, variant_id, product_id, product_name, color, size,
          customs_details, customs_fee_per_unit, shipping_fee_per_unit,
          unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertMovement = db.prepare(`
      INSERT INTO order_inventory_movements
        (id, order_id, order_item_id, variant_id, quantity_before, quantity_after, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    for (const row of rows) {
      const itemId = randomUUID()
      const lineTotal = row.unitPrice * row.quantity
      if (updateStock.run(row.quantity, row.variantId, row.quantity).changes !== 1) {
        throw new Error('INSUFFICIENT_STOCK')
      }
      insertItem.run(
        itemId,
        id,
        row.variantId,
        row.productId,
        row.productName,
        row.color,
        row.size,
        row.customsDetails,
        row.customsFeePerUnit,
        row.shippingFeePerUnit,
        row.unitPrice,
        row.quantity,
        lineTotal,
      )
      insertMovement.run(
        randomUUID(),
        id,
        itemId,
        row.variantId,
        row.availableStock,
        row.availableStock - row.quantity,
        createdAt,
      )
    }
    db.prepare('DELETE FROM trader_cart_items WHERE trader_id = ?').run(trader.id)
    writeAudit(db, null, 'trader.order.created', 'order', id, {
      traderId: trader.id,
      orderNumber,
      subtotal,
      customsAmount,
      requiresTraderReview: trader.reviewStatus === 'pending',
      deliveryMethod,
      itemCount: rows.length,
    })
    if (trader.reviewStatus === 'pending') {
      notifyTraderReviewTeam(db, id, orderNumber, trader.companyName, createdAt)
    }
    return id
  })
  return transaction.immediate()
}

export function listStaff(db: DatabaseInstance): StaffRecord[] {
  return db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, u.username, u.job_title AS jobTitle,
      u.status, u.role_id AS roleId, r.name AS roleName, u.created_at AS createdAt
    FROM staff_users u
    JOIN roles r ON r.id = u.role_id
    ORDER BY u.created_at DESC
  `).all() as StaffRecord[]
}

export function listRoles(db: DatabaseInstance): RoleRecord[] {
  const roles = db.prepare(`
    SELECT r.id, r.name, r.description, r.is_system AS isSystem,
      r.created_at AS createdAt, COUNT(DISTINCT u.id) AS staffCount
    FROM roles r
    LEFT JOIN staff_users u ON u.role_id = r.id
    GROUP BY r.id
    ORDER BY r.is_system DESC, r.created_at ASC
  `).all() as Omit<RoleRecord, 'permissions'>[]

  const getPermissions = db.prepare(`
    SELECT permission_key AS permissionKey FROM role_permissions WHERE role_id = ?
  `)
  return roles.map((role) => ({
    ...role,
    isSystem: Boolean(role.isSystem),
    permissions: (getPermissions.all(role.id) as { permissionKey: string }[]).map(({ permissionKey }) => permissionKey),
  }))
}

export function createRole(
  db: DatabaseInstance,
  actorId: string,
  input: { name: string; description: string; permissions: string[] },
): string {
  const id = randomUUID()
  const transaction = db.transaction(() => {
    db.prepare('INSERT INTO roles (id, name, description, is_system, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(id, input.name, input.description, new Date().toISOString())
    const addPermission = db.prepare('INSERT INTO role_permissions (role_id, permission_key) VALUES (?, ?)')
    for (const permission of input.permissions) addPermission.run(id, permission)
    writeAudit(db, actorId, 'role.created', 'role', id, { name: input.name, permissions: input.permissions })
  })
  transaction()
  return id
}

export function updateRole(
  db: DatabaseInstance,
  actorId: string,
  roleId: string,
  input: { name: string; description: string; permissions: string[] },
): void {
  const transaction = db.transaction(() => {
    const role = db.prepare('SELECT id FROM roles WHERE id = ?').get(roleId) as { id: string } | undefined
    if (!role) throw new Error('ROLE_NOT_FOUND')
    if (role.id === 'general-manager') throw new Error('SYSTEM_ROLE_LOCKED')

    db.prepare('UPDATE roles SET name = ?, description = ? WHERE id = ?')
      .run(input.name, input.description, roleId)
    db.prepare('DELETE FROM role_permissions WHERE role_id = ?').run(roleId)
    const addPermission = db.prepare('INSERT INTO role_permissions (role_id, permission_key) VALUES (?, ?)')
    for (const permission of input.permissions) addPermission.run(roleId, permission)
    writeAudit(db, actorId, 'role.updated', 'role', roleId, { name: input.name, permissions: input.permissions })
  })
  transaction()
}

export function createStaff(
  db: DatabaseInstance,
  actorId: string,
  input: { fullName: string; email: string; jobTitle: string; roleId: string; passwordHash: string },
): string {
  const role = db.prepare('SELECT id, is_system AS isSystem FROM roles WHERE id = ?').get(input.roleId) as { id: string; isSystem: number } | undefined
  if (!role) throw new Error('ROLE_NOT_FOUND')
  if (role.id === 'general-manager' && role.isSystem) throw new Error('GENERAL_MANAGER_ROLE_LOCKED')

  const id = randomUUID()
  db.prepare(`
    INSERT INTO staff_users (id, full_name, email, job_title, role_id, password_hash, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(id, input.fullName, input.email, input.jobTitle, input.roleId, input.passwordHash, new Date().toISOString())
  writeAudit(db, actorId, 'staff.created', 'staff', id, { roleId: input.roleId })
  return id
}

export function updateStaff(
  db: DatabaseInstance,
  actorId: string,
  staffId: string,
  input: { jobTitle: string; roleId: string },
): void {
  const target = db.prepare('SELECT role_id AS roleId FROM staff_users WHERE id = ?').get(staffId) as { roleId: string } | undefined
  if (!target) throw new Error('STAFF_NOT_FOUND')
  if (target.roleId === 'general-manager') throw new Error('GENERAL_MANAGER_PROTECTED')
  const role = db.prepare('SELECT id FROM roles WHERE id = ? AND id != ?').get(input.roleId, 'general-manager') as { id: string } | undefined
  if (!role) throw new Error('ROLE_NOT_FOUND')

  const transaction = db.transaction(() => {
    db.prepare('UPDATE staff_users SET job_title = ?, role_id = ? WHERE id = ?')
      .run(input.jobTitle, input.roleId, staffId)
    if (target.roleId !== input.roleId) {
      db.prepare('DELETE FROM sessions WHERE staff_id = ?').run(staffId)
    }
    writeAudit(db, actorId, 'staff.updated', 'staff', staffId, {
      jobTitle: input.jobTitle,
      roleId: input.roleId,
    })
  })
  transaction()
}

export function setStaffStatus(
  db: DatabaseInstance,
  actorId: string,
  staffId: string,
  status: 'active' | 'suspended',
): void {
  const target = db.prepare('SELECT role_id AS roleId, status FROM staff_users WHERE id = ?').get(staffId) as { roleId: string; status: string } | undefined
  if (!target) throw new Error('STAFF_NOT_FOUND')
  if (target.roleId === 'general-manager') throw new Error('GENERAL_MANAGER_PROTECTED')
  const transaction = db.transaction(() => {
    db.prepare('UPDATE staff_users SET status = ? WHERE id = ?').run(status, staffId)
    if (status === 'suspended') {
      db.prepare('DELETE FROM sessions WHERE staff_id = ?').run(staffId)
    }
    writeAudit(db, actorId, `staff.${status}`, 'staff', staffId)
  })
  transaction()
}

export function getDatabaseFromEnvironment(): DatabaseInstance {
  const databasePath = process.env.DATABASE_PATH ?? resolve(process.cwd(), 'data', 'dijla.sqlite')
  return createDatabase(databasePath)
}
