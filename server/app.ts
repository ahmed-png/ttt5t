import bcrypt from 'bcryptjs'
import cookieParser from 'cookie-parser'
import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import multer from 'multer'
import { z } from 'zod'
import {
  createAdministrator,
  createRole,
  createSession,
  createStaff,
  createTrader,
  createTraderOrder,
  deleteProductMedia,
  createSupportTicket,
  createManufacturingRequest,
  decideManufacturingQuote,
  addSupportTicketMessage,
  approveTrader,
  createTraderSession,
  addProductVariant,
  adjustInventory,
  createProduct,
  createFactory,
  createFactoryQuoteRequest,
  getAdminOrder,
  getProductMedia,
  getTraderBySession,
  getTraderBusinessPhoto,
  getBusinessReport,
  getTraderOrder,
  getSessionUser,
  hasPermission,
  hashSessionToken,
  listRoles,
  listTraders,
  listSupportTickets,
  listTraderSupportTickets,
  listStaffNotifications,
  listStaff,
  listProducts,
  listFactories,
  listAdminOrders,
  listAllManufacturingRequests,
  listTraderCart,
  listTraderCatalog,
  listTraderOrders,
  listTraderManufacturingRequests,
  removeTraderCartItem,
  permissionCatalog,
  markOrderArrivedInIraq,
  markStaffNotificationRead,
  recordOrderPayment,
  setTraderCartItem,
  updateTraderBusinessProfile,
  setStaffStatus,
  updateAccountPassword,
  updateAccountProfile,
  updateOrderDelivery,
  updateManufacturingRequest,
  updateOrderPaymentTerms,
  updateProduct,
  updateFactory,
  updateStaff,
  updateRole,
  verifyPassword,
  verifyTraderPassword,
  writeAudit,
} from './db.js'
import type {
  ProductMediaContentType,
  ProductMediaInput,
  ProductMediaKind,
  SessionUser,
  TraderAccount,
} from './db.js'
import type { Database as DatabaseInstance } from 'better-sqlite3'
import { createOrderInvoiceXlsx } from './invoice.js'

type AppConfig = {
  allowedOrigins?: string[]
  sessionTtlHours?: number
  trustProxyHops?: number
  secureCookies?: boolean
  bootstrapAdmin?: { fullName: string; username: string; email: string }
}

type RequestWithUser = Request & { user?: SessionUser }
type RequestWithTrader = Request & { trader?: TraderAccount }

const setupSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/),
  password: z.string().min(12).max(72),
})

const productMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 4,
    fields: 1,
    fieldSize: 256 * 1024,
    parts: 5,
  },
  fileFilter: (_req, file, callback) => {
    const acceptedTypes = new Set([
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
    ])
    if (!acceptedTypes.has(file.mimetype)) {
      callback(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname))
      return
    }
    callback(null, true)
  },
})

const parseProductMedia: RequestHandler = (req, res, next) => {
  productMediaUpload.array('media', 4)(req, res, (error: unknown) => {
    if (!error) {
      next()
      return
    }
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      res.status(tooLarge ? 413 : 400).json({
        error: tooLarge ? 'PRODUCT_MEDIA_TOO_LARGE' : 'INVALID_PRODUCT_MEDIA',
        message: tooLarge
          ? 'حجم الملف الواحد يجب ألا يتجاوز 10 ميغابايت.'
          : 'تعذر استقبال الصور أو الفيديو. أرفق حتى 3 صور وفيديو واحد بصيغ مدعومة.',
      })
      return
    }
    next(error)
  })
}

function getProductMediaContentType(
  file: Express.Multer.File,
): { kind: ProductMediaKind; contentType: ProductMediaContentType } | undefined {
  const buffer = file.buffer
  const isJpeg = file.mimetype === 'image/jpeg'
    && buffer.length >= 3
    && buffer[0] === 0xff
    && buffer[1] === 0xd8
    && buffer[2] === 0xff
  const isPng = file.mimetype === 'image/png'
    && buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const isWebp = file.mimetype === 'image/webp'
    && buffer.length >= 12
    && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP'
  const isMp4 = file.mimetype === 'video/mp4'
    && buffer.length >= 12
    && buffer.toString('ascii', 4, 8) === 'ftyp'
  const isWebm = file.mimetype === 'video/webm'
    && buffer.length >= 4
    && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))
  if (isJpeg) return { kind: 'image', contentType: 'image/jpeg' }
  if (isPng) return { kind: 'image', contentType: 'image/png' }
  if (isWebp) return { kind: 'image', contentType: 'image/webp' }
  if (isMp4) return { kind: 'video', contentType: 'video/mp4' }
  if (isWebm) return { kind: 'video', contentType: 'video/webm' }
  return undefined
}

function getProductUploadFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : []
}

function parseProductMediaFiles(
  req: Request,
  res: Response,
): ProductMediaInput[] | undefined {
  const files = getProductUploadFiles(req)
  const media: ProductMediaInput[] = []
  let totalSize = 0
  for (const file of files) {
    const validated = getProductMediaContentType(file)
    if (!validated) {
      res.status(400).json({
        error: 'INVALID_PRODUCT_MEDIA_TYPE',
        message: 'نوع الملف لا يطابق محتواه. استخدم JPG أو PNG أو WebP أو MP4 أو WebM.',
      })
      return undefined
    }
    if (validated.kind === 'image' && file.size > 5 * 1024 * 1024) {
      res.status(413).json({
        error: 'PRODUCT_IMAGE_TOO_LARGE',
        message: 'يجب ألا يتجاوز حجم الصورة 5 ميغابايت.',
      })
      return undefined
    }
    totalSize += file.size
    media.push({ ...validated, data: file.buffer })
  }
  if (totalSize > 20 * 1024 * 1024) {
    res.status(413).json({
      error: 'PRODUCT_MEDIA_TOTAL_TOO_LARGE',
      message: 'مجموع أحجام وسائط المنتج يجب ألا يتجاوز 20 ميغابايت.',
    })
    return undefined
  }
  if (media.filter(({ kind }) => kind === 'image').length > 3
    || media.filter(({ kind }) => kind === 'video').length > 1) {
    res.status(400).json({
      error: 'PRODUCT_MEDIA_LIMIT_EXCEEDED',
      message: 'يمكن إضافة 3 صور وفيديو واحد كحد أقصى لكل منتج.',
    })
    return undefined
  }
  return media
}

function parseProductPayload(req: Request, res: Response): unknown {
  const body = req.body as { product?: unknown } | undefined
  if (typeof body?.product !== 'string') return req.body
  try {
    return JSON.parse(body.product) as unknown
  } catch {
    res.status(400).json({
      error: 'INVALID_PRODUCT_PAYLOAD',
      message: 'تعذر قراءة بيانات المنتج.',
    })
    return undefined
  }
}

function sendProductMedia(
  req: Request,
  res: Response,
  media: ProductMediaInput,
): void {
  const { data, contentType } = media
  const headers = {
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'Content-Disposition': 'inline; filename="product-media"',
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  }
  const range = req.headers.range
  if (!range) {
    res.status(200).set({ ...headers, 'Content-Length': String(data.length) }).send(data)
    return
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2]) || data.length === 0) {
    res.status(416).set('Content-Range', `bytes */${data.length}`).end()
    return
  }
  const suffixLength = match[1] ? undefined : Number(match[2])
  const start = match[1] ? Number(match[1]) : Math.max(data.length - (suffixLength ?? 0), 0)
  const end = match[1]
    ? (match[2] ? Math.min(Number(match[2]), data.length - 1) : data.length - 1)
    : data.length - 1
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
    || (suffixLength !== undefined && (!Number.isSafeInteger(suffixLength) || suffixLength <= 0))
    || start >= data.length || end < start) {
    res.status(416).set('Content-Range', `bytes */${data.length}`).end()
    return
  }
  const chunk = data.subarray(start, end + 1)
  res.status(206).set({
    ...headers,
    'Content-Length': String(chunk.length),
    'Content-Range': `bytes ${start}-${end}/${data.length}`,
  }).send(chunk)
}

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/),
})

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().min(12).max(72),
})

const bootstrapSetupSchema = z.object({
  password: z.string().min(12).max(72),
})

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254).optional(),
  email: z.string().trim().email().max(254).optional(),
  password: z.string().min(1).max(72),
}).refine((value) => Boolean(value.identifier || value.email), 'بيانات الدخول مطلوبة.')

const traderRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(24),
  companyName: z.string().trim().min(2).max(120),
  businessLocation: z.string().trim().min(5).max(300),
  password: z.string().min(12).max(72),
})

const traderBusinessProfileSchema = z.object({
  businessLocation: z.string().trim().min(5).max(300),
})

const traderLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
})

const traderCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(10_000_000),
})

