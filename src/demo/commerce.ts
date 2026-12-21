// Session-local data for the original manager interface. No network or storage is used.
import { createOrderInvoiceXlsx } from '../../server/invoice'

type Variant = { id: string; color: string; size: string; stock: number }
type Media = { id: string; kind: 'image' | 'video'; contentType: string; size: number }
type Product = {
  id: string; factoryId: string | null; name: string; category: string; description: string; customsDetails: string
  customsFeePerUnit: number; shippingFeePerUnit: number; wholesalePrice: number; minimumOrderQuantity: number
  variants: Variant[]; media: Media[]; createdAt: string
}
type Line = { productName: string; color: string; size: string; customsDetails: string; customsFeePerUnit: number; shippingFeePerUnit: number; customsTotal: number; unitPrice: number; quantity: number; lineTotal: number }
type Payment = { id: string; stage: 'upfront' | 'balance'; amount: number; method: 'cash' | 'bank_transfer' | 'card' | 'other'; reference: string; receivedAt: string }
type DeliveryStatus = 'pending' | 'preparing' | 'in_transit' | 'arrived_in_iraq' | 'ready_for_pickup' | 'delivered'
type Order = {
  id: string; orderNumber: string; traderName: string; companyName: string; traderId: string
  email: string; businessLocation: string; hasBusinessPhoto: false; requiresTraderReview: boolean
  status: 'submitted' | 'confirmed' | 'processing' | 'completed' | 'cancelled'
  deliveryMethod: 'company_pickup' | 'trader_company'; deliveryStatus: DeliveryStatus
  deliveryAddress: string; carrier: string; trackingNumber: string; deliveryNotes: string
  shippingCost: number; deferredPercent: number; shippedAt: string | null; readyForPickupAt: string | null
  arrivedInIraqAt: string | null; deliveredAt: string | null; createdAt: string; payments: Payment[]; items: Line[]
}
type Notification = { id: string; kind: 'order'; orderId: string; orderNumber: string; manufacturingRequestId: null; titleAr: string; titleEn: string; messageAr: string; messageEn: string; createdAt: string; readAt: string | null }
type TraderCartLine = {
  variantId: string; productId: string; productName: string; color: string; size: string
  unitPrice: number; customsDetails: string; customsFeePerUnit: number; shippingFeePerUnit: number
  minimumOrderQuantity: number; quantity: number; availableStock: number; lineTotal: number
}
type TraderManufacturingRequest = {
  id: string; requestNumber: string; traderName: string; companyName: string
  factoryName: string | null
  productName: string; productType: string; brandMode: 'business_name' | 'private_brand'
  brandName: string; quantity: number; specifications: string; traderNotes: string
  status: 'submitted' | 'reviewing' | 'quoted' | 'accepted' | 'in_production' | 'ready' | 'completed' | 'declined' | 'cancelled'
  quoteTotal: number | null; quoteLeadTimeDays: number | null; quoteNotes: string
  quotedAt: string | null; acceptedAt: string | null; completedAt: string | null
  createdAt: string; updatedAt: string
}
type TraderSupportTicket = {
  id: string; ticketNumber: string; subject: string
  status: 'open' | 'in_progress' | 'resolved'; createdAt: string; updatedAt: string
  messages: { id: string; authorType: 'trader' | 'staff'; authorName: string; message: string; createdAt: string }[]
}

let sequence = 1000
const id = (prefix: string) => `demo-${prefix}-${++sequence}`
const now = () => new Date().toISOString()
const day = (offset: number) => new Date(Date.now() - offset * 86400000).toISOString()
const clone = <T>(value: T): T => structuredClone(value)
const mediaFiles = new Map<string, { file: Blob; url?: string }>()