const traderOrderSchema = z.object({
  deliveryMethod: z.enum(['company_pickup', 'trader_company']),
  deliveryAddress: z.string().trim().max(300).default(''),
}).refine(
  ({ deliveryMethod, deliveryAddress }) => deliveryMethod === 'company_pickup' || deliveryAddress.length >= 5,
  { message: 'أدخل عنوان التوصيل بالتفصيل.', path: ['deliveryAddress'] },
)

const orderPaymentSchema = z.object({
  stage: z.enum(['upfront', 'balance']),
  method: z.enum(['cash', 'bank_transfer', 'card', 'other']).default('cash'),
  reference: z.string().trim().max(120).default(''),
})

const paymentTermsSchema = z.object({
  deferredPercent: z.number().int().min(0).max(100),
})

const orderDeliveryUpdateSchema = z.object({
  status: z.enum(['preparing', 'in_transit', 'ready_for_pickup', 'delivered']).optional(),
  deliveryAddress: z.string().trim().max(300).optional(),
  carrier: z.string().trim().max(120).optional(),
  trackingNumber: z.string().trim().max(120).optional(),
  deliveryNotes: z.string().trim().max(500).optional(),
  shippingCost: z.number().int().min(0).max(1_000_000_000).optional(),
}).refine((value) => Object.keys(value).length > 0, 'أدخل تفصيلًا واحدًا على الأقل.')

const manufacturingRequestSchema = z.object({
  productName: z.string().trim().min(2).max(120),
  productType: z.string().trim().min(2).max(80),
  brandMode: z.enum(['business_name', 'private_brand']),
  brandName: z.string().trim().max(120).default(''),
  quantity: z.number().int().min(1).max(10_000_000),
  specifications: z.string().trim().min(10).max(1000),
  traderNotes: z.string().trim().max(800).default(''),
}).refine(
  ({ brandMode, brandName }) => brandMode !== 'private_brand' || brandName.length >= 2,
  { message: 'أدخل اسم العلامة التجارية الخاصة.', path: ['brandName'] },
)

const manufacturingRequestUpdateSchema = z.object({
  status: z.enum(['reviewing', 'quoted', 'in_production', 'ready', 'completed', 'declined']),
  quoteTotal: z.number().int().min(1).max(1_000_000_000_000).optional(),
  quoteLeadTimeDays: z.number().int().min(1).max(365).optional(),
  quoteNotes: z.string().trim().max(1000).optional(),
  staffNotes: z.string().trim().max(1000).optional(),
}).refine(
  ({ status, quoteTotal, quoteLeadTimeDays }) =>
    status !== 'quoted' || (quoteTotal !== undefined && quoteLeadTimeDays !== undefined),
  { message: 'السعر ومدة التنفيذ مطلوبان قبل إرسال عرض السعر.' },
).refine(
  ({ status, quoteTotal, quoteLeadTimeDays, quoteNotes }) =>
    status === 'quoted'
      || (quoteTotal === undefined && quoteLeadTimeDays === undefined && quoteNotes === undefined),
  { message: 'تفاصيل عرض السعر لا تقبل إلا عند إرسال العرض.' },
)

const manufacturingDecisionSchema = z.object({
  decision: z.enum(['accept', 'decline', 'cancel']),
})

const supportTicketSchema = z.object({
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(2000),
})

const supportReplySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
})

const traderReviewSchema = z.object({ decision: z.literal('approve') })

const traderPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 6,
    fieldSize: 4096,
    parts: 7,
  },
})

const parseTraderPhoto: RequestHandler = (req, res, next) => {
  traderPhotoUpload.single('businessPhoto')(req, res, (error: unknown) => {
    if (!error) {
      next()
      return
    }
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      res.status(tooLarge ? 413 : 400).json({
        error: tooLarge ? 'BUSINESS_PHOTO_TOO_LARGE' : 'INVALID_UPLOAD',
        message: tooLarge
          ? 'يجب ألا يتجاوز حجم صورة واجهة المنشأة 5 ميغابايت.'
          : 'تعذر استقبال الملف. ارفع صورة واحدة بصيغة JPG أو PNG أو WebP.',
      })
      return
    }
    next(error)
  })
}

function getBusinessPhotoContentType(
  file: Express.Multer.File | undefined,
): 'image/jpeg' | 'image/png' | 'image/webp' | undefined {
  if (!file) return undefined
  const buffer = file.buffer
  const isJpeg = file.mimetype === 'image/jpeg'
    && buffer.length >= 3
    && buffer[0] === 0xff
    && buffer[1] === 0xd8
    && buffer[2] === 0xff
  const isPng = file.mimetype === 'image/png'
    && buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  const isWebp = file.mimetype === 'image/webp'
    && buffer.length >= 12
    && buffer.toString('ascii', 0, 4) === 'RIFF'
    && buffer.toString('ascii', 8, 12) === 'WEBP'
  if (isJpeg) return 'image/jpeg'
  if (isPng) return 'image/png'
  if (isWebp) return 'image/webp'
  return undefined
}

const productVariantSchema = z.object({
  color: z.string().trim().min(1).max(60),
  size: z.string().trim().min(1).max(60),
  stock: z.number().int().min(0).max(10_000_000).default(0),
})

const productSchema = z.object({
  factoryId: z.string().uuid().nullable().default(null),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(800).default(''),
  customsDetails: z.string().trim().max(300).default(''),
  customsFeePerUnit: z.number().int().min(0).max(1_000_000_000).default(0),
  shippingFeePerUnit: z.number().int().min(0).max(1_000_000_000).default(0),
  wholesalePrice: z.number().int().min(1).max(1_000_000_000),
  minimumOrderQuantity: z.number().int().min(1).max(1_000_000),
  variants: z.array(productVariantSchema).min(1).max(100).refine(
    (variants) => new Set(variants.map(({ color, size }) =>
      `${color.toLocaleLowerCase()}\u0000${size.toLocaleLowerCase()}`,
    )).size === variants.length,
    'الألوان والمقاسات المكررة غير مسموحة.',
  ),
})

const productUpdateSchema = productSchema.omit({ variants: true })
const productVariantCreateSchema = productVariantSchema.omit({ stock: true })

const inventoryAdjustmentSchema = z.object({
  variantId: z.string().min(1).max(36),
  delta: z.number().int().min(-10_000_000).max(10_000_000).refine((delta) => delta !== 0),
  reason: z.string().trim().min(2).max(160),
})

const factorySchema = z.object({
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(200).default(''),
  description: z.string().trim().max(1000).default(''),
  specialties: z.string().trim().max(500).default(''),
  active: z.boolean().default(true),
})

const factoryQuoteSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10_000_000),
})

const roleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).default(''),
  permissions: z.array(z.string().min(1).max(80)).max(100).refine(
    (permissions) => new Set(permissions).size === permissions.length,
    'صلاحيات مكررة غير مسموحة.',
  ),
})

const staffSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  jobTitle: z.string().trim().min(2).max(80),
  roleId: z.string().min(1).max(80),
  password: z.string().min(12).max(72),
})

const staffStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
})

const staffUpdateSchema = z.object({
  jobTitle: z.string().trim().min(2).max(80),
  roleId: z.string().min(1).max(80),
})

function sendValidationError(res: Response, error: z.ZodError): void {
  res.status(400).json({
    error: 'VALIDATION_ERROR',
    message: 'يرجى مراجعة البيانات المدخلة.',
    details: error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    })),
  })
}

function createAsyncHandler(
  handler: (req: RequestWithUser, res: Response, next: NextFunction) => Promise<void> | void,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req as RequestWithUser, res, next)).catch(next)
  }
}