type DemoFactory = { id: string; name: string; location: string; description: string; specialties: string; active: boolean; createdAt: string }
const factories: DemoFactory[] = [
  { id: 'demo-factory-textile', name: 'مصنع دجلة للألبسة', location: 'بغداد', description: 'مصنع جاهز لمنتجات الألبسة بالجملة.', specialties: 'ملابس رجالية، أقمشة', active: true, createdAt: day(20) },
  { id: 'demo-factory-home', name: 'مصنع النخبة للمنزل', location: 'البصرة', description: 'منتجات منزلية مختارة للتجار.', specialties: 'مناشف، مستلزمات منزلية', active: true, createdAt: day(16) },
]
const products: Product[] = [
  { id: 'demo-product-1', factoryId: 'demo-factory-textile', name: 'قميص قطني كلاسيكي', category: 'ملابس رجالية', description: 'قميص قطني مناسب للبيع بالجملة', customsDetails: 'رسوم التخليص لكل قطعة', customsFeePerUnit: 500, shippingFeePerUnit: 350, wholesalePrice: 12500, minimumOrderQuantity: 12, createdAt: day(25), media: [], variants: [{ id: 'demo-variant-1', color: 'أبيض', size: 'M', stock: 180 }, { id: 'demo-variant-2', color: 'أسود', size: 'L', stock: 75 }] },
  { id: 'demo-product-2', factoryId: null, name: 'حقيبة ظهر عملية', category: 'حقائب', description: 'حقيبة يومية متينة', customsDetails: 'رسوم تخليص', customsFeePerUnit: 750, shippingFeePerUnit: 0, wholesalePrice: 19000, minimumOrderQuantity: 6, createdAt: day(18), media: [], variants: [{ id: 'demo-variant-3', color: 'كحلي', size: 'موحد', stock: 48 }, { id: 'demo-variant-4', color: 'رمادي', size: 'موحد', stock: 8 }] },
  { id: 'demo-product-3', factoryId: 'demo-factory-home', name: 'طقم مناشف قطنية', category: 'مستلزمات منزلية', description: 'طقم ناعم للاستخدام اليومي', customsDetails: '', customsFeePerUnit: 300, shippingFeePerUnit: 200, wholesalePrice: 9000, minimumOrderQuantity: 10, createdAt: day(10), media: [], variants: [{ id: 'demo-variant-5', color: 'بيج', size: 'متوسط', stock: 120 }] },
  { id: 'demo-product-4', factoryId: null, name: 'حذاء رياضي يومي', category: 'أحذية', description: 'حذاء خفيف للاستخدام اليومي بخيارات مقاسات متعددة', customsDetails: 'رسوم التخليص لكل زوج', customsFeePerUnit: 1000, shippingFeePerUnit: 0, wholesalePrice: 24500, minimumOrderQuantity: 8, createdAt: day(6), media: [], variants: [{ id: 'demo-variant-6', color: 'أبيض', size: '42', stock: 32 }, { id: 'demo-variant-7', color: 'أسود', size: '43', stock: 26 }] },
  { id: 'demo-product-5', factoryId: null, name: 'مصباح مكتبي LED', category: 'إلكترونيات', description: 'مصباح مكتبي قابل للتعديل مع منفذ USB', customsDetails: 'رسوم التخليص لكل قطعة', customsFeePerUnit: 1250, shippingFeePerUnit: 0, wholesalePrice: 16000, minimumOrderQuantity: 4, createdAt: day(2), media: [], variants: [{ id: 'demo-variant-8', color: 'أبيض', size: 'موحد', stock: 54 }, { id: 'demo-variant-9', color: 'أسود', size: 'موحد', stock: 39 }] },
]
const line = (p: Product, variant: Variant, quantity: number): Line => ({ productName: p.name, color: variant.color, size: variant.size, customsDetails: p.customsDetails, customsFeePerUnit: p.customsFeePerUnit, shippingFeePerUnit: p.shippingFeePerUnit, customsTotal: p.customsFeePerUnit * quantity, unitPrice: p.wholesalePrice, quantity, lineTotal: p.wholesalePrice * quantity })
const orders: Order[] = [
  { id: 'demo-order-1', orderNumber: 'DJ-2026-1001', traderName: 'أحمد علي', companyName: 'شركة الرافدين', traderId: 'demo-trader-1', email: 'ahmed@example.test', businessLocation: 'بغداد', hasBusinessPhoto: false, requiresTraderReview: true, status: 'submitted', deliveryMethod: 'trader_company', deliveryStatus: 'pending', deliveryAddress: 'بغداد، المنصور', carrier: '', trackingNumber: '', deliveryNotes: '', shippingCost: 15000, deferredPercent: 30, shippedAt: null, readyForPickupAt: null, arrivedInIraqAt: null, deliveredAt: null, createdAt: day(1), payments: [], items: [line(products[0], products[0].variants[0], 24), line(products[1], products[1].variants[0], 6)] },
  { id: 'demo-order-2', orderNumber: 'DJ-2026-1002', traderName: 'سارة حسن', companyName: 'أسواق النخيل', traderId: 'demo-trader-2', email: 'sara@example.test', businessLocation: 'البصرة', hasBusinessPhoto: false, requiresTraderReview: false, status: 'submitted', deliveryMethod: 'company_pickup', deliveryStatus: 'pending', deliveryAddress: '', carrier: '', trackingNumber: '', deliveryNotes: '', shippingCost: 0, deferredPercent: 50, shippedAt: null, readyForPickupAt: null, arrivedInIraqAt: null, deliveredAt: null, createdAt: day(3), payments: [], items: [line(products[2], products[2].variants[0], 20)] },
  { id: 'demo-order-3', orderNumber: 'DJ-2026-1003', traderName: 'عمر كريم', companyName: 'متاجر دجلة', traderId: 'demo-trader-3', email: 'omar@example.test', businessLocation: 'أربيل', hasBusinessPhoto: false, requiresTraderReview: false, status: 'processing', deliveryMethod: 'trader_company', deliveryStatus: 'in_transit', deliveryAddress: 'أربيل، شارع تجاري', carrier: 'شركة النقل', trackingNumber: 'DEMO-1432', deliveryNotes: '', shippingCost: 10000, deferredPercent: 30, shippedAt: day(8), readyForPickupAt: null, arrivedInIraqAt: null, deliveredAt: null, createdAt: day(12), payments: [{ id: 'demo-payment-1', stage: 'upfront', amount: 163800, method: 'bank_transfer', reference: 'DEMO-001', receivedAt: day(10) }], items: [line(products[0], products[0].variants[1], 18)] },
]
const notifications: Notification[] = [{ id: 'demo-notification-1', kind: 'order', orderId: orders[0].id, orderNumber: orders[0].orderNumber, manufacturingRequestId: null, titleAr: 'طلب أول من تاجر جديد', titleEn: 'First order from a new trader', messageAr: `الطلب ${orders[0].orderNumber} بانتظار مراجعة التاجر.`, messageEn: `Order ${orders[0].orderNumber} is awaiting trader review.`, createdAt: day(1), readAt: null }]
const traderCart: TraderCartLine[] = []
const traderManufacturingRequests: TraderManufacturingRequest[] = [{
  id: 'demo-manufacturing-quote-1',
  requestNumber: 'MFG-1004',
  traderName: 'أحمد علي',
  companyName: 'شركة الرافدين',
  factoryName: 'مصنع دجلة للألبسة',
  productName: 'أكياس تسوق بعلامة الرافدين',
  productType: 'تغليف',
  brandMode: 'private_brand',
  brandName: 'الرافدين',
  quantity: 1000,
  specifications: 'أكياس متينة قابلة لإعادة الاستخدام مع شعار المتجر.',
  traderNotes: '',
  status: 'quoted',
  quoteTotal: 850000,
  quoteLeadTimeDays: 14,
  quoteNotes: 'يشمل الطباعة والتغليف.',
  quotedAt: day(1),
  acceptedAt: null,
  completedAt: null,
  createdAt: day(3),
  updatedAt: day(1),
}]
const traderSupportTickets: TraderSupportTicket[] = [{
  id: 'demo-support-ticket-1',
  ticketNumber: 'SUP-1003',
  subject: 'استفسار عن التوصيل',
  status: 'open',
  createdAt: day(1),
  updatedAt: day(1),
  messages: [{
    id: 'demo-support-message-1',
    authorType: 'trader',
    authorName: 'أحمد علي',
    message: 'أرغب بمعرفة موعد وصول الطلب إلى بغداد.',
    createdAt: day(1),
  }],
}]
let traderBusinessPhoto: Blob | undefined
let traderBusinessPhotoUrl: string | undefined
let traderOrderSequence = 1004

function object(input: unknown): Record<string, unknown> {
  if (typeof input === 'string') {
    try { input = JSON.parse(input) as unknown } catch { throw new Error('Invalid JSON body') }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid request body')
  return input as Record<string, unknown>
}
function text(value: unknown, field: string, min: number, max: number, fallback?: string): string {
  if (value === undefined && fallback !== undefined) return fallback
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) throw new Error(`Invalid ${field}`)
  return value.trim()
}
function integer(value: unknown, field: string, min: number, max: number, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid ${field}`)
  return value
}
function productInput(body: unknown) {
  let input: Record<string, unknown>
  let files: FormDataEntryValue[] = []
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    files = body.getAll('media')
    input = object(body.get('product'))
  } else input = object(body)
  const factoryId = input.factoryId === undefined || input.factoryId === null || input.factoryId === ''
    ? null
    : text(input.factoryId, 'factoryId', 1, 80)
  if (factoryId && !factories.some((factory) => factory.id === factoryId)) throw new Error('Factory not found')
  return { input, files, fields: {
    factoryId,
    name: text(input.name, 'name', 2, 120), category: text(input.category, 'category', 2, 80),
    description: text(input.description, 'description', 0, 800, ''), customsDetails: text(input.customsDetails, 'customsDetails', 0, 300, ''),
    customsFeePerUnit: integer(input.customsFeePerUnit, 'customsFeePerUnit', 0, 1_000_000_000, 0),
    shippingFeePerUnit: integer(input.shippingFeePerUnit, 'shippingFeePerUnit', 0, 1_000_000_000, 0),
    wholesalePrice: integer(input.wholesalePrice, 'wholesalePrice', 1, 1_000_000_000),
    minimumOrderQuantity: integer(input.minimumOrderQuantity, 'minimumOrderQuantity', 1, 1_000_000),
  } }
}
function validateMediaLimits(existing: Media[], files: Blob[]): void {
  const all = [...existing, ...files.map((file) => ({ kind: file.type.startsWith('image/') ? 'image' : 'video', size: file.size }))]
  if (all.filter(({ kind }) => kind === 'image').length > 3 || all.filter(({ kind }) => kind === 'video').length > 1) throw new Error('Use at most 3 images and 1 video')
  if (all.reduce((total, item) => total + item.size, 0) > 20 * 1024 * 1024) throw new Error('Product media exceeds 20 MB')
}
async function validateFiles(entries: FormDataEntryValue[]): Promise<Blob[]> {
  if (entries.length > 4) throw new Error('Too many media files')
  const files = entries.map((entry) => {
    if (!(entry instanceof Blob) || !['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(entry.type)) throw new Error('Unsupported media type')
    if (entry.size > (entry.type.startsWith('image/') ? 5 : 10) * 1024 * 1024) throw new Error('Media file is too large')
    return entry
  })
  await Promise.all(files.map(async (file) => {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const matches = (offset: number, signature: number[]) => signature.every((byte, index) => bytes[offset + index] === byte)
    const valid = file.type === 'image/jpeg' ? matches(0, [0xff, 0xd8, 0xff])
      : file.type === 'image/png' ? matches(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      : file.type === 'image/webp' ? bytes.length >= 12 && matches(0, [0x52, 0x49, 0x46, 0x46]) && matches(8, [0x57, 0x45, 0x42, 0x50])
      : file.type === 'video/mp4' ? bytes.length >= 12 && matches(4, [0x66, 0x74, 0x79, 0x70])
      : matches(0, [0x1a, 0x45, 0xdf, 0xa3])
    if (!valid) throw new Error('Media content does not match its type')
  }))
  return files
}
function addMedia(product: Product, files: Blob[]): void {
  validateMediaLimits(product.media, files)
  for (const file of files) {
    const media: Media = { id: id('media'), kind: file.type.startsWith('image/') ? 'image' : 'video', contentType: file.type, size: file.size }
    mediaFiles.set(media.id, { file })
    product.media.push(media)
  }
}
function variantInput(input: unknown, initialStock: boolean): Variant {
  const data = object(input)
  return { id: id('variant'), color: text(data.color, 'color', 1, 60), size: text(data.size, 'size', 1, 60), stock: initialStock ? integer(data.stock, 'stock', 0, 10_000_000, 0) : 0 }
}
function ensureUnique(variants: Variant[]) {
  const keys = variants.map(({ color, size }) => `${color.toLocaleLowerCase()}\0${size.toLocaleLowerCase()}`)
  if (new Set(keys).size !== keys.length) throw new Error('Duplicate product variant')
}
function productById(productId: string) {
  const product = products.find((item) => item.id === productId)
  if (!product) throw new Error('Product not found')
  return product
}
function orderById(orderId: string) {
  const order = orders.find((item) => item.id === orderId)
  if (!order) throw new Error('Order not found')
  return order
}
function productView(product: Product) {
  return {
    ...clone(product),
    factoryName: product.factoryId ? factories.find(({ id }) => id === product.factoryId)?.name ?? null : null,
    totalStock: product.variants.reduce((sum, item) => sum + item.stock, 0),
  }
}
function factoryView(factory: DemoFactory) {
  return { ...clone(factory), productCount: products.filter(({ factoryId }) => factoryId === factory.id).length }
}
function orderView(order: Order) {
  const subtotal = order.items.reduce((sum, item) => sum + item.lineTotal, 0)
  const customsAmount = order.items.reduce((sum, item) => sum + item.customsTotal, 0)
  const productShippingAmount = order.items.reduce((sum, item) => sum + item.shippingFeePerUnit * item.quantity, 0)
  const totalAmount = subtotal + customsAmount + productShippingAmount + order.shippingCost
  const upfrontPercent = 100 - order.deferredPercent
  const upfrontAmount = Math.round((subtotal + customsAmount + productShippingAmount) * upfrontPercent / 100)
  const amountReceived = order.payments.reduce((sum, payment) => sum + payment.amount, 0)
  const remainingAmount = totalAmount - amountReceived
  return { ...clone(order), subtotal, customsAmount, productShippingAmount, totalAmount, upfrontPercent, upfrontAmount,
    balanceAmount: totalAmount - upfrontAmount, amountReceived, remainingAmount, upfrontPaymentRequired: upfrontAmount > 0,
    upfrontPaid: order.payments.some(({ stage }) => stage === 'upfront'), balancePaid: order.payments.some(({ stage }) => stage === 'balance'), handoverPaymentComplete: remainingAmount === 0 }
}
function notify(order: Order, titleAr: string, titleEn: string) {
  notifications.unshift({ id: id('notification'), kind: 'order', orderId: order.id, orderNumber: order.orderNumber, manufacturingRequestId: null, titleAr, titleEn, messageAr: `${titleAr}: ${order.orderNumber}`, messageEn: `${titleEn}: ${order.orderNumber}`, createdAt: now(), readAt: null })
}

export function getCommerceDemoSnapshot() {
  return { products: products.map(productView), orders: orders.map(orderView) }
}

export function listCommerceDemoFactories(activeOnly = false) {
  return factories.filter((factory) => !activeOnly || factory.active).map(factoryView)
}

export function createCommerceDemoFactory(input: unknown) {
  const data = object(input)
  const factory: DemoFactory = {
    id: id('factory'),
    name: text(data.name, 'name', 2, 120),
    location: text(data.location, 'location', 0, 200, ''),
    description: text(data.description, 'description', 0, 1000, ''),
    specialties: text(data.specialties, 'specialties', 0, 500, ''),
    active: data.active === undefined ? true : data.active === true,
    createdAt: now(),
  }
  factories.push(factory)
  return factoryView(factory)
}

export function updateCommerceDemoFactory(factoryId: string, input: unknown) {
  const factory = factories.find(({ id }) => id === factoryId)
  if (!factory) throw new Error('Factory not found')
  const data = object(input)
  factory.name = text(data.name, 'name', 2, 120)
  factory.location = text(data.location, 'location', 0, 200, '')
  factory.description = text(data.description, 'description', 0, 1000, '')
  factory.specialties = text(data.specialties, 'specialties', 0, 500, '')
  if (typeof data.active !== 'boolean') throw new Error('Invalid active')
  factory.active = data.active
  return factoryView(factory)
}

export function approveCommerceDemoTrader(traderId: string): void {
  for (const order of orders) {
    if (order.traderId === traderId) order.requiresTraderReview = false
  }
}

export function getDemoProductMediaUrl(productId: string, mediaId: string): string {
  const product = productById(productId)
  const entry = product.media.some((media) => media.id === mediaId) ? mediaFiles.get(mediaId) : undefined
  if (!entry) throw new Error('Product media not found')
  entry.url ??= URL.createObjectURL(entry.file)
  return entry.url
}

export function getDemoInvoice(orderId: string): Uint8Array {
  return createOrderInvoiceXlsx(orderView(orderById(orderId)))
}

export function getDemoBusinessPhotoUrl(): string {
  if (traderBusinessPhoto) {
    traderBusinessPhotoUrl ??= URL.createObjectURL(traderBusinessPhoto)
    return traderBusinessPhotoUrl
  }
  return 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"%3E%3Crect width="320" height="180" fill="%23202d27"/%3E%3Cpath d="M55 145V75l105-48 105 48v70h-72v-48h-66v48z" fill="%2387ddb7"/%3E%3C/svg%3E'
}

function traderCartView(): TraderCartLine[] {
  return clone(traderCart)
}

function traderOrderViews() {
  return orders.filter(({ traderId }) => traderId === 'demo-trader-1').map(orderView)
}

function traderManufacturingRequest(body: unknown): TraderManufacturingRequest {
  const input = object(body)
  const brandMode = text(input.brandMode, 'brandMode', 1, 30)
  if (brandMode !== 'business_name' && brandMode !== 'private_brand') throw new Error('Invalid brandMode')
  const createdAt = now()
  return {
    id: id('manufacturing'),
    requestNumber: `MFG-${String(traderManufacturingRequests.length + 1004).padStart(4, '0')}`,
    traderName: 'أحمد علي',
    companyName: 'شركة الرافدين',
    factoryName: null,
    productName: text(input.productName, 'productName', 2, 120),
    productType: text(input.productType, 'productType', 2, 80),
    brandMode,
    brandName: brandMode === 'business_name' ? 'شركة الرافدين' : text(input.brandName, 'brandName', 2, 120),
    quantity: integer(input.quantity, 'quantity', 1, 10_000_000),
    specifications: text(input.specifications, 'specifications', 10, 1000),
    traderNotes: text(input.traderNotes, 'traderNotes', 0, 800, ''),
    status: 'submitted',
    quoteTotal: null,
    quoteLeadTimeDays: null,
    quoteNotes: '',
    quotedAt: null,
    acceptedAt: null,
    completedAt: null,
    createdAt,
    updatedAt: createdAt,
  }
}

function traderTicketView(ticket: TraderSupportTicket): TraderSupportTicket {
  return clone(ticket)
}

export function handleTraderCommerceDemo(path: string, method: string, body: unknown): unknown {
  const verb = method.toUpperCase()
  const pathname = path.split('?')[0]

  if (pathname === '/api/trader-auth/me' && verb === 'GET') {
    return { trader: demoTraderProfile() }
  }
  if (pathname === '/api/trader-auth/catalog' && verb === 'GET') {
    return { products: products.filter(({ factoryId }) => !factoryId || factories.some((factory) => factory.id === factoryId && factory.active)).map(productView) }
  }
  if (pathname === '/api/trader-auth/factories' && verb === 'GET') {
    return { factories: listCommerceDemoFactories(true) }
  }
  const factoryQuoteMatch = pathname.match(/^\/api\/trader-auth\/factories\/([^/]+)\/quotes$/)
  if (factoryQuoteMatch && verb === 'POST') {
    const factory = factories.find(({ id: factoryId, active }) => factoryId === factoryQuoteMatch[1] && active)
    const input = object(body)
    const productId = text(input.productId, 'productId', 1, 80)
    const product = products.find(({ id, factoryId }) => id === productId && factoryId === factory?.id)
    if (!factory || !product) throw new Error('Factory offering not found')
    const quantity = integer(input.quantity, 'quantity', product.minimumOrderQuantity, 10_000_000)
    const createdAt = now()
    const request: TraderManufacturingRequest = {
      id: id('factory-quote'),
      requestNumber: `MFG-${String(traderManufacturingRequests.length + 1005).padStart(4, '0')}`,
      traderName: 'أحمد علي',
      companyName: 'شركة الرافدين',
      factoryName: factory.name,
      productName: product.name,
      productType: product.category,
      brandMode: 'business_name',
      brandName: 'شركة الرافدين',
      quantity,
      specifications: product.description || `طلب عرض سعر للمنتج ${product.name}`,
      traderNotes: '',
      status: 'submitted',
      quoteTotal: null,
      quoteLeadTimeDays: null,
      quoteNotes: '',
      quotedAt: null,
      acceptedAt: null,
      completedAt: null,
      createdAt,
      updatedAt: createdAt,
    }
    traderManufacturingRequests.unshift(request)
    return { request: clone(request) }
  }
  if (pathname === '/api/trader-auth/cart' && verb === 'GET') {
    return { items: traderCartView() }
  }
  const cartMatch = pathname.match(/^\/api\/trader-auth\/cart\/items\/([^/]+)$/)
  if (cartMatch && (verb === 'PUT' || verb === 'DELETE')) {
    const variantId = cartMatch[1]
    const index = traderCart.findIndex((item) => item.variantId === variantId)
    if (verb === 'DELETE') {
      if (index >= 0) traderCart.splice(index, 1)
      return { items: traderCartView() }
    }
    const quantity = integer(object(body).quantity, 'quantity', 1, 10_000_000)
    const product = products.find(({ variants }) => variants.some((variant) => variant.id === variantId))
    const variant = product?.variants.find(({ id: variantKey }) => variantKey === variantId)
    if (!product || !variant) throw new Error('Product variant not found')
    if (quantity > variant.stock) throw new Error('Requested quantity exceeds available stock')
    const line: TraderCartLine = {
      variantId,
      productId: product.id,
      productName: product.name,
      color: variant.color,
      size: variant.size,
      unitPrice: product.wholesalePrice,
      customsDetails: product.customsDetails,
      customsFeePerUnit: product.customsFeePerUnit,
      shippingFeePerUnit: product.shippingFeePerUnit,
      minimumOrderQuantity: product.minimumOrderQuantity,
      quantity,
      availableStock: variant.stock,
      lineTotal: product.wholesalePrice * quantity,
    }
    if (index < 0) traderCart.push(line)
    else traderCart[index] = line
    return { items: traderCartView() }
  }
  if (pathname === '/api/trader-auth/orders' && verb === 'GET') {
    return { orders: traderOrderViews() }
  }
  if (pathname === '/api/trader-auth/orders' && verb === 'POST') {
    if (!traderCart.length) throw new Error('Add products to your cart first')
    const input = object(body)
    const deliveryMethod = text(input.deliveryMethod, 'deliveryMethod', 1, 30)
    if (deliveryMethod !== 'company_pickup' && deliveryMethod !== 'trader_company') throw new Error('Invalid delivery method')
    const deliveryAddress = deliveryMethod === 'trader_company'
      ? text(input.deliveryAddress, 'deliveryAddress', 5, 300)
      : ''
    const productTotals = new Map<string, number>()
    for (const item of traderCart) productTotals.set(item.productId, (productTotals.get(item.productId) ?? 0) + item.quantity)
    for (const [productId, quantity] of productTotals) {
      if (quantity < productById(productId).minimumOrderQuantity) throw new Error('Minimum order quantity not met')
    }
    for (const item of traderCart) {
      const variant = productById(item.productId).variants.find(({ id: variantId }) => variantId === item.variantId)
      if (!variant || item.quantity > variant.stock) throw new Error('Insufficient stock')
    }
    const items = traderCart.map((item) => line(
      productById(item.productId),
      productById(item.productId).variants.find(({ id: variantId }) => variantId === item.variantId)!,
      item.quantity,
    ))
    for (const item of traderCart) {
      const variant = productById(item.productId).variants.find(({ id: variantId }) => variantId === item.variantId)!
      variant.stock -= item.quantity
    }
    const order: Order = {
      id: id('trader-order'),
      orderNumber: `DJ-2026-${traderOrderSequence++}`,
      traderName: 'أحمد علي',
      companyName: 'شركة الرافدين',
      traderId: 'demo-trader-1',
      email: 'ahmed@example.test',
      businessLocation: 'بغداد، المنصور',
      hasBusinessPhoto: false,
      requiresTraderReview: true,
      status: 'submitted',
      deliveryMethod,
      deliveryStatus: 'pending',
      deliveryAddress,
      carrier: '',
      trackingNumber: '',
      deliveryNotes: '',
      shippingCost: deliveryMethod === 'trader_company' ? 15000 : 0,
      deferredPercent: 30,
      shippedAt: null,
      readyForPickupAt: null,
      arrivedInIraqAt: null,
      deliveredAt: null,
      createdAt: now(),
      payments: [],
      items,
    }
    orders.unshift(order)
    traderCart.splice(0, traderCart.length)
    notify(order, 'طلب تجريبي جديد من تاجر', 'New demo trader order')
    return { order: orderView(order) }
  }
  if (pathname === '/api/trader-auth/manufacturing/requests' && verb === 'GET') {
    return { requests: clone(traderManufacturingRequests) }
  }
  if (pathname === '/api/trader-auth/manufacturing/requests' && verb === 'POST') {
    const request = traderManufacturingRequest(body)
    traderManufacturingRequests.unshift(request)
    return { request: clone(request) }
  }
  const manufacturingMatch = pathname.match(/^\/api\/trader-auth\/manufacturing\/requests\/([^/]+)\/decision$/)
  if (manufacturingMatch && verb === 'PATCH') {
    const request = traderManufacturingRequests.find(({ id: requestId }) => requestId === manufacturingMatch[1])
    if (!request) throw new Error('Manufacturing request not found')
    const decision = text(object(body).decision, 'decision', 1, 20)
    if (decision === 'cancel' && ['submitted', 'reviewing'].includes(request.status)) request.status = 'cancelled'
    else if (decision === 'accept' && request.status === 'quoted') {
      request.status = 'accepted'
      request.acceptedAt = now()
    } else if (decision === 'decline' && request.status === 'quoted') request.status = 'declined'
    else throw new Error('This manufacturing decision is not allowed')
    request.updatedAt = now()
    return { request: clone(request) }
  }
  if (pathname === '/api/trader-auth/support/tickets' && verb === 'GET') {
    return { tickets: traderSupportTickets.map(traderTicketView) }
  }
  if (pathname === '/api/trader-auth/support/tickets' && verb === 'POST') {
    const input = object(body)
    const createdAt = now()
    const ticket: TraderSupportTicket = {
      id: id('ticket'),
      ticketNumber: `SUP-${String(traderSupportTickets.length + 1003).padStart(4, '0')}`,
      subject: text(input.subject, 'subject', 3, 120),
      status: 'open',
      createdAt,
      updatedAt: createdAt,
      messages: [{ id: id('message'), authorType: 'trader', authorName: 'أحمد علي', message: text(input.message, 'message', 10, 2000), createdAt }],
    }
    traderSupportTickets.unshift(ticket)
    return { ticket: traderTicketView(ticket) }
  }
  const ticketMatch = pathname.match(/^\/api\/trader-auth\/support\/tickets\/([^/]+)\/messages$/)
  if (ticketMatch && verb === 'POST') {
    const ticket = traderSupportTickets.find(({ id: ticketId }) => ticketId === ticketMatch[1])
    if (!ticket) throw new Error('Support ticket not found')
    if (ticket.status === 'resolved') throw new Error('This support ticket is resolved')
    const createdAt = now()
    ticket.messages.push({
      id: id('message'),
      authorType: 'trader',
      authorName: 'أحمد علي',
      message: text(object(body).message, 'message', 1, 2000),
      createdAt,
    })
    ticket.updatedAt = createdAt
    return { ticket: traderTicketView(ticket) }
  }
  if (pathname === '/api/trader-auth/business-profile' && verb === 'PUT') {
    if (!(body instanceof FormData)) throw new Error('Invalid business profile')
    const businessLocation = text(body.get('businessLocation'), 'businessLocation', 5, 300)
    const photo = body.get('businessPhoto')
    if (photo !== null && !(photo instanceof Blob)) throw new Error('Invalid business photo')
    if (photo instanceof Blob) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) || photo.size > 5 * 1024 * 1024) throw new Error('Invalid business photo')
      if (traderBusinessPhotoUrl) URL.revokeObjectURL(traderBusinessPhotoUrl)
      traderBusinessPhoto = photo
      traderBusinessPhotoUrl = undefined
    }
    return {
      trader: {
        ...demoTraderProfile(),
        businessLocation,
        hasBusinessPhoto: Boolean(traderBusinessPhoto) || demoTraderProfile().hasBusinessPhoto,
      },
    }
  }
  return undefined
}

function demoTraderProfile() {
  return {
    id: 'demo-trader-1',
    fullName: 'أحمد علي',
    email: 'ahmed@example.test',
    phone: '07701234567',
    companyName: 'شركة الرافدين',
    businessLocation: 'بغداد، المنصور',
    hasBusinessPhoto: true,
    deferredPercent: 30,
    reviewStatus: 'pending' as const,
    createdAt: day(8),
  }
}

export function handleCommerceDemo(path: string, method: string, body: unknown): unknown {
  const verb = method.toUpperCase()
  const pathname = path.split('?')[0]
  if (pathname === '/api/products' && verb === 'GET') return { products: products.map(productView) }
  if (pathname === '/api/orders' && verb === 'GET') return { orders: orders.map(orderView) }
  if (pathname === '/api/notifications' && verb === 'GET') return { notifications: clone(notifications.slice(0, 50)) }
  if (pathname === '/api/products' && verb === 'POST') {
    const { input, fields, files } = productInput(body)
    if (!Array.isArray(input.variants) || input.variants.length < 1 || input.variants.length > 100) throw new Error('Invalid variants')
    const variants = input.variants.map((item) => variantInput(item, true))
    ensureUnique(variants)
    const product: Product = { id: id('product'), ...fields, variants, media: [], createdAt: now() }
    const save = (uploads: Blob[]) => {
      addMedia(product, uploads)
      products.unshift(product)
      return { product: productView(product) }
    }
    return files.length ? validateFiles(files).then(save) : save([])
  }
  const productMatch = pathname.match(/^\/api\/products\/([^/]+)(?:\/(variants|media)(?:\/([^/]+))?)?$/)
  if (productMatch) {
    const [, productId, action, mediaId] = productMatch
    if (!action && verb === 'PATCH') {
      const product = productById(productId)
      const { fields, files } = productInput(body)
      const save = (uploads: Blob[]) => {
        addMedia(product, uploads)
        Object.assign(product, fields)
        return { product: productView(product) }
      }
      return files.length ? validateFiles(files).then(save) : save([])
    }
    if (action === 'variants' && !mediaId && verb === 'POST') {
      const product = productById(productId)
      const variant = variantInput(body, false)
      ensureUnique([...product.variants, variant])
      product.variants.push(variant)
      return { variantId: variant.id }
    }
    if (action === 'media' && mediaId && verb === 'DELETE') {
      const product = productById(productId)
      const index = product.media.findIndex((media) => media.id === mediaId)
      if (index < 0) throw new Error('Product media not found')
      const entry = mediaFiles.get(mediaId)
      if (entry?.url) URL.revokeObjectURL(entry.url)
      mediaFiles.delete(mediaId)
      product.media.splice(index, 1)
      return null
    }
    throw new Error('Unsupported product action')
  }
  if (pathname === '/api/inventory/adjustments' && verb === 'POST') {
    const data = object(body)
    const variantId = text(data.variantId, 'variantId', 1, 36)
    const delta = integer(data.delta, 'delta', -10_000_000, 10_000_000)
    text(data.reason, 'reason', 2, 160)
    if (!delta) throw new Error('Stock adjustment must not be zero')
    const variant = products.flatMap((product) => product.variants).find((item) => item.id === variantId)
    if (!variant) throw new Error('Product variant not found')
    const stockBefore = variant.stock
    const stockAfter = stockBefore + delta
    if (stockAfter < 0 || !Number.isSafeInteger(stockAfter)) throw new Error('Insufficient stock or stock out of range')
    variant.stock = stockAfter
    return { adjustment: { stockBefore, stockAfter } }
  }
  const notificationMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/)
  if (notificationMatch) {
    if (verb !== 'PATCH') throw new Error('Unsupported notification action')
    const notification = notifications.find((item) => item.id === notificationMatch[1])
    if (!notification) throw new Error('Notification not found')
    notification.readAt ??= now()
    return null
  }
  const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)\/(payments|payment-terms|delivery|arrival|invoice\.xlsx)$/)
  if (orderMatch) {
    const [, orderId, action] = orderMatch
    const order = orderById(orderId)
    const current = orderView(order)
    if (action === 'invoice.xlsx' && verb === 'GET') return getDemoInvoice(orderId)
    if (action === 'payment-terms' && verb === 'PATCH') {
      const deferredPercent = integer(object(body).deferredPercent, 'deferredPercent', 0, 100)
      if (order.status === 'cancelled' || order.status === 'completed' || order.deliveryStatus !== 'pending' || order.payments.length) throw new Error('Payment terms are locked')
      order.deferredPercent = deferredPercent
      return { updated: true, deferredPercent }
    }
    if (action === 'payments' && verb === 'POST') {
      const data = object(body)
      const stage = text(data.stage, 'stage', 1, 20)
      const paymentMethod = text(data.method, 'method', 1, 20, 'cash')
      const reference = text(data.reference, 'reference', 0, 120, '')
      if (stage !== 'upfront' && stage !== 'balance') throw new Error('Invalid payment stage')
      if (paymentMethod !== 'cash' && paymentMethod !== 'bank_transfer' && paymentMethod !== 'card' && paymentMethod !== 'other') throw new Error('Invalid payment method')
      if (order.status === 'cancelled' || order.status === 'completed') throw new Error('Order is not payable')
      if (stage === 'upfront' && !['pending', 'preparing'].includes(order.deliveryStatus)) throw new Error('Initial payment is closed')
      if (stage === 'balance' && order.deliveryStatus !== (order.deliveryMethod === 'company_pickup' ? 'ready_for_pickup' : 'arrived_in_iraq')) throw new Error('Balance is not due yet')
      if (order.payments.some((payment) => payment.stage === stage)) throw new Error('Payment already recorded')
      const amount = stage === 'upfront' ? current.upfrontAmount : current.balanceAmount
      if (amount <= 0) throw new Error('No payment is due')
      order.payments.push({ id: id('payment'), stage, amount, method: paymentMethod, reference, receivedAt: now() })
      return { saved: true, orderId }
    }
    if (action === 'arrival' && verb === 'POST') {
      if (order.status === 'cancelled' || order.status === 'completed' || order.deliveryMethod !== 'trader_company' || order.deliveryStatus !== 'in_transit') throw new Error('Order is not in transit')
      if (current.upfrontPaymentRequired && !current.upfrontPaid) throw new Error('Initial payment is required')
      order.arrivedInIraqAt = now()
      order.deliveryStatus = 'arrived_in_iraq'
      notify(order, 'وصل الطلب إلى العراق', 'Order arrived in Iraq')
      return { arrived: true, orderId }
    }
    if (action === 'delivery' && verb === 'PATCH') {
      const data = object(body)
      if (order.status === 'cancelled' || order.status === 'completed' || order.deliveryStatus === 'delivered') throw new Error('Delivery is locked')
      const allowed = ['status', 'deliveryAddress', 'carrier', 'trackingNumber', 'deliveryNotes', 'shippingCost']
      if (!allowed.some((key) => data[key] !== undefined)) throw new Error('No delivery details supplied')
      const deliveryAddress = data.deliveryAddress === undefined ? order.deliveryAddress : text(data.deliveryAddress, 'deliveryAddress', 0, 300)
      const carrier = data.carrier === undefined ? order.carrier : text(data.carrier, 'carrier', 0, 120)
      const trackingNumber = data.trackingNumber === undefined ? order.trackingNumber : text(data.trackingNumber, 'trackingNumber', 0, 120)
      const deliveryNotes = data.deliveryNotes === undefined ? order.deliveryNotes : text(data.deliveryNotes, 'deliveryNotes', 0, 500)
      const shippingCost = data.shippingCost === undefined ? order.shippingCost : integer(data.shippingCost, 'shippingCost', 0, 1_000_000_000)
      if (order.deliveryMethod === 'company_pickup' && shippingCost > 0) throw new Error('Pickup cannot have a delivery fee')
      if (current.balancePaid && shippingCost !== order.shippingCost) throw new Error('Delivery fee is locked')
      if (!Number.isSafeInteger(current.subtotal + current.customsAmount + shippingCost)) throw new Error('Order total out of range')
      const status = data.status === undefined ? undefined : text(data.status, 'status', 1, 30)
      if (status) {
        const valid = (order.deliveryStatus === 'pending' && status === 'preparing') || (order.deliveryStatus === 'preparing' && ((order.deliveryMethod === 'trader_company' && status === 'in_transit') || (order.deliveryMethod === 'company_pickup' && status === 'ready_for_pickup'))) || (['arrived_in_iraq', 'ready_for_pickup'].includes(order.deliveryStatus) && status === 'delivered')
        if (!valid) throw new Error('Invalid delivery transition')
        if ((status === 'in_transit' || status === 'ready_for_pickup') && current.upfrontPaymentRequired && !current.upfrontPaid) throw new Error('Initial payment is required')
        if (status === 'in_transit' && deliveryAddress.length < 5) throw new Error('Delivery address is required')
        if (status === 'delivered' && current.remainingAmount + shippingCost - order.shippingCost > 0) throw new Error('Balance payment is required')
      }
      Object.assign(order, { deliveryAddress, carrier, trackingNumber, deliveryNotes, shippingCost })
      if (status === 'preparing' || status === 'in_transit' || status === 'ready_for_pickup' || status === 'delivered') {
        order.deliveryStatus = status
        order.status = status === 'delivered' ? 'completed' : 'processing'
        if (status === 'in_transit') order.shippedAt = now()
        if (status === 'ready_for_pickup') { order.readyForPickupAt = now(); notify(order, 'الطلب جاهز للاستلام', 'Order ready for pickup') }
        if (status === 'delivered') order.deliveredAt = now()
      }
      return { updated: true, orderId }
    }
    throw new Error('Unsupported order action')
  }
  // Recognized collections must not accidentally fall through to a network request on unsupported methods.
  if (['/api/products', '/api/orders', '/api/notifications', '/api/inventory/adjustments'].includes(pathname)) throw new Error('Unsupported commerce action')
  return undefined
}