export function createApp(db: DatabaseInstance, config: AppConfig = {}) {
  const app = express()
  const ttlHours = config.sessionTtlHours ?? 8
  if (!Number.isFinite(ttlHours) || ttlHours <= 0) {
    throw new Error('SESSION_TTL_HOURS must be a positive number.')
  }
  if (config.trustProxyHops !== undefined
    && (!Number.isSafeInteger(config.trustProxyHops) || config.trustProxyHops < 0)) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.')
  }
  const allowedOrigins = new Set(
    config.allowedOrigins ?? ['http://localhost:5173', 'http://127.0.0.1:5173'],
  )

  app.disable('x-powered-by')
  if (config.trustProxyHops) app.set('trust proxy', config.trustProxyHops)
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
  }))
  app.use(express.json({ limit: '32kb' }))
  app.use(cookieParser())
  app.use((req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin')
      if (origin && !allowedOrigins.has(origin)) {
        res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED', message: 'مصدر الطلب غير مسموح.' })
        return
      }
    }
    next()
  })

  const sessionCookie = {
    httpOnly: true,
    secure: config.secureCookies ?? process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/api',
    maxAge: ttlHours * 60 * 60 * 1000,
  }
  const traderSessionCookie = { ...sessionCookie, path: '/api/trader-auth' }

  const requireAuth: RequestHandler = (req, res, next) => {
    const token = req.cookies?.dijla_session as string | undefined
    if (!token) {
      res.status(401).json({ error: 'AUTHENTICATION_REQUIRED', message: 'يرجى تسجيل الدخول.' })
      return
    }
    const user = getSessionUser(db, token)
    if (!user) {
      res.clearCookie('dijla_session', { path: '/api' })
      res.status(401).json({ error: 'SESSION_EXPIRED', message: 'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.' })
      return
    }
    ;(req as RequestWithUser).user = user
    next()
  }

  const listProductsForUser = (user: SessionUser) => {
    const canViewPrices = hasPermission(user, 'products.view')
    const canViewStock = hasPermission(user, 'inventory.view') || hasPermission(user, 'inventory.manage')
    const canViewCustomsFees = hasPermission(user, 'finance.view')
      || hasPermission(user, 'finance.manage')
      || hasPermission(user, 'products.manage')
    const canViewShippingFees = hasPermission(user, 'finance.view')
      || hasPermission(user, 'finance.manage')
      || hasPermission(user, 'products.manage')
    return listProducts(db).map((product) => ({
      ...product,
      wholesalePrice: canViewPrices ? product.wholesalePrice : null,
      customsFeePerUnit: canViewCustomsFees ? product.customsFeePerUnit : null,
      shippingFeePerUnit: canViewShippingFees ? product.shippingFeePerUnit : null,
      totalStock: canViewStock ? product.totalStock : null,
      variants: product.variants.map((variant) => ({
        ...variant,
        stock: canViewStock ? variant.stock : null,
      })),
    }))
  }

  const requireTraderAuth: RequestHandler = (req, res, next) => {
    const token = req.cookies?.dijla_trader_session as string | undefined
    if (!token) {
      res.status(401).json({ error: 'TRADER_AUTHENTICATION_REQUIRED', message: 'يرجى تسجيل الدخول بحساب التاجر.' })
      return
    }
    const trader = getTraderBySession(db, token)
    if (!trader) {
      res.clearCookie('dijla_trader_session', { path: '/api/trader-auth' })
      res.status(401).json({ error: 'TRADER_SESSION_EXPIRED', message: 'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.' })
      return
    }
    ;(req as RequestWithTrader).trader = trader
    next()
  }

  const requirePermission = (permission: string): RequestHandler => (req, res, next) => {
    const user = (req as RequestWithUser).user
    if (!user || !hasPermission(user, permission)) {
      res.status(403).json({ error: 'PERMISSION_DENIED', message: 'لا تملك صلاحية تنفيذ هذا الإجراء.' })
      return
    }
    next()
  }

  const requireAnyPermission = (...permissions: string[]): RequestHandler => (req, res, next) => {
    const user = (req as RequestWithUser).user
    if (!user || !permissions.some((permission) => hasPermission(user, permission))) {
      res.status(403).json({ error: 'PERMISSION_DENIED', message: 'لا تملك صلاحية عرض هذه البيانات.' })
      return
    }
    next()
  }

  const setupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'TOO_MANY_ATTEMPTS', message: 'محاولات كثيرة. يرجى الانتظار قليلًا.' },
  })
  const loginIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'TOO_MANY_ATTEMPTS', message: 'محاولات كثيرة. يرجى الانتظار قليلًا.' },
  })
  const loginAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => {
      const body = req.body as { identifier?: unknown; email?: unknown } | undefined
      const identifier = typeof body?.identifier === 'string'
        ? body.identifier
        : typeof body?.email === 'string'
          ? body.email
          : ''
      return identifier.trim()
        ? `login:${identifier.trim().toLowerCase()}`
        : 'login:missing-identifier'
    },
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'TOO_MANY_ATTEMPTS', message: 'محاولات كثيرة. يرجى الانتظار قليلًا.' },
  })
  const traderRegistrationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'TOO_MANY_ATTEMPTS', message: 'محاولات تسجيل كثيرة. يرجى المحاولة لاحقًا.' },
  })

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.get('/api/setup/status', (_req, res) => {
    const row = db.prepare('SELECT COUNT(*) AS count FROM staff_users').get() as { count: number }
    res.json({
      needsAdministrator: row.count === 0,
      usesBootstrapProfile: row.count === 0 && Boolean(config.bootstrapAdmin),
    })
  })

  app.post('/api/setup/administrator', setupLimiter, createAsyncHandler(async (req, res) => {
    let profile: { fullName: string; email: string; username: string }
    let password: string
    if (config.bootstrapAdmin) {
      const parsed = bootstrapSetupSchema.safeParse(req.body)
      if (!parsed.success) {
        sendValidationError(res, parsed.error)
        return
      }
      profile = config.bootstrapAdmin
      password = parsed.data.password
    } else {
      const parsed = setupSchema.safeParse(req.body)
      if (!parsed.success) {
        sendValidationError(res, parsed.error)
        return
      }
      const { password: setupPassword, ...setupProfile } = parsed.data
      profile = setupProfile
      password = setupPassword
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG', message: 'كلمة المرور طويلة جدًا.' })
      return
    }

    try {
      const id = createAdministrator(db, {
        ...profile,
        email: profile.email.toLowerCase(),
        username: profile.username.toLowerCase(),
        jobTitle: 'المدير العام',
        passwordHash: await bcrypt.hash(password, 12),
      })
      const { token } = createSession(db, id, ttlHours)
      res.cookie('dijla_session', token, sessionCookie)
      res.status(201).json({ user: getSessionUser(db, token) })
    } catch (error) {
      if (error instanceof Error && error.message === 'SETUP_ALREADY_COMPLETED') {
        res.status(409).json({ error: 'SETUP_ALREADY_COMPLETED', message: 'تم إنشاء المدير العام مسبقًا.' })
        return
      }
      throw error
    }
  }))

  app.post('/api/auth/login', loginIpLimiter, loginAccountLimiter, createAsyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const identifier = (parsed.data.identifier ?? parsed.data.email ?? '').toLowerCase()
    const account = verifyPassword(db, identifier)
    const matches = account
      ? await bcrypt.compare(parsed.data.password, account.passwordHash)
      : false
    if (!account || !matches || account.status !== 'active') {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' })
      return
    }

    const { token } = createSession(db, account.id, ttlHours)
    writeAudit(db, account.id, 'auth.login', 'session', null)
    res.cookie('dijla_session', token, sessionCookie)
    res.json({ user: getSessionUser(db, token) })
  }))

  app.post('/api/trader-auth/register', traderRegistrationLimiter, parseTraderPhoto, createAsyncHandler(async (req, res) => {
    const parsed = traderRegistrationSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const businessPhotoMime = getBusinessPhotoContentType(req.file)
    if (!req.file || !businessPhotoMime) {
      res.status(400).json({
        error: req.file ? 'UNSUPPORTED_BUSINESS_PHOTO' : 'BUSINESS_PHOTO_REQUIRED',
        message: req.file
          ? 'ارفع صورة فعلية بصيغة JPG أو PNG أو WebP.'
          : 'صورة واجهة المنشأة مطلوبة لإكمال تسجيل التاجر.',
      })
      return
    }
    if (Buffer.byteLength(parsed.data.password, 'utf8') > 72) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG', message: 'كلمة المرور طويلة جدًا.' })
      return
    }
    try {
      const { password, ...traderDetails } = parsed.data
      const id = createTrader(db, {
        ...traderDetails,
        email: traderDetails.email.toLowerCase(),
        businessPhoto: req.file.buffer,
        businessPhotoMime,
        passwordHash: await bcrypt.hash(password, 12),
      })
      const { token } = createTraderSession(db, id, ttlHours)
      res.cookie('dijla_trader_session', token, traderSessionCookie)
      res.status(201).json({ trader: getTraderBySession(db, token) })
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'TRADER_EMAIL_ALREADY_EXISTS', message: 'يوجد حساب تاجر مسجل بهذا البريد الإلكتروني.' })
        return
      }
      throw error
    }
  }))

  app.post('/api/trader-auth/login', loginIpLimiter, loginAccountLimiter, createAsyncHandler(async (req, res) => {
    const parsed = traderLoginSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const account = verifyTraderPassword(db, parsed.data.email.toLowerCase())
    const matches = account
      ? await bcrypt.compare(parsed.data.password, account.passwordHash)
      : false
    if (!account || !matches) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' })
      return
    }
    const { token } = createTraderSession(db, account.id, ttlHours)
    res.cookie('dijla_trader_session', token, traderSessionCookie)
    res.json({ trader: getTraderBySession(db, token) })
  }))

  app.get('/api/trader-auth/me', requireTraderAuth, (req, res) => {
    res.json({ trader: (req as RequestWithTrader).trader })
  })

  app.get('/api/trader-auth/business-photo', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    const photo = getTraderBusinessPhoto(db, trader.id)
    if (!photo) {
      res.status(404).json({ error: 'BUSINESS_PHOTO_NOT_FOUND', message: 'لم تُرفع صورة واجهة المنشأة.' })
      return
    }
    res.set({
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline; filename="business-front"',
    }).send(photo.data)
  })

  app.put('/api/trader-auth/business-profile', requireTraderAuth, parseTraderPhoto, (req, res, next) => {
    const parsed = traderBusinessProfileSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const businessPhotoMime = getBusinessPhotoContentType(req.file)
    if (req.file && !businessPhotoMime) {
      res.status(400).json({ error: 'UNSUPPORTED_BUSINESS_PHOTO', message: 'ارفع صورة فعلية بصيغة JPG أو PNG أو WebP.' })
      return
    }
    const trader = (req as RequestWithTrader).trader!
    try {
      const updatedTrader = updateTraderBusinessProfile(
        db,
        trader.id,
        parsed.data.businessLocation,
        req.file && businessPhotoMime
          ? { data: req.file.buffer, contentType: businessPhotoMime }
          : undefined,
      )
      if (!updatedTrader) {
        res.status(404).json({ error: 'TRADER_NOT_FOUND', message: 'حساب التاجر غير موجود.' })
        return
      }
      res.json({ trader: updatedTrader })
    } catch (error) {
      if (error instanceof Error && error.message === 'BUSINESS_PHOTO_REQUIRED') {
        res.status(400).json({
          error: error.message,
          message: 'أرفق صورة واجهة المنشأة قبل حفظ تفاصيل الموقع.',
        })
        return
      }
      next(error)
    }
  })

  app.get('/api/trader-auth/catalog', requireTraderAuth, (_req, res) => {
    res.json({ products: listTraderCatalog(db) })
  })

  app.get('/api/trader-auth/factories', requireTraderAuth, (_req, res) => {
    res.json({ factories: listFactories(db, true) })
  })

  app.post('/api/trader-auth/factories/:factoryId/quotes', requireTraderAuth, (req, res, next) => {
    const parsed = factoryQuoteSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const factoryId = Array.isArray(req.params.factoryId) ? req.params.factoryId[0] : req.params.factoryId
    if (!factoryId) {
      res.status(400).json({ error: 'FACTORY_ID_REQUIRED', message: 'معرّف المصنع غير صالح.' })
      return
    }
    try {
      const request = createFactoryQuoteRequest(
        db,
        (req as RequestWithTrader).trader!,
        factoryId,
        parsed.data.productId,
        parsed.data.quantity,
      )
      res.status(201).json({ request })
    } catch (error) {
      if (error instanceof Error && error.message === 'FACTORY_OFFERING_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'عرض المصنع غير متاح.' })
        return
      }
      if (error instanceof Error && error.message === 'MINIMUM_ORDER_NOT_MET') {
        res.status(400).json({ error: error.message, message: 'الكمية أقل من الحد الأدنى لهذا المنتج.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/trader-auth/catalog/:productId/media/:mediaId', requireTraderAuth, (req, res) => {
    const productId = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId
    const mediaId = Array.isArray(req.params.mediaId) ? req.params.mediaId[0] : req.params.mediaId
    const media = productId && mediaId ? getProductMedia(db, productId, mediaId) : undefined
    if (!media) {
      res.status(404).json({ error: 'PRODUCT_MEDIA_NOT_FOUND', message: 'وسيط المنتج غير موجود.' })
      return
    }
    sendProductMedia(req, res, media)
  })

  app.get('/api/trader-auth/cart', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    res.json({ items: listTraderCart(db, trader.id) })
  })

  app.put('/api/trader-auth/cart/items/:variantId', requireTraderAuth, (req, res, next) => {
    const parsed = traderCartItemSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const variantId = Array.isArray(req.params.variantId) ? req.params.variantId[0] : req.params.variantId
    if (!variantId) {
      res.status(400).json({ error: 'PRODUCT_VARIANT_REQUIRED', message: 'خيار المنتج غير صالح.' })
      return
    }
    try {
      const trader = (req as RequestWithTrader).trader!
      setTraderCartItem(db, trader.id, variantId, parsed.data.quantity)
      res.json({ items: listTraderCart(db, trader.id) })
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_VARIANT_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'خيار المنتج غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
        res.status(409).json({ error: error.message, message: 'الكمية المطلوبة تتجاوز المخزون المتاح.' })
        return
      }
      next(error)
    }
  })

  app.delete('/api/trader-auth/cart/items/:variantId', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    const variantId = Array.isArray(req.params.variantId) ? req.params.variantId[0] : req.params.variantId
    if (!variantId) {
      res.status(400).json({ error: 'PRODUCT_VARIANT_REQUIRED', message: 'خيار المنتج غير صالح.' })
      return
    }
    removeTraderCartItem(db, trader.id, variantId)
    res.json({ items: listTraderCart(db, trader.id) })
  })

  app.post('/api/trader-auth/orders', requireTraderAuth, (req, res, next) => {
    const parsed = traderOrderSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const trader = (req as RequestWithTrader).trader!
    try {
      const orderId = createTraderOrder(
        db,
        trader,
        parsed.data.deliveryMethod,
        parsed.data.deliveryAddress,
      )
      const order = listTraderOrders(db, trader.id).find(({ id }) => id === orderId)
      if (!order) throw new Error('CREATED_ORDER_NOT_FOUND')
      res.status(201).json({ order })
    } catch (error) {
      if (error instanceof Error && error.message === 'ORDER_CART_EMPTY') {
        res.status(400).json({ error: error.message, message: 'أضف المنتجات إلى السلة أولًا.' })
        return
      }
      if (error instanceof Error && error.message === 'MINIMUM_ORDER_NOT_MET') {
        res.status(400).json({ error: error.message, message: 'لم يصل أحد المنتجات إلى الحد الأدنى للطلب.' })
        return
      }
      if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
        res.status(409).json({ error: error.message, message: 'تغير المخزون؛ راجع الكميات المتاحة في السلة.' })
        return
      }
      if (error instanceof Error && error.message === 'ORDER_TOTAL_OUT_OF_RANGE') {
        res.status(400).json({ error: error.message, message: 'إجمالي الطلب خارج النطاق المسموح.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/trader-auth/orders', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    res.json({ orders: listTraderOrders(db, trader.id) })
  })

  app.get('/api/trader-auth/manufacturing/requests', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    const requests = listTraderManufacturingRequests(db, trader.id)
      .map(({ staffNotes: _staffNotes, ...request }) => request)
    res.json({ requests })
  })

  app.post('/api/trader-auth/manufacturing/requests', requireTraderAuth, (req, res, next) => {
    const parsed = manufacturingRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    try {
      const trader = (req as RequestWithTrader).trader!
      const { staffNotes: _staffNotes, ...manufacturingRequest } = createManufacturingRequest(
        db,
        trader,
        parsed.data,
      )
      res.status(201).json({ request: manufacturingRequest })
    } catch (error) {
      next(error)
    }
  })

  app.patch('/api/trader-auth/manufacturing/requests/:requestId/decision', requireTraderAuth, (req, res, next) => {
    const parsed = manufacturingDecisionSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const requestId = Array.isArray(req.params.requestId) ? req.params.requestId[0] : req.params.requestId
    if (!requestId || requestId.length > 36) {
      res.status(400).json({ error: 'MANUFACTURING_REQUEST_ID_INVALID', message: 'معرّف طلب التصنيع غير صالح.' })
      return
    }
    try {
      const trader = (req as RequestWithTrader).trader!
      const { staffNotes: _staffNotes, ...manufacturingRequest } = decideManufacturingQuote(
        db,
        requestId,
        trader.id,
        parsed.data.decision,
      )
      res.json({ request: manufacturingRequest })
    } catch (error) {
      if (error instanceof Error && error.message === 'MANUFACTURING_REQUEST_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'طلب التصنيع غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'MANUFACTURING_DECISION_NOT_ALLOWED') {
        res.status(409).json({ error: error.message, message: 'لا يمكن اتخاذ هذا القرار في المرحلة الحالية.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/trader-auth/support/tickets', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    res.json({ tickets: listTraderSupportTickets(db, trader.id) })
  })

  app.post('/api/trader-auth/support/tickets', requireTraderAuth, (req, res, next) => {
    const parsed = supportTicketSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    try {
      const trader = (req as RequestWithTrader).trader!
      const ticket = createSupportTicket(db, trader.id, parsed.data.subject, parsed.data.message)
      res.status(201).json({ ticket })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/trader-auth/support/tickets/:ticketId/messages', requireTraderAuth, (req, res, next) => {
    const parsed = z.object({ message: z.string().trim().min(1).max(2000) }).safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const ticketId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId
    if (!ticketId || ticketId.length > 36) {
      res.status(400).json({ error: 'SUPPORT_TICKET_ID_INVALID', message: 'معرّف طلب الدعم غير صالح.' })
      return
    }
    try {
      const trader = (req as RequestWithTrader).trader!
      const ticket = addSupportTicketMessage(db, ticketId, 'trader', trader.id, parsed.data.message)
      res.json({ ticket })
    } catch (error) {
      if (error instanceof Error && error.message === 'SUPPORT_TICKET_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'طلب الدعم غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'SUPPORT_TICKET_RESOLVED') {
        res.status(409).json({ error: error.message, message: 'تم إغلاق طلب الدعم؛ افتح طلبًا جديدًا إذا استمرت المشكلة.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/support/tickets', requireAuth, requireAnyPermission('support.view', 'support.manage'), (_req, res) => {
    res.json({ tickets: listSupportTickets(db) })
  })

  app.patch('/api/support/tickets/:ticketId', requireAuth, requirePermission('support.manage'), (req, res, next) => {
    const parsed = supportReplySchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const ticketId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId
    if (!ticketId || ticketId.length > 36) {
      res.status(400).json({ error: 'SUPPORT_TICKET_ID_INVALID', message: 'معرّف طلب الدعم غير صالح.' })
      return
    }
    try {
      const user = (req as RequestWithUser).user!
      const ticket = addSupportTicketMessage(db, ticketId, 'staff', user.id, parsed.data.message, parsed.data.status)
      res.json({ ticket })
    } catch (error) {
      if (error instanceof Error && error.message === 'SUPPORT_TICKET_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'طلب الدعم غير موجود.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/manufacturing/requests', requireAuth, requireAnyPermission(
    'manufacturing.view',
    'manufacturing.manage',
  ), (_req, res) => {
    res.json({ requests: listAllManufacturingRequests(db) })
  })

  app.patch('/api/manufacturing/requests/:requestId', requireAuth, requirePermission('manufacturing.manage'), (req, res, next) => {
    const parsed = manufacturingRequestUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const requestId = Array.isArray(req.params.requestId) ? req.params.requestId[0] : req.params.requestId
    if (!requestId || requestId.length > 36) {
      res.status(400).json({ error: 'MANUFACTURING_REQUEST_ID_INVALID', message: 'معرّف طلب التصنيع غير صالح.' })
      return
    }
    try {
      const user = (req as RequestWithUser).user!
      const manufacturingRequest = updateManufacturingRequest(db, requestId, user.id, parsed.data)
      res.json({ request: manufacturingRequest })
    } catch (error) {
      if (error instanceof Error) {
        const responses: Record<string, { status: number; message: string }> = {
          MANUFACTURING_REQUEST_NOT_FOUND: { status: 404, message: 'طلب التصنيع غير موجود.' },
          INVALID_MANUFACTURING_TRANSITION: { status: 409, message: 'لا يمكن نقل طلب التصنيع إلى هذه المرحلة من وضعه الحالي.' },
          MANUFACTURING_QUOTE_REQUIRED: { status: 400, message: 'أدخل سعرًا ومدة تنفيذ صحيحة قبل إرسال عرض السعر.' },
        }
        const response = responses[error.message]
        if (response) {
          res.status(response.status).json({ error: error.message, message: response.message })
          return
        }
      }
      next(error)
    }
  })

  app.get('/api/traders', requireAuth, requirePermission('traders.view'), (_req, res) => {
    res.json({ traders: listTraders(db) })
  })

  app.patch('/api/traders/:traderId/review', requireAuth, requirePermission('traders.review'), (req, res, next) => {
    const parsed = traderReviewSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const traderId = Array.isArray(req.params.traderId) ? req.params.traderId[0] : req.params.traderId
    if (!traderId || traderId.length > 36) {
      res.status(400).json({ error: 'TRADER_ID_INVALID', message: 'معرّف التاجر غير صالح.' })
      return
    }
    try {
      const user = (req as RequestWithUser).user!
      const trader = approveTrader(db, traderId, user.id)
      res.json({ trader })
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'TRADER_NOT_FOUND') {
          res.status(404).json({ error: error.message, message: 'حساب التاجر غير موجود.' })
          return
        }
        if (error.message === 'TRADER_FIRST_ORDER_REQUIRED') {
          res.status(409).json({ error: error.message, message: 'لا يمكن اعتماد الحساب قبل وصول أول طلب للتاجر.' })
          return
        }
      }
      next(error)
    }
  })

  app.get('/api/reports/summary', requireAuth, requirePermission('reports.view'), (req, res) => {
    const parsedRange = z.enum(['7', '30', '90']).safeParse(req.query.rangeDays ?? '30')
    if (!parsedRange.success) {
      res.status(400).json({ error: 'REPORT_RANGE_INVALID', message: 'الفترة المطلوبة غير صالحة.' })
      return
    }
    const rangeDays = parsedRange.data === '7' ? 7 : parsedRange.data === '90' ? 90 : 30
    res.json({ report: getBusinessReport(db, rangeDays) })
  })

  app.get('/api/orders', requireAuth, requireAnyPermission(
    'orders.view',
    'orders.manage',
    'finance.view',
    'finance.manage',
    'delivery.view',
    'delivery.manage',
  ), (req, res) => {
    const user = (req as RequestWithUser).user!
    const canViewFinance = hasPermission(user, 'finance.view') || hasPermission(user, 'finance.manage')
    const canViewTraderDetails = hasPermission(user, 'traders.view')
    const canViewDelivery = hasPermission(user, 'delivery.view') || hasPermission(user, 'delivery.manage')
    const orders = listAdminOrders(db).map((order) => ({
      ...order,
      traderId: canViewTraderDetails ? order.traderId : null,
      traderName: canViewTraderDetails ? order.traderName : null,
      companyName: canViewTraderDetails ? order.companyName : null,
      email: canViewTraderDetails ? order.email : null,
      businessLocation: canViewTraderDetails ? order.businessLocation : null,
      hasBusinessPhoto: canViewTraderDetails && order.hasBusinessPhoto,
      requiresTraderReview: canViewTraderDetails && order.requiresTraderReview,
      deliveryStatus: canViewDelivery || canViewFinance ? order.deliveryStatus : null,
      deliveryAddress: canViewDelivery ? order.deliveryAddress : '',
      carrier: canViewDelivery ? order.carrier : '',
      trackingNumber: canViewDelivery ? order.trackingNumber : '',
      deliveryNotes: canViewDelivery ? order.deliveryNotes : '',
      shippingCost: canViewFinance || canViewDelivery ? order.shippingCost : null,
      customsAmount: canViewFinance ? order.customsAmount : null,
      totalAmount: canViewFinance ? order.totalAmount : null,
      deferredPercent: canViewFinance ? order.deferredPercent : null,
      upfrontPercent: canViewFinance ? order.upfrontPercent : null,
      upfrontAmount: canViewFinance ? order.upfrontAmount : null,
      balanceAmount: canViewFinance ? order.balanceAmount : null,
      amountReceived: canViewFinance ? order.amountReceived : null,
      remainingAmount: canViewFinance ? order.remainingAmount : null,
      upfrontPaymentRequired: (canViewFinance || canViewDelivery) && order.upfrontPaymentRequired,
      upfrontPaid: (canViewFinance || canViewDelivery) && order.upfrontPaid,
      balancePaid: (canViewFinance || canViewDelivery) && order.balancePaid,
      handoverPaymentComplete: (canViewFinance || canViewDelivery) && order.remainingAmount === 0,
      arrivedInIraqAt: canViewFinance || canViewDelivery ? order.arrivedInIraqAt : null,
      shippedAt: canViewDelivery || canViewFinance ? order.shippedAt : null,
      readyForPickupAt: canViewDelivery || canViewFinance ? order.readyForPickupAt : null,
      deliveredAt: canViewDelivery || canViewFinance ? order.deliveredAt : null,
      payments: canViewFinance ? order.payments : [],
      subtotal: canViewFinance ? order.subtotal : null,
      items: order.items.map((item) => ({
        ...item,
        unitPrice: canViewFinance ? item.unitPrice : null,
        lineTotal: canViewFinance ? item.lineTotal : null,
        customsFeePerUnit: canViewFinance ? item.customsFeePerUnit : null,
        shippingFeePerUnit: canViewFinance ? item.shippingFeePerUnit : null,
        customsTotal: canViewFinance ? item.customsTotal : null,
      })),
    }))
    res.json({ orders })
  })

  app.get('/api/orders/:orderId/invoice.xlsx', requireAuth, requireAnyPermission('finance.view', 'finance.manage'), (req, res) => {
    const user = (req as RequestWithUser).user!
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    const order = orderId ? getAdminOrder(db, orderId) : undefined
    if (!order) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'الطلب غير موجود.' })
      return
    }
    const invoiceOrder = hasPermission(user, 'traders.view')
      ? order
      : { ...order, traderName: '', companyName: '', email: '', businessLocation: '' }
    const filename = `${order.orderNumber}.xlsx`
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    }).send(Buffer.from(createOrderInvoiceXlsx(invoiceOrder)))
  })

  app.post('/api/orders/:orderId/payments', requireAuth, requirePermission('finance.manage'), (req, res, next) => {
    const user = (req as RequestWithUser).user!
    const parsed = orderPaymentSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    if (!orderId || orderId.length > 36) {
      res.status(400).json({ error: 'ORDER_ID_INVALID', message: 'معرّف الطلب غير صالح.' })
      return
    }
    try {
      const order = recordOrderPayment(
        db,
        orderId,
        parsed.data.stage,
        parsed.data.method,
        parsed.data.reference,
        user.id,
      )
      res.json({ saved: true, orderId: order.id })
    } catch (error) {
      if (error instanceof Error) {
        const responses: Record<string, { status: number; message: string }> = {
          ORDER_NOT_FOUND: { status: 404, message: 'الطلب غير موجود.' },
          ORDER_NOT_PAYABLE: { status: 409, message: 'لا يمكن تسجيل دفعة لطلب ملغي.' },
          UPFRONT_PAYMENT_CLOSED: { status: 409, message: 'انتهت مهلة تسجيل الدفعة الأولى بعد وصول الطلب.' },
          BALANCE_NOT_DUE: { status: 409, message: 'لا يمكن تسجيل الرصيد قبل وصول شحنة التوصيل أو جاهزية الطلب للاستلام من الشركة.' },
          PAYMENT_ALREADY_RECORDED: { status: 409, message: 'تم تسجيل هذه الدفعة مسبقًا.' },
          PAYMENT_NOT_REQUIRED: { status: 409, message: 'لا توجد دفعة مستحقة في هذه المرحلة.' },
        }
        const response = responses[error.message]
        if (response) {
          res.status(response.status).json({ error: error.message, message: response.message })
          return
        }
      }
      next(error)
    }
  })

  app.patch('/api/orders/:orderId/payment-terms', requireAuth, requirePermission('finance.terms.manage'), (req, res, next) => {
    const user = (req as RequestWithUser).user!
    const parsed = paymentTermsSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    if (!orderId || orderId.length > 36) {
      res.status(400).json({ error: 'ORDER_ID_INVALID', message: 'معرّف الطلب غير صالح.' })
      return
    }
    try {
      updateOrderPaymentTerms(db, orderId, parsed.data.deferredPercent, user.id)
      res.json({ updated: true, deferredPercent: parsed.data.deferredPercent })
    } catch (error) {
      if (error instanceof Error) {
        const responses: Record<string, { status: number; message: string }> = {
          ORDER_NOT_FOUND: { status: 404, message: 'الطلب غير موجود.' },
          ORDER_TERMS_LOCKED: { status: 409, message: 'لا يمكن تغيير النسب بعد تسجيل دفعة أو إغلاق الطلب.' },
        }
        const response = responses[error.message]
        if (response) {
          res.status(response.status).json({ error: error.message, message: response.message })
          return
        }
      }
      next(error)
    }
  })

  app.patch('/api/orders/:orderId/delivery', requireAuth, requirePermission('delivery.manage'), (req, res, next) => {
    const user = (req as RequestWithUser).user!
    const parsed = orderDeliveryUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    if (!orderId || orderId.length > 36) {
      res.status(400).json({ error: 'ORDER_ID_INVALID', message: 'معرّف الطلب غير صالح.' })
      return
    }
    try {
      updateOrderDelivery(db, orderId, user.id, parsed.data)
      res.json({ updated: true, orderId })
    } catch (error) {
      if (error instanceof Error) {
        const responses: Record<string, { status: number; message: string }> = {
          ORDER_NOT_FOUND: { status: 404, message: 'الطلب غير موجود.' },
          DELIVERY_UPDATE_LOCKED: { status: 409, message: 'لا يمكن تعديل بيانات توصيل طلب ملغي أو مكتمل.' },
          PICKUP_CANNOT_HAVE_DELIVERY_FEE: { status: 400, message: 'لا تضاف أجور توصيل إلى طلب الاستلام من الشركة.' },
          SHIPPING_FEE_LOCKED: { status: 409, message: 'لا يمكن تغيير أجور التوصيل بعد تسجيل الرصيد.' },
          INVALID_DELIVERY_TRANSITION: { status: 409, message: 'مرحلة التوصيل لا تتوافق مع طريقة الاستلام أو المرحلة الحالية.' },
          UPFRONT_PAYMENT_REQUIRED: { status: 409, message: 'سجل الدفعة الأولى قبل إرسال الطلب أو تجهيزه للاستلام.' },
          DELIVERY_ADDRESS_REQUIRED: { status: 400, message: 'يجب تحديد عنوان التوصيل قبل إرسال الشحنة.' },
          BALANCE_PAYMENT_REQUIRED: { status: 409, message: 'سجل المبلغ المتبقي قبل تأكيد التسليم.' },
          ORDER_TOTAL_OUT_OF_RANGE: { status: 400, message: 'إجمالي الطلب بعد إضافة أجور التوصيل خارج النطاق المسموح.' },
        }
        const response = responses[error.message]
        if (response) {
          res.status(response.status).json({ error: error.message, message: response.message })
          return
        }
      }
      next(error)
    }
  })

  app.post('/api/orders/:orderId/arrival', requireAuth, requirePermission('delivery.manage'), (req, res, next) => {
    const user = (req as RequestWithUser).user!
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    if (!orderId || orderId.length > 36) {
      res.status(400).json({ error: 'ORDER_ID_INVALID', message: 'معرّف الطلب غير صالح.' })
      return
    }
    try {
      markOrderArrivedInIraq(db, orderId, user.id)
      res.json({ arrived: true, orderId })
    } catch (error) {
      if (error instanceof Error) {
        const responses: Record<string, { status: number; message: string }> = {
          ORDER_NOT_FOUND: { status: 404, message: 'الطلب غير موجود.' },
          ORDER_NOT_IN_TRANSIT: { status: 409, message: 'لا يمكن تسجيل وصول هذا الطلب إلى العراق.' },
          ORDER_ALREADY_ARRIVED: { status: 409, message: 'تم تسجيل وصول الطلب مسبقًا.' },
          UPFRONT_PAYMENT_REQUIRED: { status: 409, message: 'سجل الدفعة الأولى قبل تسجيل وصول الشحنة.' },
        }
        const response = responses[error.message]
        if (response) {
          res.status(response.status).json({ error: error.message, message: response.message })
          return
        }
      }
      next(error)
    }
  })

  app.get('/api/notifications', requireAuth, (req, res) => {
    const user = (req as RequestWithUser).user!
    res.json({ notifications: listStaffNotifications(db, user.id) })
  })

  app.patch('/api/notifications/:notificationId/read', requireAuth, (req, res) => {
    const user = (req as RequestWithUser).user!
    const notificationId = Array.isArray(req.params.notificationId)
      ? req.params.notificationId[0]
      : req.params.notificationId
    if (!notificationId || notificationId.length > 36) {
      res.status(400).json({ error: 'NOTIFICATION_ID_INVALID', message: 'معرّف الإشعار غير صالح.' })
      return
    }
    markStaffNotificationRead(db, notificationId, user.id)
    res.status(204).end()
  })

  app.get('/api/trader-auth/orders/:orderId/invoice.xlsx', requireTraderAuth, (req, res) => {
    const trader = (req as RequestWithTrader).trader!
    const orderId = Array.isArray(req.params.orderId) ? req.params.orderId[0] : req.params.orderId
    const order = orderId ? getTraderOrder(db, orderId, trader.id) : undefined
    if (!order) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'الطلب غير موجود.' })
      return
    }
    const filename = `${order.orderNumber}.xlsx`
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    }).send(Buffer.from(createOrderInvoiceXlsx(order)))
  })

  app.get('/api/traders/:traderId/business-photo', requireAuth, requirePermission('traders.view'), (req, res) => {
    const traderId = Array.isArray(req.params.traderId) ? req.params.traderId[0] : req.params.traderId
    if (!traderId || traderId.length > 36) {
      res.status(400).json({ error: 'TRADER_ID_INVALID', message: 'معرّف التاجر غير صالح.' })
      return
    }
    const photo = getTraderBusinessPhoto(db, traderId)
    if (!photo) {
      res.status(404).json({ error: 'BUSINESS_PHOTO_NOT_FOUND', message: 'صورة واجهة المنشأة غير موجودة.' })
      return
    }
    res.set({
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline; filename="business-front"',
    }).send(photo.data)
  })

  app.post('/api/trader-auth/logout', requireTraderAuth, (req, res) => {
    const token = req.cookies?.dijla_trader_session as string | undefined
    if (token) db.prepare('DELETE FROM trader_sessions WHERE token_hash = ?').run(hashSessionToken(token))
    const trader = (req as RequestWithTrader).trader
    if (trader) writeAudit(db, null, 'trader.logout', 'trader', trader.id)
    res.clearCookie('dijla_trader_session', { path: '/api/trader-auth' })
    res.status(204).end()
  })

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    const token = req.cookies?.dijla_session as string | undefined
    const user = (req as RequestWithUser).user
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token))
    if (user) writeAudit(db, user.id, 'auth.logout', 'session', null)
    res.clearCookie('dijla_session', { path: '/api' })
    res.status(204).end()
  })

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: (req as RequestWithUser).user })
  })

  app.get('/api/products', requireAuth, requireAnyPermission(
    'products.view',
    'products.manage',
    'inventory.view',
    'inventory.manage',
    'catalog.view',
  ), (_req, res) => {
    const user = (_req as RequestWithUser).user!
    res.json({ products: listProductsForUser(user) })
  })

  app.get('/api/factories', requireAuth, requireAnyPermission('manufacturing.view', 'manufacturing.manage'), (_req, res) => {
    res.json({ factories: listFactories(db) })
  })

  app.post('/api/factories', requireAuth, requirePermission('manufacturing.manage'), (req, res) => {
    const parsed = factorySchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const factoryId = createFactory(db, (req as RequestWithUser).user!.id, parsed.data)
    res.status(201).json({ factory: listFactories(db).find(({ id }) => id === factoryId) })
  })

  app.patch('/api/factories/:factoryId', requireAuth, requirePermission('manufacturing.manage'), (req, res, next) => {
    const parsed = factorySchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const factoryId = Array.isArray(req.params.factoryId) ? req.params.factoryId[0] : req.params.factoryId
    if (!factoryId) {
      res.status(400).json({ error: 'FACTORY_ID_REQUIRED', message: 'معرّف المصنع غير صالح.' })
      return
    }
    try {
      updateFactory(db, (req as RequestWithUser).user!.id, factoryId, parsed.data)
      res.json({ factory: listFactories(db).find(({ id }) => id === factoryId) })
    } catch (error) {
      if (error instanceof Error && error.message === 'FACTORY_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'المصنع غير موجود.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/products/:productId/media/:mediaId', requireAuth, requireAnyPermission(
    'products.view',
    'products.manage',
    'inventory.view',
    'inventory.manage',
    'catalog.view',
  ), (req, res) => {
    const productId = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId
    const mediaId = Array.isArray(req.params.mediaId) ? req.params.mediaId[0] : req.params.mediaId
    const media = productId && mediaId ? getProductMedia(db, productId, mediaId) : undefined
    if (!media) {
      res.status(404).json({ error: 'PRODUCT_MEDIA_NOT_FOUND', message: 'وسيط المنتج غير موجود.' })
      return
    }
    sendProductMedia(req, res, media)
  })

  app.post('/api/products', requireAuth, requirePermission('products.manage'), parseProductMedia, (req, res, next) => {
    const payload = parseProductPayload(req, res)
    if (res.headersSent) return
    const parsed = productSchema.safeParse(payload)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const media = parseProductMediaFiles(req, res)
    if (!media) return
    const user = (req as RequestWithUser).user!
    if (parsed.data.factoryId && !hasPermission(user, 'manufacturing.manage')) {
      res.status(403).json({ error: 'FACTORY_PERMISSION_REQUIRED', message: 'لا تملك صلاحية ربط المنتج بمصنع.' })
      return
    }
    if (parsed.data.variants.some(({ stock }) => stock > 0) && !hasPermission(user, 'inventory.manage')) {
      res.status(403).json({ error: 'INVENTORY_PERMISSION_REQUIRED', message: 'لا تملك صلاحية إدخال رصيد افتتاحي للمخزون.' })
      return
    }
    try {
      const productId = createProduct(db, user.id, { ...parsed.data, media })
      res.status(201).json({
        product: listProductsForUser(user).find(({ id }) => id === productId),
      })
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'PRODUCT_VARIANT_EXISTS', message: 'يوجد خيار مكرر لهذا المنتج.' })
        return
      }
      if (error instanceof Error && error.message === 'PRODUCT_MEDIA_LIMIT_EXCEEDED') {
        res.status(400).json({ error: error.message, message: 'يمكن إضافة 3 صور وفيديو واحد كحد أقصى لكل منتج.' })
        return
      }
      if (error instanceof Error && error.message === 'PRODUCT_MEDIA_TOTAL_LIMIT_EXCEEDED') {
        res.status(413).json({ error: error.message, message: 'مجموع أحجام وسائط المنتج يجب ألا يتجاوز 20 ميغابايت.' })
        return
      }
      next(error)
    }
  })

  app.patch('/api/products/:productId', requireAuth, requirePermission('products.manage'), parseProductMedia, (req, res, next) => {
    const payload = parseProductPayload(req, res)
    if (res.headersSent) return
    const parsed = productUpdateSchema.safeParse(payload)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const media = parseProductMediaFiles(req, res)
    if (!media) return
    const productId = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId
    if (!productId) {
      res.status(400).json({ error: 'PRODUCT_ID_REQUIRED', message: 'معرّف المنتج غير صالح.' })
      return
    }
    const user = (req as RequestWithUser).user!
    if (parsed.data.factoryId && !hasPermission(user, 'manufacturing.manage')) {
      res.status(403).json({ error: 'FACTORY_PERMISSION_REQUIRED', message: 'لا تملك صلاحية ربط المنتج بمصنع.' })
      return
    }
    try {
      updateProduct(db, user.id, productId, { ...parsed.data, media })
      res.json({
        product: listProductsForUser(user).find(({ id }) => id === productId),
      })
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'المنتج غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'PRODUCT_MEDIA_LIMIT_EXCEEDED') {
        res.status(400).json({ error: error.message, message: 'يمكن إضافة 3 صور وفيديو واحد كحد أقصى لكل منتج.' })
        return
      }
      if (error instanceof Error && error.message === 'PRODUCT_MEDIA_TOTAL_LIMIT_EXCEEDED') {
        res.status(413).json({ error: error.message, message: 'مجموع أحجام وسائط المنتج يجب ألا يتجاوز 20 ميغابايت.' })
        return
      }
      next(error)
    }
  })

  app.delete('/api/products/:productId/media/:mediaId', requireAuth, requirePermission('products.manage'), (req, res) => {
    const productId = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId
    const mediaId = Array.isArray(req.params.mediaId) ? req.params.mediaId[0] : req.params.mediaId
    if (!productId || !mediaId) {
      res.status(400).json({ error: 'PRODUCT_MEDIA_ID_REQUIRED', message: 'معرّف المنتج أو الوسيط غير صالح.' })
      return
    }
    const deleted = deleteProductMedia(db, (req as RequestWithUser).user!.id, productId, mediaId)
    if (!deleted) {
      res.status(404).json({ error: 'PRODUCT_MEDIA_NOT_FOUND', message: 'وسيط المنتج غير موجود.' })
      return
    }
    res.status(204).end()
  })

  app.post('/api/products/:productId/variants', requireAuth, requirePermission('products.manage'), (req, res, next) => {
    const parsed = productVariantCreateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const productId = Array.isArray(req.params.productId) ? req.params.productId[0] : req.params.productId
    if (!productId) {
      res.status(400).json({ error: 'PRODUCT_ID_REQUIRED', message: 'معرّف المنتج غير صالح.' })
      return
    }
    try {
      const variantId = addProductVariant(db, (req as RequestWithUser).user!.id, productId, parsed.data)
      res.status(201).json({ variantId })
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'المنتج غير موجود.' })
        return
      }
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'PRODUCT_VARIANT_EXISTS', message: 'هذا اللون والمقاس مسجلان لهذا المنتج.' })
        return
      }
      next(error)
    }
  })

  app.post('/api/inventory/adjustments', requireAuth, requirePermission('inventory.manage'), (req, res, next) => {
    const parsed = inventoryAdjustmentSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    try {
      const adjustment = adjustInventory(db, (req as RequestWithUser).user!.id, parsed.data)
      res.status(201).json({ adjustment })
    } catch (error) {
      if (error instanceof Error && error.message === 'PRODUCT_VARIANT_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'خيار المنتج غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'INSUFFICIENT_STOCK') {
        res.status(409).json({ error: error.message, message: 'لا يمكن أن تصبح كمية المخزون أقل من صفر.' })
        return
      }
      next(error)
    }
  })

  app.patch('/api/auth/profile', requireAuth, (req, res, next) => {
    const parsed = profileUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const user = (req as RequestWithUser).user!
    const token = req.cookies?.dijla_session as string | undefined
    if (!token) {
      res.status(401).json({ error: 'AUTHENTICATION_REQUIRED', message: 'يرجى تسجيل الدخول.' })
      return
    }
    try {
      updateAccountProfile(db, user.id, {
        ...parsed.data,
        email: parsed.data.email.toLowerCase(),
        username: parsed.data.username.toLowerCase(),
      })
      const updatedUser = getSessionUser(db, token)
      if (!updatedUser) {
        res.status(401).json({ error: 'SESSION_EXPIRED', message: 'انتهت الجلسة. يرجى تسجيل الدخول مجددًا.' })
        return
      }
      res.json({ user: updatedUser })
    } catch (error) {
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'ACCOUNT_IDENTIFIER_TAKEN', message: 'اسم المستخدم أو البريد الإلكتروني مستخدم لحساب آخر.' })
        return
      }
      next(error)
    }
  })

  app.patch('/api/auth/password', requireAuth, createAsyncHandler(async (req, res) => {
    const parsed = passwordUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    if (Buffer.byteLength(parsed.data.currentPassword, 'utf8') > 72
      || Buffer.byteLength(parsed.data.newPassword, 'utf8') > 72) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG', message: 'كلمة المرور طويلة جدًا.' })
      return
    }
    const user = (req as RequestWithUser).user!
    const account = verifyPassword(db, user.email)
    if (!account || !await bcrypt.compare(parsed.data.currentPassword, account.passwordHash)) {
      res.status(400).json({ error: 'CURRENT_PASSWORD_INCORRECT', message: 'كلمة المرور الحالية غير صحيحة.' })
      return
    }
    if (await bcrypt.compare(parsed.data.newPassword, account.passwordHash)) {
      res.status(400).json({ error: 'PASSWORD_UNCHANGED', message: 'اختر كلمة مرور جديدة مختلفة عن الحالية.' })
      return
    }
    const token = req.cookies?.dijla_session as string | undefined
    if (!token) {
      res.status(401).json({ error: 'AUTHENTICATION_REQUIRED', message: 'يرجى تسجيل الدخول.' })
      return
    }
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12)
    updateAccountPassword(db, user.id, passwordHash, hashSessionToken(token))
    res.status(204).end()
  }))

  app.get('/api/permissions', requireAuth, requirePermission('roles.view'), (_req, res) => {
    res.json({ permissions: permissionCatalog })
  })

  app.get('/api/roles', requireAuth, requirePermission('roles.view'), (_req, res) => {
    res.json({ roles: listRoles(db) })
  })

  app.post('/api/roles', requireAuth, requirePermission('roles.manage'), (req, res, next) => {
    const parsed = roleSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const unknownPermission = parsed.data.permissions.find(
      (key) => !permissionCatalog.some((permission) => permission.key === key),
    )
    if (unknownPermission) {
      res.status(400).json({ error: 'UNKNOWN_PERMISSION', message: 'تم إرسال صلاحية غير معروفة.' })
      return
    }
    try {
      const id = createRole(db, (req as RequestWithUser).user!.id, parsed.data)
      res.status(201).json({ role: listRoles(db).find((role) => role.id === id) })
    } catch (error) {
      next(error)
    }
  })

  app.put('/api/roles/:roleId', requireAuth, requirePermission('roles.manage'), (req, res, next) => {
    const parsed = roleSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const unknownPermission = parsed.data.permissions.find(
      (key) => !permissionCatalog.some((permission) => permission.key === key),
    )
    if (unknownPermission) {
      res.status(400).json({ error: 'UNKNOWN_PERMISSION', message: 'تم إرسال صلاحية غير معروفة.' })
      return
    }
    const roleId = Array.isArray(req.params.roleId) ? req.params.roleId[0] : req.params.roleId
    if (!roleId) {
      res.status(400).json({ error: 'ROLE_ID_REQUIRED', message: 'معرّف الدور غير صالح.' })
      return
    }
    try {
      updateRole(db, (req as RequestWithUser).user!.id, roleId, parsed.data)
      res.json({ role: listRoles(db).find((role) => role.id === roleId) })
    } catch (error) {
      if (error instanceof Error && error.message === 'SYSTEM_ROLE_LOCKED') {
        res.status(400).json({ error: error.message, message: 'لا يمكن تعديل الأدوار الأساسية المحمية.' })
        return
      }
      if (error instanceof Error && error.message === 'ROLE_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'الدور غير موجود.' })
        return
      }
      next(error)
    }
  })

  app.get('/api/staff', requireAuth, requirePermission('staff.view'), (_req, res) => {
    res.json({ staff: listStaff(db) })
  })

  app.patch('/api/staff/:staffId', requireAuth, requirePermission('staff.manage'), (req, res, next) => {
    const parsed = staffUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const staffId = Array.isArray(req.params.staffId) ? req.params.staffId[0] : req.params.staffId
    if (!staffId) {
      res.status(400).json({ error: 'STAFF_ID_REQUIRED', message: 'معرّف الموظف غير صالح.' })
      return
    }
    try {
      updateStaff(db, (req as RequestWithUser).user!.id, staffId, parsed.data)
      res.json({ staff: listStaff(db).find((staff) => staff.id === staffId) })
    } catch (error) {
      if (error instanceof Error && error.message === 'STAFF_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'الموظف غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'GENERAL_MANAGER_PROTECTED') {
        res.status(400).json({ error: error.message, message: 'لا يمكن تعديل حساب المدير العام الأساسي.' })
        return
      }
      if (error instanceof Error && error.message === 'ROLE_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'الدور المحدد غير موجود.' })
        return
      }
      next(error)
    }
  })

  app.post('/api/staff', requireAuth, requirePermission('staff.manage'), createAsyncHandler(async (req, res) => {
    const parsed = staffSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    if (Buffer.byteLength(parsed.data.password, 'utf8') > 72) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG', message: 'كلمة المرور طويلة جدًا.' })
      return
    }
    try {
      const id = createStaff(db, (req as RequestWithUser).user!.id, {
        ...parsed.data,
        email: parsed.data.email.toLowerCase(),
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
      })
      res.status(201).json({ staff: listStaff(db).find((staff) => staff.id === id) })
    } catch (error) {
      if (error instanceof Error && error.message === 'GENERAL_MANAGER_ROLE_LOCKED') {
        res.status(400).json({ error: error.message, message: 'حساب المدير العام الأول لا يضاف من شاشة الموظفين.' })
        return
      }
      if (error instanceof Error && error.message === 'ROLE_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'الدور المحدد غير موجود.' })
        return
      }
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS', message: 'يوجد حساب بهذا البريد الإلكتروني.' })
        return
      }
      throw error
    }
  }))

  app.patch('/api/staff/:staffId/status', requireAuth, requirePermission('staff.manage'), (req, res) => {
    const parsed = staffStatusSchema.safeParse(req.body)
    if (!parsed.success) {
      sendValidationError(res, parsed.error)
      return
    }
    const staffId = Array.isArray(req.params.staffId) ? req.params.staffId[0] : req.params.staffId
    if (!staffId) {
      res.status(400).json({ error: 'STAFF_ID_REQUIRED', message: 'معرّف الموظف غير صالح.' })
      return
    }
    try {
      setStaffStatus(db, (req as RequestWithUser).user!.id, staffId, parsed.data.status)
      res.json({ staff: listStaff(db).find((staff) => staff.id === staffId) })
    } catch (error) {
      if (error instanceof Error && error.message === 'STAFF_NOT_FOUND') {
        res.status(404).json({ error: error.message, message: 'الموظف غير موجود.' })
        return
      }
      if (error instanceof Error && error.message === 'GENERAL_MANAGER_PROTECTED') {
        res.status(400).json({ error: error.message, message: 'لا يمكن إيقاف حساب المدير العام الأساسي.' })
        return
      }
      throw error
    }
  })

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      sendValidationError(res, error)
      return
    }
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
      res.status(409).json({ error: 'DUPLICATE_VALUE', message: 'توجد قيمة مستخدمة مسبقًا.' })
      return
    }
    console.error('Unhandled API error:', error)
    res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'حدث خطأ داخلي. يرجى المحاولة لاحقًا.' })
  }
  app.use(errorHandler)
  return app
}
