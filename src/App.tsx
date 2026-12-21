import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  ArrowUpLeft,
  ArrowUpRight,
  Bell,
  Boxes,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  ClipboardList,
  Command,
  Edit3,
  Download,
  Filter,
  Globe2,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquareText,
  Moon,
  MoreHorizontal,
  Package,
  PackageSearch,
  Palette,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Truck,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react'
import AuthGate, { type AuthUser } from './auth/AuthGate'
import DemoAuthGate from './demo/DemoAuthGate'
import { getDemoProductMediaUrl } from './demo/commerce'
import AccountSettings from './features/account/AccountSettings'
import StaffManagement from './features/staff/StaffManagement'
import ManufacturingManagement from './features/manufacturing/ManufacturingManagement'
import TraderManagement from './features/traders/TraderManagement'
import ReportsManagement from './features/reports/ReportsManagement'
import SupportManagement from './features/support/SupportManagement'
import WhatsAppSetup from './features/integrations/WhatsAppSetup'
import { apiRequest, downloadFile } from './lib/api'
import { useBodyScrollLock } from './lib/useBodyScrollLock'
import './App.css'

function productMediaUrl(productId: string, mediaId: string): string {
  return import.meta.env.VITE_DEMO_MODE === 'true'
    ? getDemoProductMediaUrl(productId, mediaId)
    : `/api/products/${productId}/media/${mediaId}`
}

type SectionKey =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'traders'
  | 'manufacturing'
  | 'delivery'
  | 'finance'
  | 'staff'
  | 'reports'
  | 'support'
  | 'whatsapp'

type AccentTheme = 'emerald' | 'ocean' | 'violet' | 'amber' | 'rose'

type ProductVariant = {
  id: string
  color: string
  size: string
  stock: number | null
}

type ProductMedia = {
  id: string
  kind: 'image' | 'video'
  contentType: string
  size: number
}

type Product = {
  id: string
  name: string
  category: string
  description: string
  customsDetails: string
  customsFeePerUnit: number | null
  shippingFeePerUnit: number | null
  factoryId: string | null
  factoryName: string | null
  wholesalePrice: number | null
  minimumOrderQuantity: number
  totalStock: number | null
  variants: ProductVariant[]
  media: ProductMedia[]
  createdAt: string
}

type Factory = {
  id: string
  name: string
  active: boolean
}

type ProductDraftVariant = { color: string; size: string; stock: number }
type ProductDialogMode = 'create' | 'edit' | 'variant' | 'stock'

type OrderLine = {
  productName: string
  color: string
  size: string
  customsDetails: string
  customsFeePerUnit: number | null
  shippingFeePerUnit: number | null
  customsTotal: number | null
  unitPrice: number | null
  quantity: number
  lineTotal: number | null
}

type OrderPayment = {
  id: string
  stage: 'upfront' | 'balance'
  amount: number
  method: 'cash' | 'bank_transfer' | 'card' | 'other'
  reference: string
  receivedAt: string
}

type Order = {
  id: string
  orderNumber: string
  traderName: string | null
  companyName: string | null
  traderId: string | null
  email: string | null
  businessLocation: string | null
  hasBusinessPhoto: boolean
  requiresTraderReview: boolean
  status: 'submitted' | 'confirmed' | 'processing' | 'completed' | 'cancelled'
  deliveryMethod: 'company_pickup' | 'trader_company'
  deliveryStatus: OrderDeliveryStatus | null
  deliveryAddress: string
  carrier: string
  trackingNumber: string
  deliveryNotes: string
  shippingCost: number | null
  productShippingAmount: number | null
  customsAmount: number | null
  totalAmount: number | null
  subtotal: number | null
  deferredPercent: number | null
  upfrontPercent: number | null
  upfrontAmount: number | null
  balanceAmount: number | null
  amountReceived: number | null
  remainingAmount: number | null
  upfrontPaymentRequired: boolean
  upfrontPaid: boolean
  balancePaid: boolean
  handoverPaymentComplete: boolean
  shippedAt: string | null
  readyForPickupAt: string | null
  arrivedInIraqAt: string | null
  deliveredAt: string | null
  createdAt: string
  payments: OrderPayment[]
  items: OrderLine[]
}

type OrderDeliveryStatus = 'pending' | 'preparing' | 'in_transit' | 'arrived_in_iraq' | 'ready_for_pickup' | 'delivered'

type StaffNotification = {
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
const navigation: { key: SectionKey; label: string; icon: LucideIcon }[] = [
  { key: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard },
  { key: 'orders', label: 'الطلبات', icon: ClipboardList },
  { key: 'products', label: 'المنتجات والمخزون', icon: Package },
  { key: 'traders', label: 'التجار', icon: Users },
  { key: 'manufacturing', label: 'التصنيع الخاص', icon: Sparkles },
  { key: 'delivery', label: 'التوصيل والتسليم', icon: Truck },
  { key: 'finance', label: 'المالية والفواتير', icon: Wallet },
  { key: 'staff', label: 'الموظفون والصلاحيات', icon: ShieldCheck },
  { key: 'reports', label: 'التقارير', icon: Boxes },
  { key: 'support', label: 'الدعم الفني', icon: MessageSquareText },
  { key: 'whatsapp', label: 'ربط واتساب', icon: MessageCircle },
]

const translations: Record<
  'ar' | 'en',
  {
    nav: Record<SectionKey, string>
    welcome: string
    subtitle: string
    search: string
    searchPlaceholder: string
    newOrder: string
    totalSales: string
    newOrders: string
    awaitingPayment: string
    activeTraders: string
    vsLastMonth: string
    revenue: string
    last7days: string
    ordersTitle: string
    viewAll: string
    trader: string
    orderNo: string
    items: string
    amount: string
    status: string
    date: string
    latestActivity: string
    stock: string
    available: string
    lowStock: string
    addProduct: string
    dashboard: string
    notifications: string
    settings: string
    cancel: string
    save: string
    noResults: string
  }
> = {
  ar: {
    nav: {
      dashboard: 'الرئيسية',
      orders: 'الطلبات',
      products: 'المنتجات والمخزون',
      traders: 'التجار',
      manufacturing: 'التصنيع الخاص',
      delivery: 'التوصيل والتسليم',
      finance: 'المالية والفواتير',
      staff: 'الموظفون والصلاحيات',
      reports: 'التقارير',
      support: 'الدعم الفني',
      whatsapp: 'ربط واتساب',
    },
    welcome: 'أهلًا بك',
    subtitle: 'إليك نظرة سريعة على أداء متجرك اليوم.',
    search: 'بحث',
    searchPlaceholder: 'ابحث عن طلب، تاجر، أو منتج...',
    newOrder: 'طلب جديد',
    totalSales: 'إجمالي المبيعات',
    newOrders: 'الطلبات الجديدة',
    awaitingPayment: 'بانتظار الدفعة',
    activeTraders: 'التجار النشطون',
    vsLastMonth: 'مقارنة بالشهر الماضي',
    revenue: 'نظرة على الإيرادات',
    last7days: 'آخر ٧ أيام',
    ordersTitle: 'أحدث الطلبات',
    viewAll: 'عرض الكل',
    trader: 'التاجر',
    orderNo: 'رقم الطلب',
    items: 'المنتجات',
    amount: 'الإجمالي',
    status: 'الحالة',
    date: 'التاريخ',
    latestActivity: 'آخر النشاطات',
    stock: 'المخزون',
    available: 'متاح',
    lowStock: 'مخزون منخفض',
    addProduct: 'إضافة منتج',
    dashboard: 'لوحة التحكم',
    notifications: 'الإشعارات',
    settings: 'الإعدادات',
    cancel: 'إلغاء',
    save: 'حفظ المنتج',
    noResults: 'لا توجد نتائج مطابقة.',
  },
  en: {
    nav: {
      dashboard: 'Overview',
      orders: 'Orders',
      products: 'Products & stock',
      traders: 'Traders',
      manufacturing: 'Private label',
      delivery: 'Delivery',
      finance: 'Finance & invoices',
      staff: 'Staff & permissions',
      reports: 'Reports',
      support: 'Technical support',
      whatsapp: 'WhatsApp setup',
    },
    welcome: 'Welcome',
    subtitle: 'Here is a quick look at your store today.',
    search: 'Search',
    searchPlaceholder: 'Search orders, traders, or products...',
    newOrder: 'New order',
    totalSales: 'Total sales',
    newOrders: 'New orders',
    awaitingPayment: 'Awaiting payment',
    activeTraders: 'Active traders',
    vsLastMonth: 'vs. last month',
    revenue: 'Revenue overview',
    last7days: 'Last 7 days',
    ordersTitle: 'Recent orders',
    viewAll: 'View all',
    trader: 'Trader',
    orderNo: 'Order ID',
    items: 'Items',
    amount: 'Total',
    status: 'Status',
    date: 'Date',
    latestActivity: 'Recent activity',
    stock: 'Inventory',
    available: 'In stock',
    lowStock: 'Low stock',
    addProduct: 'Add product',
    dashboard: 'Dashboard',
    notifications: 'Notifications',
    settings: 'Settings',
    cancel: 'Cancel',
    save: 'Save product',
    noResults: 'No matching results.',
  },
}

const sectionDescriptions: Record<SectionKey, { ar: string; en: string }> = {
  dashboard: { ar: 'إليك نظرة سريعة على أداء متجرك اليوم.', en: 'A quick overview of your store today.' },
  orders: { ar: 'تابع الطلبات ومراحل تجهيزها وتسليمها.', en: 'Track order review, preparation, and delivery.' },
  products: { ar: 'أدر المنتجات، خياراتها، أسعار الجملة ومستويات المخزون.', en: 'Manage products, variants, wholesale prices, and stock.' },
  traders: { ar: 'راجع حسابات التجار وطلبات الانضمام والتصنيف.', en: 'Review trader accounts, applications, and tiers.' },
  manufacturing: { ar: 'تابع طلبات التصنيع والعلامات التجارية الخاصة.', en: 'Track private-label and custom manufacturing requests.' },
  delivery: { ar: 'تابع الشحنات والاستلام والدفعات عند التسليم.', en: 'Manage shipments, handovers, and delivery payments.' },
  finance: { ar: 'الفواتير، الدفعات المقدمة والمبالغ المتبقية.', en: 'Review invoices, deposits, and outstanding balances.' },
  staff: { ar: 'أنشئ حسابات الموظفين واضبط مسمياتهم الوظيفية وصلاحياتهم.', en: 'Create staff accounts and manage job titles and access.' },
  reports: { ar: 'مؤشرات وتقارير المبيعات والمخزون وأداء التجار.', en: 'Review sales, inventory, and trader reports.' },
  support: { ar: 'تابع استفسارات التجار ورد عليها من سجل دعم موحد.', en: 'Review and reply to trader requests in one support queue.' },
  whatsapp: { ar: 'إرشادات إعداد WhatsApp Business ومتطلبات الربط الآمن.', en: 'WhatsApp Business setup guidance and secure connection requirements.' },
}

function hasSectionAccess(user: AuthUser, section: SectionKey): boolean {
  if (section === 'products') {
    return ['products.view', 'inventory.view', 'catalog.view'].some((permission) =>
      user.permissions.includes(permission),
    )
  }
  if (section === 'staff') {
    return user.permissions.includes('staff.view') && user.permissions.includes('roles.view')
  }
  const permissionBySection: Record<Exclude<SectionKey, 'products' | 'staff'>, string> = {
    dashboard: 'dashboard.view',
    orders: 'orders.view',
    traders: 'traders.view',
    manufacturing: 'manufacturing.view',
    delivery: 'delivery.view',
    finance: 'finance.view',
    reports: 'reports.view',
    support: 'support.view',
    whatsapp: 'roles.manage',
  }
  if (section === 'orders') {
    return ['orders.view', 'orders.manage'].some((permission) => user.permissions.includes(permission))
  }
  if (section === 'finance') {
    return ['finance.view', 'finance.manage'].some((permission) => user.permissions.includes(permission))
  }
  if (section === 'delivery') {
    return ['delivery.view', 'delivery.manage'].some((permission) => user.permissions.includes(permission))
  }
  if (section === 'manufacturing') {
    return ['manufacturing.view', 'manufacturing.manage'].some((permission) => user.permissions.includes(permission))
  }
  if (section === 'support') {
    return ['support.view', 'support.manage'].some((permission) => user.permissions.includes(permission))
  }
  return user.permissions.includes(permissionBySection[section])
}

function getSavedPreference<T extends string>(key: string, choices: readonly T[], fallback: T): T {
  try {
    const stored = localStorage.getItem(key)
    return choices.find((choice) => choice === stored) ?? fallback
  } catch (error) {
    console.error(`Unable to read display preference "${key}":`, error)
    return fallback
  }
}

function LogoMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 42 42" fill="none">
        <path
          d="M7.5 24.5c4.2-6.7 8.7-10.1 13.5-10.1s9.3 3.4 13.5 10.1"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M8.2 29.8c4-3 8.3-4.5 12.8-4.5s8.8 1.5 12.8 4.5M14.2 34.2c2.1-1 4.4-1.5 6.8-1.5s4.7.5 6.8 1.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path d="M21 5.5v5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  )
}

function DashboardApp({
  user,
  onLogout,
  onUserUpdated,
}: {
  user: AuthUser
  onLogout: () => Promise<void>
  onUserUpdated: (user: AuthUser) => void
}) {
  const [language, setLanguage] = useState<'ar' | 'en'>(() =>
    getSavedPreference('dijla-language', ['ar', 'en'], 'ar'),
  )
  const [todayDate] = useState(() => new Date())
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    getSavedPreference('dijla-theme', ['dark', 'light'], getSavedPreference('dijla-trader-theme', ['dark', 'light'], 'dark')),
  )
  const [accent, setAccent] = useState<AccentTheme>(() =>
    getSavedPreference('dijla-accent', ['emerald', 'ocean', 'violet', 'amber', 'rose'], getSavedPreference('dijla-trader-accent', ['emerald', 'ocean', 'violet', 'amber', 'rose'], 'emerald')),
  )
  const [activeSection, setActiveSection] = useState<SectionKey>(() =>
    navigation.find(({ key }) => hasSectionAccess(user, key))?.key ?? 'products',
  )
  const [search, setSearch] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [notifications, setNotifications] = useState<StaffNotification[]>([])
  const [notificationsError, setNotificationsError] = useState('')
  const [products, setProducts] = useState<Product[]>([])
  const [factories, setFactories] = useState<Factory[]>([])
  const [factoriesError, setFactoriesError] = useState('')
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [showAccountSettings, setShowAccountSettings] = useState(false)
  const [productDialog, setProductDialog] = useState<ProductDialogMode | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [orderActionError, setOrderActionError] = useState('')
  const [savingOrderAction, setSavingOrderAction] = useState(false)
  const [downloadingInvoice, setDownloadingInvoice] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<OrderPayment['method']>('cash')
  const [paymentReference, setPaymentReference] = useState('')
  const [deferredPercentDraft, setDeferredPercentDraft] = useState('30')
  const [deliveryDraft, setDeliveryDraft] = useState({
    deliveryAddress: '',
    carrier: '',
    trackingNumber: '',
    deliveryNotes: '',
    shippingCost: '0',
  })
  const [mobileSidebar, setMobileSidebar] = useState(false)
  const [toast, setToast] = useState('')
  const [productDraft, setProductDraft] = useState({
    name: '',
    category: '',
    description: '',
    customsDetails: '',
    customsFeePerUnit: '0',
    shippingFeePerUnit: '0',
    factoryId: '',
    wholesalePrice: '',
    minimumOrderQuantity: '1',
  })
  const [productMediaFiles, setProductMediaFiles] = useState<File[]>([])
  const [variantDrafts, setVariantDrafts] = useState<ProductDraftVariant[]>([{ color: '', size: '', stock: 0 }])
  const [variantDraft, setVariantDraft] = useState({ color: '', size: '' })
  const [stockDraft, setStockDraft] = useState({ variantId: '', delta: '', reason: '' })
  const [savingProduct, setSavingProduct] = useState(false)
  const [productActionError, setProductActionError] = useState('')
  useBodyScrollLock(Boolean(showAccountSettings || productDialog || selectedOrder))
  const t = translations[language]
  const isEnglish = language === 'en'
  const canManageProducts = user.permissions.includes('products.manage')
  const canManageInventory = user.permissions.includes('inventory.manage')
  const canSeeInventory = user.permissions.includes('inventory.view') || canManageInventory
  const canSeeFinance = user.permissions.includes('finance.view') || user.permissions.includes('finance.manage')
  const canManageFinance = user.permissions.includes('finance.manage')
  const canManagePaymentTerms = user.permissions.includes('finance.terms.manage')
  const canManageDelivery = user.permissions.includes('delivery.manage')
  const canViewDelivery = user.permissions.includes('delivery.view') || canManageDelivery
  const canSeeOrders = user.permissions.includes('orders.view') || user.permissions.includes('orders.manage')
  const canManageManufacturing = user.permissions.includes('manufacturing.manage')
  const canReviewTraders = user.permissions.includes('traders.review')
  const canManageSupport = user.permissions.includes('support.manage')
  const canLoadOrders = canSeeOrders || canSeeFinance || canViewDelivery
  const canAccessProducts = [
    'products.view',
    'products.manage',
    'inventory.view',
    'inventory.manage',
    'catalog.view',
  ].some((permission) => user.permissions.includes(permission))
  const catalogOnly = user.permissions.includes('catalog.view')
    && !user.permissions.includes('products.view')
    && !user.permissions.includes('inventory.view')
  const visibleNavigation = navigation.filter(({ key }) => hasSectionAccess(user, key))

  useEffect(() => {
    if (!canManageManufacturing) return
    let active = true
    void apiRequest<{ factories: Factory[] }>('/api/factories')
      .then((response) => {
        if (active) {
          setFactories(response.factories)
          setFactoriesError('')
        }
      })
      .catch((error: unknown) => {
        if (active) setFactoriesError(error instanceof Error ? error.message : 'تعذر تحميل المصانع.')
      })
    return () => { active = false }
  }, [canManageManufacturing])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = isEnglish ? 'ltr' : 'rtl'
  }, [isEnglish, language])

  const loadProducts = useCallback(async () => {
    if (!canAccessProducts) return
    setProductsLoading(true)
    setProductsError('')
    try {
      const response = await apiRequest<{ products: Product[] }>('/api/products')
      setProducts(response.products)
    } catch (error) {
      setProductsError(error instanceof Error ? error.message : 'تعذر تحميل المنتجات.')
    } finally {
      setProductsLoading(false)
    }
  }, [canAccessProducts])

  useEffect(() => {
    if (!canAccessProducts) return
    // Product data is fetched asynchronously and then synchronized into the catalog state.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadProducts()
  }, [canAccessProducts, loadProducts])

  const loadOrders = useCallback(async (): Promise<Order[]> => {
    if (!canLoadOrders) return []
    setOrdersLoading(true)
    setOrdersError('')
    try {
      const response = await apiRequest<{ orders: Order[] }>('/api/orders')
      setOrders(response.orders)
      return response.orders
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : (isEnglish ? 'Could not load orders.' : 'تعذر تحميل الطلبات.'))
      return []
    } finally {
      setOrdersLoading(false)
    }
  }, [canLoadOrders, isEnglish])

  useEffect(() => {
    if (!canLoadOrders) return
    // Load only orders permitted for the signed-in staff account.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadOrders()
  }, [canLoadOrders, loadOrders])

  const loadNotifications = useCallback(async () => {
    try {
      const response = await apiRequest<{ notifications: StaffNotification[] }>('/api/notifications')
      setNotifications(response.notifications)
      setNotificationsError('')
    } catch (error) {
      setNotificationsError(error instanceof Error
        ? error.message
        : (isEnglish ? 'Could not load notifications.' : 'تعذر تحميل الإشعارات.'))
    }
  }, [isEnglish])

  useEffect(() => {
    // Keep arrival notices current while the staff workspace is open.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadNotifications()
    const interval = window.setInterval(() => void loadNotifications(), 30_000)
    return () => window.clearInterval(interval)
  }, [loadNotifications])

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return orders
    return orders.filter((order) =>
      `${order.orderNumber} ${order.traderName ?? ''} ${order.companyName ?? ''} ${order.status} ${order.deliveryAddress} ${order.carrier} ${order.trackingNumber} ${order.deliveryStatus ?? ''} ${order.items.map((item) => item.productName).join(' ')}`
        .toLocaleLowerCase()
        .includes(term),
    )
  }, [orders, search])

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return products
    return products.filter((product) => {
      const variants = product.variants.map(({ color, size }) => `${color} ${size}`).join(' ')
      return `${product.name} ${product.category} ${product.description} ${variants}`
        .toLocaleLowerCase()
        .includes(term)
    })
  }, [products, search])

  const activeTitle = t.nav[activeSection]
  const isDashboard = activeSection === 'dashboard'
  const isProductSection = activeSection === 'products'
  const isOrderSection = activeSection === 'orders'

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2800)
  }

  const persistPreference = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value)
    } catch (error) {
      console.error(`Could not persist display preference "${key}":`, error)
      setToast(isEnglish ? 'Could not save your display preferences.' : 'تعذر حفظ تفضيلات العرض على هذا الجهاز.')
    }
  }

  const toggleLanguage = () => {
    const nextLanguage = isEnglish ? 'ar' : 'en'
    setLanguage(nextLanguage)
    persistPreference('dijla-language', nextLanguage)
  }

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    persistPreference('dijla-theme', nextTheme)
  }

  const changeAccent = (nextAccent: AccentTheme) => {
    setAccent(nextAccent)
    persistPreference('dijla-accent', nextAccent)
  }

  const resetProductDraft = () => {
    setProductDraft({
      name: '',
      category: '',
      description: '',
      customsDetails: '',
      customsFeePerUnit: '0',
      shippingFeePerUnit: '0',
      factoryId: '',
      wholesalePrice: '',
      minimumOrderQuantity: '1',
    })
    setVariantDrafts([{ color: '', size: '', stock: 0 }])
    setProductMediaFiles([])
    setSelectedProduct(null)
    setProductActionError('')
  }

  const openNewProduct = () => {
    resetProductDraft()
    setProductDialog('create')
  }

  const openEditProduct = (product: Product) => {
    setSelectedProduct(product)
    setProductMediaFiles([])
    setProductDraft({
      name: product.name,
      category: product.category,
      description: product.description,
      customsDetails: product.customsDetails,
      customsFeePerUnit: product.customsFeePerUnit?.toString() ?? '0',
      shippingFeePerUnit: product.shippingFeePerUnit?.toString() ?? '0',
      factoryId: product.factoryId ?? '',
      wholesalePrice: product.wholesalePrice?.toString() ?? '',
      minimumOrderQuantity: product.minimumOrderQuantity.toString(),
    })
    setProductActionError('')
    setProductDialog('edit')
  }

  const handleProductMediaSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!files.length) return

    const allFiles = [...productMediaFiles, ...files]
    const currentMedia = selectedProduct?.media ?? []
    const images = currentMedia.filter(({ kind }) => kind === 'image').length
      + allFiles.filter(({ type }) => type.startsWith('image/')).length
    const videos = currentMedia.filter(({ kind }) => kind === 'video').length
      + allFiles.filter(({ type }) => type.startsWith('video/')).length
    const totalSize = currentMedia.reduce((total, { size }) => total + size, 0)
      + allFiles.reduce((total, file) => total + file.size, 0)
    const invalidType = files.some(({ type }) => ![
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
    ].includes(type))
    const oversizedImage = files.some((file) => file.type.startsWith('image/') && file.size > 5 * 1024 * 1024)
    const oversizedVideo = files.some((file) => file.type.startsWith('video/') && file.size > 10 * 1024 * 1024)

    if (invalidType || images > 3 || videos > 1 || totalSize > 20 * 1024 * 1024 || oversizedImage || oversizedVideo) {
      setProductActionError(isEnglish
        ? 'Use up to 3 JPG, PNG, or WebP images (5 MB each) and 1 MP4/WebM video (10 MB). Total media is limited to 20 MB.'
        : 'يمكن إضافة 3 صور JPG أو PNG أو WebP (5 ميغابايت للصورة) وفيديو MP4 أو WebM واحد (10 ميغابايت)، بمجموع لا يتجاوز 20 ميغابايت.')
      return
    }

    setProductActionError('')
    setProductMediaFiles(allFiles)
  }

  const handleDeleteProductMedia = async (mediaId: string) => {
    if (!selectedProduct) return
    setSavingProduct(true)
    setProductActionError('')
    try {
      await apiRequest(`/api/products/${selectedProduct.id}/media/${mediaId}`, { method: 'DELETE' })
      setSelectedProduct((current) => current && ({
        ...current,
        media: current.media.filter(({ id }) => id !== mediaId),
      }))
      await loadProducts()
    } catch (error) {
      setProductActionError(error instanceof Error
        ? error.message
        : (isEnglish ? 'Could not remove this media.' : 'تعذر حذف هذا الوسيط.'))
    } finally {
      setSavingProduct(false)
    }
  }

  const openNewVariant = (product: Product) => {
    setSelectedProduct(product)
    setVariantDraft({ color: '', size: '' })
    setProductActionError('')
    setProductDialog('variant')
  }

  const openStockAdjustment = (product: Product) => {
    setSelectedProduct(product)
    setStockDraft({
      variantId: product.variants[0]?.id ?? '',
      delta: '',
      reason: '',
    })
    setProductActionError('')
    setProductDialog('stock')
  }

  const handlePrimaryAction = () => {
    if (activeSection === 'products') {
      if (canManageProducts) openNewProduct()
      return
    }
    if (activeSection === 'traders') {
      showToast(isEnglish ? 'New trader review opened.' : 'تم فتح قائمة مراجعة طلبات التجار.')
      return
    }
    showToast(isEnglish ? 'New order draft created.' : 'تم إنشاء مسودة طلب جديدة.')
  }

  const handleSaveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const wholesalePrice = Number(productDraft.wholesalePrice)
    const minimumOrderQuantity = Number(productDraft.minimumOrderQuantity)
    const customsFeePerUnit = Number(productDraft.customsFeePerUnit)
    const shippingFeePerUnit = Number(productDraft.shippingFeePerUnit)
    if (!Number.isSafeInteger(wholesalePrice) || wholesalePrice < 1
      || !Number.isSafeInteger(minimumOrderQuantity) || minimumOrderQuantity < 1
      || !Number.isSafeInteger(customsFeePerUnit) || customsFeePerUnit < 0
      || !Number.isSafeInteger(shippingFeePerUnit) || shippingFeePerUnit < 0) {
      setProductActionError(isEnglish ? 'Enter valid IQD prices, customs fees, and a minimum quantity.' : 'أدخل أسعارًا ورسوم تخليص صحيحة وحدًا أدنى صحيحًا.')
      return
    }
    setSavingProduct(true)
    setProductActionError('')
    try {
      const input = {
        ...productDraft,
        wholesalePrice,
        minimumOrderQuantity,
        customsFeePerUnit,
        shippingFeePerUnit,
        factoryId: productDraft.factoryId || null,
      }
      const body = new FormData()
      body.set('product', JSON.stringify(input))
      for (const file of productMediaFiles) body.append('media', file)
      if (productDialog === 'edit' && selectedProduct) {
        await apiRequest(`/api/products/${selectedProduct.id}`, {
          method: 'PATCH',
          body,
        })
      } else {
        body.set('product', JSON.stringify({
          ...input,
          variants: variantDrafts.map((variant) => ({
            ...variant,
            stock: canManageInventory ? variant.stock : 0,
          })),
        }))
        await apiRequest('/api/products', {
          method: 'POST',
          body,
        })
      }
      setProductDialog(null)
      setProductMediaFiles([])
      await loadProducts()
      showToast(isEnglish ? 'Product saved to the catalog.' : 'تم حفظ المنتج في الكتالوج.')
    } catch (error) {
      setProductActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not save product.' : 'تعذر حفظ المنتج.'))
    } finally {
      setSavingProduct(false)
    }
  }

  const handleSaveVariant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedProduct) return
    setSavingProduct(true)
    setProductActionError('')
    try {
      await apiRequest(`/api/products/${selectedProduct.id}/variants`, {
        method: 'POST',
        body: JSON.stringify(variantDraft),
      })
      setProductDialog(null)
      await loadProducts()
      showToast(isEnglish ? 'Product option added.' : 'تمت إضافة خيار المنتج.')
    } catch (error) {
      setProductActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not add option.' : 'تعذر إضافة الخيار.'))
    } finally {
      setSavingProduct(false)
    }
  }

  const handleStockAdjustment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const delta = Number(stockDraft.delta)
    if (!selectedProduct || !Number.isSafeInteger(delta) || delta === 0) {
      setProductActionError(isEnglish ? 'Enter a non-zero whole number.' : 'أدخل كمية صحيحة لا تساوي صفرًا.')
      return
    }
    setSavingProduct(true)
    setProductActionError('')
    try {
      await apiRequest('/api/inventory/adjustments', {
        method: 'POST',
        body: JSON.stringify({ ...stockDraft, delta }),
      })
      setProductDialog(null)
      await loadProducts()
      showToast(isEnglish ? 'Inventory was adjusted and logged.' : 'تم تعديل المخزون وتوثيق الحركة.')
    } catch (error) {
      setProductActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not adjust inventory.' : 'تعذر تعديل المخزون.'))
    } finally {
      setSavingProduct(false)
    }
  }

  const openOrder = (orderId: string) => {
    const order = orders.find(({ id }) => id === orderId)
    if (order) {
      setSelectedOrder(order)
      setDeferredPercentDraft(String(order.deferredPercent ?? 30))
      setDeliveryDraft({
        deliveryAddress: order.deliveryAddress,
        carrier: order.carrier,
        trackingNumber: order.trackingNumber,
        deliveryNotes: order.deliveryNotes,
        shippingCost: String(order.shippingCost ?? 0),
      })
      setOrderActionError('')
    }
  }

  const refreshSelectedOrder = async (orderId: string) => {
    const refreshedOrders = await loadOrders()
    const refreshedOrder = refreshedOrders.find(({ id }) => id === orderId)
    if (refreshedOrder) {
      setSelectedOrder(refreshedOrder)
      setDeferredPercentDraft(String(refreshedOrder.deferredPercent ?? 30))
      setDeliveryDraft({
        deliveryAddress: refreshedOrder.deliveryAddress,
        carrier: refreshedOrder.carrier,
        trackingNumber: refreshedOrder.trackingNumber,
        deliveryNotes: refreshedOrder.deliveryNotes,
        shippingCost: String(refreshedOrder.shippingCost ?? 0),
      })
    }
    await loadNotifications()
  }

  const handleRecordPayment = async (stage: OrderPayment['stage']) => {
    if (!selectedOrder) return
    setSavingOrderAction(true)
    setOrderActionError('')
    try {
      await apiRequest(`/api/orders/${selectedOrder.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({ stage, method: paymentMethod, reference: paymentReference }),
      })
      await refreshSelectedOrder(selectedOrder.id)
      setPaymentReference('')
      showToast(isEnglish ? 'Payment was recorded.' : 'تم تسجيل الدفعة.')
    } catch (error) {
      setOrderActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not record payment.' : 'تعذر تسجيل الدفعة.'))
    } finally {
      setSavingOrderAction(false)
    }
  }

  const handleUpdatePaymentTerms = async () => {
    if (!selectedOrder) return
    const deferredPercent = Number(deferredPercentDraft)
    if (!deferredPercentDraft.trim() || !Number.isInteger(deferredPercent) || deferredPercent < 0 || deferredPercent > 100) {
      setOrderActionError(isEnglish ? 'Enter a whole percentage from 0 to 100.' : 'أدخل نسبة صحيحة بين ٠ و١٠٠.')
      return
    }
    setSavingOrderAction(true)
    setOrderActionError('')
    try {
      await apiRequest(`/api/orders/${selectedOrder.id}/payment-terms`, {
        method: 'PATCH',
        body: JSON.stringify({ deferredPercent }),
      })
      await refreshSelectedOrder(selectedOrder.id)
      showToast(isEnglish ? 'Payment terms were updated for this trader.' : 'تم تحديث شروط الأجل لهذا التاجر.')
    } catch (error) {
      setOrderActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not update payment terms.' : 'تعذر تحديث شروط الأجل.'))
    } finally {
      setSavingOrderAction(false)
    }
  }

  const handleMarkOrderArrival = async () => {
    if (!selectedOrder) return
    setSavingOrderAction(true)
    setOrderActionError('')
    try {
      await apiRequest(`/api/orders/${selectedOrder.id}/arrival`, { method: 'POST' })
      await refreshSelectedOrder(selectedOrder.id)
      showToast(isEnglish ? 'Arrival was recorded and the delivery team was notified.' : 'تم تسجيل الوصول وإشعار فريق التسليم.')
    } catch (error) {
      setOrderActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not record arrival.' : 'تعذر تسجيل الوصول.'))
    } finally {
      setSavingOrderAction(false)
    }
  }

  const handleUpdateDelivery = async (status?: Exclude<OrderDeliveryStatus, 'pending' | 'arrived_in_iraq'>) => {
    if (!selectedOrder) return
    const shippingCost = Number(deliveryDraft.shippingCost)
    if (!Number.isSafeInteger(shippingCost) || shippingCost < 0) {
      setOrderActionError(isEnglish ? 'Enter a whole, non-negative delivery fee in IQD.' : 'أدخل أجور توصيل صحيحة بالدينار، ولا تقل عن صفر.')
      return
    }
    setSavingOrderAction(true)
    setOrderActionError('')
    try {
      await apiRequest(`/api/orders/${selectedOrder.id}/delivery`, {
        method: 'PATCH',
        body: JSON.stringify({ ...deliveryDraft, shippingCost, ...(status ? { status } : {}) }),
      })
      await refreshSelectedOrder(selectedOrder.id)
      showToast(isEnglish ? 'Delivery details were updated.' : 'تم تحديث تفاصيل التسليم.')
    } catch (error) {
      setOrderActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not update delivery details.' : 'تعذر تحديث تفاصيل التسليم.'))
    } finally {
      setSavingOrderAction(false)
    }
  }

  const handleOpenNotification = async (notification: StaffNotification) => {
    try {
      await apiRequest(`/api/notifications/${notification.id}/read`, { method: 'PATCH' })
      setNotifications((current) => current.map((item) =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
      ))
      if (notification.kind === 'manufacturing') {
        setActiveSection('manufacturing')
      } else {
        const refreshedOrders = await loadOrders()
        const order = notification.orderId
          ? refreshedOrders.find(({ id }) => id === notification.orderId)
          : undefined
        setActiveSection('orders')
        if (order) {
          setSelectedOrder(order)
          setDeliveryDraft({
            deliveryAddress: order.deliveryAddress,
            carrier: order.carrier,
            trackingNumber: order.trackingNumber,
            deliveryNotes: order.deliveryNotes,
            shippingCost: String(order.shippingCost ?? 0),
          })
        }
      }
      setShowNotifications(false)
    } catch (error) {
      setNotificationsError(error instanceof Error
        ? error.message
        : (isEnglish ? 'Could not open this notification.' : 'تعذر فتح هذا الإشعار.'))
    }
  }

  const handleDownloadInvoice = async () => {
    if (!selectedOrder) return
    setDownloadingInvoice(true)
    setOrderActionError('')
    try {
      await downloadFile(
        `/api/orders/${selectedOrder.id}/invoice.xlsx`,
        `${selectedOrder.orderNumber}.xlsx`,
      )
    } catch (error) {
      setOrderActionError(error instanceof Error ? error.message : (isEnglish ? 'Could not download invoice.' : 'تعذر تنزيل الفاتورة.'))
    } finally {
      setDownloadingInvoice(false)
    }
  }

  const primaryLabel = t.addProduct
  const canUsePrimaryAction =
    activeSection === 'products' && canManageProducts
  const unreadNotifications = notifications.filter(({ readAt }) => !readAt).length
  const formatOrderMoney = (value: number | null) => value === null
    ? '—'
    : `${value.toLocaleString(isEnglish ? 'en-IQ' : 'ar-IQ')} ${isEnglish ? 'IQD' : 'د.ع'}`
  const deliveryStatusLabel = (status: OrderDeliveryStatus | null) => {
    if (!status) return isEnglish ? 'Restricted' : 'محجوب'
    const labels: Record<OrderDeliveryStatus, string> = isEnglish
      ? {
          pending: 'Awaiting preparation',
          preparing: 'Preparing',
          in_transit: 'In transit',
          arrived_in_iraq: 'Arrived in Iraq',
          ready_for_pickup: 'Ready for pickup',
          delivered: 'Delivered',
        }
      : {
          pending: 'بانتظار التجهيز',
          preparing: 'قيد التجهيز',
          in_transit: 'في الطريق',
          arrived_in_iraq: 'وصل إلى العراق',
          ready_for_pickup: 'جاهز للاستلام',
          delivered: 'تم التسليم',
        }
    return labels[status]
  }

  return (
    <div className={`app-shell ${theme}`} dir={isEnglish ? 'ltr' : 'rtl'} data-accent={accent}>
      <aside className={`sidebar ${mobileSidebar ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <LogoMark />
          <div className="brand-copy">
            <strong>دجلة <span>جملة</span></strong>
            <small>DIJLA WHOLESALE</small>
          </div>
          <button
            className="icon-button mobile-close"
            aria-label={isEnglish ? 'Close menu' : 'إغلاق القائمة'}
            onClick={() => setMobileSidebar(false)}
          >
            <X size={18} />
          </button>
        </div>

        <button className="workspace-switcher">
          <div className="workspace-avatar">د</div>
          <div className="workspace-copy">
            <span>{isEnglish ? 'Workspace' : 'مساحة العمل'}</span>
            <strong>{isEnglish ? 'Dijla Wholesale' : 'دجلة للتجارة'}</strong>
          </div>
          <ChevronDown size={16} />
        </button>

        <div className="nav-caption">{isEnglish ? 'WORKSPACE' : 'مساحة العمل'}</div>
        <nav className="primary-nav" aria-label={isEnglish ? 'Main navigation' : 'التنقل الرئيسي'}>
          {visibleNavigation.map(({ key, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${activeSection === key ? 'active' : ''}`}
              onClick={() => {
                setActiveSection(key)
                setSearch('')
                setMobileSidebar(false)
              }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{t.nav[key]}</span>
              {key === 'traders' && <i className="nav-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-orbit"><CircleHelp size={17} /></div>
            <div>
              <strong>{isEnglish ? 'Need a hand?' : 'تحتاج مساعدة؟'}</strong>
              <span>{isEnglish ? 'We are here for you' : 'نحن هنا لمساعدتك'}</span>
            </div>
            <ChevronLeft size={15} />
          </div>
          <div className="profile-card">
            <div className="profile-avatar">{user.fullName.trim().slice(0, 1)}</div>
            <div className="profile-copy">
              <strong>{user.fullName}</strong>
              <span>{user.jobTitle || user.roleName}</span>
            </div>
            <button className="icon-button profile-menu" aria-label={isEnglish ? 'Sign out' : 'تسجيل الخروج'} onClick={() => {
              void onLogout().catch((error: unknown) => {
                showToast(error instanceof Error ? error.message : 'تعذر تسجيل الخروج.')
              })
            }}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <button className="icon-button mobile-menu" onClick={() => setMobileSidebar(true)} aria-label={isEnglish ? 'Open menu' : 'فتح القائمة'}>
              <Menu size={19} />
            </button>
            <span>{t.dashboard}</span>
            {!isDashboard && <ChevronLeft size={14} className="crumb-chevron" />}
            {!isDashboard && <strong>{activeTitle}</strong>}
          </div>

          <div className="topbar-actions">
            <label className="global-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.search}
              />
              <kbd><Command size={11} /> K</kbd>
            </label>
            <span className="topbar-divider" />
            <button className="icon-button language-button" onClick={toggleLanguage} aria-label={isEnglish ? 'Switch to Arabic' : 'Switch to English'} title={isEnglish ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}>
              <Globe2 size={17} />
              <span>{isEnglish ? 'EN' : 'عربي'}</span>
            </button>
            <label className="accent-picker" title={isEnglish ? 'Choose accent color' : 'اختر لون الواجهة'}>
              <Palette size={16} />
              <select aria-label={isEnglish ? 'Accent color' : 'لون الواجهة'} value={accent} onChange={(event) => {
                const value = event.currentTarget.value
                if (value === 'emerald' || value === 'ocean' || value === 'violet' || value === 'amber' || value === 'rose') changeAccent(value)
              }}>
                <option value="emerald">{isEnglish ? 'Emerald' : 'زمردي'}</option>
                <option value="ocean">{isEnglish ? 'Ocean' : 'بحري'}</option>
                <option value="violet">{isEnglish ? 'Violet' : 'بنفسجي'}</option>
                <option value="amber">{isEnglish ? 'Amber' : 'كهرماني'}</option>
                <option value="rose">{isEnglish ? 'Rose' : 'وردي'}</option>
              </select>
            </label>
            <button className="icon-button theme-button" onClick={toggleTheme} aria-label={theme === 'dark' ? (isEnglish ? 'Switch to light theme' : 'التبديل إلى الوضع النهاري') : (isEnglish ? 'Switch to dark theme' : 'التبديل إلى الوضع الليلي')} title={theme === 'dark' ? (isEnglish ? 'Light theme' : 'الوضع النهاري') : (isEnglish ? 'Dark theme' : 'الوضع الليلي')}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="notification-wrap">
              <button
                className={`icon-button notification-button ${showNotifications ? 'pressed' : ''}`}
                onClick={() => setShowNotifications((current) => !current)}
                aria-label={t.notifications}
              >
                <Bell size={18} />
                {unreadNotifications > 0 && <i>{unreadNotifications > 9 ? '9+' : unreadNotifications}</i>}
              </button>
              {showNotifications && (
                <div className="notification-popover glass-card">
                  <div className="popover-heading">
                    <strong>{t.notifications}</strong>
                    <span>{unreadNotifications}</span>
                  </div>
                  {notificationsError
                    ? <div className="notification-empty">{notificationsError}</div>
                    : notifications.length
                      ? notifications.map((notification) => (
                        <button
                          className={`notification-entry ${notification.readAt ? '' : 'unread'}`}
                          key={notification.id}
                          onClick={() => void handleOpenNotification(notification)}
                        >
                          <span className="notification-icon amber">{notification.kind === 'manufacturing' ? <Sparkles size={15} /> : <Truck size={15} />}</span>
                          <p>
                            <strong>{isEnglish ? notification.titleEn : notification.titleAr}</strong>
                            <small>{isEnglish ? notification.messageEn : notification.messageAr}</small>
                          </p>
                        </button>
                      ))
                      : <div className="notification-empty">{isEnglish ? 'No notifications yet.' : 'لا توجد إشعارات حاليًا.'}</div>}
                </div>
              )}
            </div>
            <button className="avatar-button" onClick={() => setShowAccountSettings(true)} aria-label={isEnglish ? 'Open account settings' : 'إعدادات الحساب'} title={isEnglish ? 'Account settings' : 'إعدادات الحساب'}>{user.fullName.trim().slice(0, 1)}</button>
          </div>
        </header>

        <div className="content-area">
          {import.meta.env.VITE_DEMO_MODE === 'true' && (
            <div className="demo-workspace-notice" role="status">
              {isEnglish
                ? 'Demo mode: data and actions are simulated in this browser and reset when the page is reloaded. Do not enter real credentials or personal data.'
                : 'وضع تجريبي: البيانات والعمليات وهمية داخل المتصفح وتُعاد عند تحديث الصفحة. لا تُدخل كلمات مرور أو بيانات شخصية حقيقية.'}
            </div>
          )}
          <section className="page-heading">
            <div>
              <div className="date-line"><CalendarDays size={14} /> {new Intl.DateTimeFormat(isEnglish ? 'en-IQ' : 'ar-IQ', { dateStyle: 'full' }).format(todayDate)}</div>
              <h1>{isDashboard ? `${t.welcome}, ${user.fullName}` : activeTitle}</h1>
              <p>{isDashboard ? t.subtitle : sectionDescriptions[activeSection][language]}</p>
            </div>
            <div className="heading-actions">
              {canUsePrimaryAction && (
                <button className="button-primary" onClick={handlePrimaryAction}>
                  <Plus size={17} /> {primaryLabel}
                </button>
              )}
            </div>
          </section>

          {isDashboard ? (
            user.permissions.includes('reports.view')
              ? <ReportsManagement language={language} />
              : <section className="dashboard-access-panel glass-card">
                <span className="dashboard-access-icon"><ShieldCheck size={20} /></span>
                <h2>{isEnglish ? 'Your workspace is ready' : 'مساحة عملك جاهزة'}</h2>
                <p>{isEnglish ? 'Open one of the sections below to see current information available to your role.' : 'افتح أحد الأقسام المصرح بها أدناه للاطلاع على بياناته الفعلية.'}</p>
                <div>{visibleNavigation.filter(({ key }) => key !== 'dashboard').map(({ key, icon: Icon }) => (
                  <button className="button-secondary" key={key} onClick={() => setActiveSection(key)}><Icon size={15} />{t.nav[key]}</button>
                ))}</div>
              </section>
          ) : isProductSection ? (
            <ProductsSection
              products={filteredProducts}
              english={isEnglish}
              onAdd={openNewProduct}
              onEdit={openEditProduct}
              onAddVariant={openNewVariant}
              onAdjustStock={openStockAdjustment}
              search={search}
              noResults={t.noResults}
              catalogOnly={catalogOnly}
              canManageProducts={canManageProducts}
              canManageInventory={canManageInventory}
              canSeeInventory={canSeeInventory}
              canSeePrices={user.permissions.includes('products.view')}
              loading={productsLoading}
              error={productsError}
              onRetry={() => void loadProducts()}
            />
          ) : activeSection === 'traders' ? (
            <TraderManagement language={language} canReview={canReviewTraders} onMessage={showToast} />
          ) : activeSection === 'manufacturing' ? (
            <ManufacturingManagement language={language} canManage={canManageManufacturing} />
          ) : activeSection === 'reports' ? (
            <ReportsManagement language={language} />
          ) : activeSection === 'support' ? (
            <SupportManagement language={language} canManage={canManageSupport} />
          ) : activeSection === 'whatsapp' ? (
            <WhatsAppSetup language={language} />
          ) : activeSection === 'finance' ? (
            <FinanceSection
              orders={filteredOrders}
              english={isEnglish}
              loading={ordersLoading}
              error={ordersError}
              onRetry={() => void loadOrders()}
              onOpen={openOrder}
            />
          ) : activeSection === 'delivery' ? (
            <DeliverySection
              orders={filteredOrders}
              english={isEnglish}
              loading={ordersLoading}
              error={ordersError}
              canManageDelivery={canManageDelivery}
              onRetry={() => void loadOrders()}
              onOpen={openOrder}
            />
          ) : isOrderSection ? (
            <section className="panel table-panel glass-card section-table-panel">
              <div className="filter-toolbar">
                <div className="filter-tabs"><span className="selected">{isEnglish ? 'All orders' : 'كل الطلبات'} <b>{orders.length}</b></span><span className="filter-review-count">{isEnglish ? 'New trader orders' : 'طلبات تجار جدد'} <b>{orders.filter(({ requiresTraderReview }) => requiresTraderReview).length}</b></span></div>
                <button className="button-secondary compact-button" onClick={() => void loadOrders()} disabled={ordersLoading}>{ordersLoading ? <LoaderCircle size={14} className="loading-spin" /> : <Filter size={15} />}{isEnglish ? 'Refresh' : 'تحديث'}</button>
              </div>
              {ordersError ? <div className="empty-results product-load-error"><span>{ordersError}</span><button className="button-secondary compact-button" onClick={() => void loadOrders()}>{isEnglish ? 'Try again' : 'إعادة المحاولة'}</button></div>
                : ordersLoading ? <div className="empty-results"><LoaderCircle size={19} className="loading-spin" />{isEnglish ? 'Loading orders...' : 'جارٍ تحميل الطلبات...'}</div>
                  : <OrdersTable orders={filteredOrders} english={isEnglish} onOpen={openOrder} />}
            </section>
          ) : activeSection === 'staff' ? (
            <StaffManagement
              language={language}
              canManageStaff={user.permissions.includes('staff.manage')}
              canManageRoles={user.permissions.includes('roles.manage')}
              onMessage={showToast}
            />
          ) : (
            <SectionPlaceholder
              section={activeSection}
              english={isEnglish}
              search={search}
              noResults={t.noResults}
              onAction={handlePrimaryAction}
              actionLabel={primaryLabel}
            />
          )}

          <footer className="page-footer">
            <span>© 2026 {isEnglish ? 'Dijla Wholesale' : 'دجلة جملة'}</span>
            <span><i className="online-dot" /> {isEnglish ? 'Role-secured · Demo data' : 'صلاحيات فعّالة · بيانات تجريبية'}</span>
            <button onClick={() => {
              if (hasSectionAccess(user, 'support')) {
                setActiveSection('support')
                setSearch('')
              } else {
                showToast(isEnglish ? 'Ask your administrator to grant support access.' : 'اطلب من المدير العام منحك صلاحية الدعم الفني.')
              }
            }}>{isEnglish ? 'Technical support' : 'الدعم الفني'} <ArrowUpRight size={12} /></button>
          </footer>
        </div>
      </main>

      {mobileSidebar && <button className="sidebar-scrim" onClick={() => setMobileSidebar(false)} aria-label={isEnglish ? 'Close navigation' : 'إغلاق التنقل'} />}

      {productDialog && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setProductDialog(null)
        }}>
          {productDialog === 'create' || productDialog === 'edit' ? (
            <form className="product-modal catalog-editor-modal glass-card" onSubmit={(event) => void handleSaveProduct(event)}>
              <div className="modal-heading">
                <div><span className="modal-icon"><Package size={18} /></span><div><h2>{productDialog === 'edit' ? (isEnglish ? 'Edit product' : 'تعديل المنتج') : t.addProduct}</h2><p>{isEnglish ? 'Set wholesale details and product options.' : 'أدخل تفاصيل الجملة وخيارات المنتج.'}</p></div></div>
                <button type="button" className="icon-button" onClick={() => setProductDialog(null)} aria-label={isEnglish ? 'Close dialog' : 'إغلاق النافذة'}><X size={18} /></button>
              </div>
              <label>{isEnglish ? 'Product name' : 'اسم المنتج'}<input autoFocus required minLength={2} maxLength={120} value={productDraft.name} onChange={(event) => setProductDraft((current) => ({ ...current, name: event.target.value }))} placeholder={isEnglish ? 'e.g. Cotton T-shirt' : 'مثال: تيشيرت قطني كلاسيكي'} /></label>
              <div className="product-form-grid">
                <label>{isEnglish ? 'Category' : 'التصنيف'}<input required minLength={2} maxLength={80} value={productDraft.category} onChange={(event) => setProductDraft((current) => ({ ...current, category: event.target.value }))} placeholder={isEnglish ? 'Clothing' : 'ملابس'} /></label>
                <label>{isEnglish ? 'Wholesale price (IQD)' : 'سعر الجملة (د.ع)'}<input required type="number" min="1" max="1000000000" step="1" value={productDraft.wholesalePrice} onChange={(event) => setProductDraft((current) => ({ ...current, wholesalePrice: event.target.value }))} placeholder="0" dir="ltr" /></label>
              </div>
              <label>{isEnglish ? 'Shipping fee per piece (IQD)' : 'أجرة الشحن لكل قطعة (د.ع)'}<input required type="number" min="0" max="1000000000" step="1" value={productDraft.shippingFeePerUnit} onChange={(event) => setProductDraft((current) => ({ ...current, shippingFeePerUnit: event.target.value }))} dir="ltr" /><small>{isEnglish ? 'Automatically multiplied by ordered quantity and added to the order total.' : 'تُضرب تلقائيًا في كمية الطلب وتُضاف إلى الإجمالي النهائي.'}</small></label>
              {canManageManufacturing && <label>{isEnglish ? 'Ready factory (optional)' : 'المصنع الجاهز (اختياري)'}<select value={productDraft.factoryId} onChange={(event) => setProductDraft((current) => ({ ...current, factoryId: event.target.value }))}><option value="">{isEnglish ? 'General wholesale catalog' : 'كتالوج الجملة العام'}</option>{factories.filter(({ active }) => active || productDraft.factoryId === selectedProduct?.factoryId).map((factory) => <option key={factory.id} value={factory.id}>{factory.name}</option>)}</select>{factoriesError && <small role="alert">{factoriesError}</small>}</label>}
              <label>{isEnglish ? 'Minimum order quantity' : 'الحد الأدنى للطلب'}<input required type="number" min="1" max="1000000" step="1" value={productDraft.minimumOrderQuantity} onChange={(event) => setProductDraft((current) => ({ ...current, minimumOrderQuantity: event.target.value }))} dir="ltr" /></label>
              <div className="product-form-grid">
                <label>{isEnglish ? 'Customs fee per piece (IQD)' : 'رسوم التخليص للقطعة (د.ع)'}<input required type="number" min="0" max="1000000000" step="1" value={productDraft.customsFeePerUnit} onChange={(event) => setProductDraft((current) => ({ ...current, customsFeePerUnit: event.target.value }))} dir="ltr" /></label>
                <label>{isEnglish ? 'Customs details' : 'تفاصيل التخليص الكمركي'}<input maxLength={300} value={productDraft.customsDetails} onChange={(event) => setProductDraft((current) => ({ ...current, customsDetails: event.target.value }))} placeholder={isEnglish ? 'Per-piece customs and clearance charge' : 'تفاصيل الرسوم لكل قطعة'}/></label>
              </div>
              <label>{isEnglish ? 'Description' : 'وصف المنتج'}<textarea maxLength={800} rows={2} value={productDraft.description} onChange={(event) => setProductDraft((current) => ({ ...current, description: event.target.value }))} /></label>
              <section className="product-media-manager">
                <div className="product-media-manager-heading">
                  <div>
                    <strong>{isEnglish ? 'Product photos and video' : 'صور المنتج والفيديو'}</strong>
                    <small>{isEnglish ? 'Up to 3 images and 1 MP4/WebM video · 20 MB total' : 'حتى 3 صور وفيديو MP4 أو WebM واحد · 20 ميغابايت إجمالًا'}</small>
                  </div>
                  <label className="product-media-upload-button">
                    <Plus size={14} />{isEnglish ? 'Choose media' : 'اختيار ملفات'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      multiple
                      onChange={handleProductMediaSelection}
                    />
                  </label>
                </div>
                {selectedProduct?.media.length ? (
                  <div className="product-media-existing">
                    {selectedProduct.media.map((media) => (
                      <div className="product-media-preview" key={media.id}>
                        {media.kind === 'image' ? (
                          <img src={productMediaUrl(selectedProduct.id, media.id)} alt={selectedProduct.name} />
                        ) : (
                          <video controls preload="metadata" aria-label={isEnglish ? `Video for ${selectedProduct.name}` : `فيديو ${selectedProduct.name}`}>
                            <source src={productMediaUrl(selectedProduct.id, media.id)} type={media.contentType} />
                          </video>
                        )}
                        <button type="button" disabled={savingProduct} onClick={() => void handleDeleteProductMedia(media.id)} aria-label={isEnglish ? 'Remove media' : 'حذف الوسيط'}><X size={13} /></button>
                      </div>
                    ))}
                  </div>
                ) : null}
                {productMediaFiles.length > 0 && (
                  <div className="product-media-pending">
                    {productMediaFiles.map((file, index) => (
                      <div className="product-media-file" key={`${file.name}-${file.lastModified}-${index}`}>
                        <span>{file.type.startsWith('video/') ? (isEnglish ? 'Video' : 'فيديو') : (isEnglish ? 'Image' : 'صورة')} · {file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB</span>
                        <button type="button" onClick={() => setProductMediaFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))} aria-label={isEnglish ? `Remove ${file.name}` : `إزالة ${file.name}`}><X size={13} /></button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              {productDialog === 'create' && (
                <div className="product-variant-editor">
                  <div className="product-variant-heading"><strong>{isEnglish ? 'Color and size options' : 'خيارات اللون والمقاس'}</strong><button type="button" className="text-button" onClick={() => setVariantDrafts((current) => [...current, { color: '', size: '', stock: 0 }])}><Plus size={13} />{isEnglish ? 'Add option' : 'إضافة خيار'}</button></div>
                  {variantDrafts.map((variant, index) => (
                    <div className="product-variant-draft" key={`variant-${index}`}>
                      <input required maxLength={60} value={variant.color} onChange={(event) => setVariantDrafts((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, color: event.target.value } : item))} placeholder={isEnglish ? 'Color' : 'اللون'} aria-label={isEnglish ? `Color option ${index + 1}` : `لون الخيار ${index + 1}`} />
                      <input required maxLength={60} value={variant.size} onChange={(event) => setVariantDrafts((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, size: event.target.value } : item))} placeholder={isEnglish ? 'Size' : 'المقاس'} aria-label={isEnglish ? `Size option ${index + 1}` : `مقاس الخيار ${index + 1}`} />
                      {canManageInventory && <input type="number" min="0" max="10000000" step="1" value={variant.stock} onChange={(event) => setVariantDrafts((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, stock: Number(event.target.value) } : item))} placeholder={isEnglish ? 'Opening stock' : 'الرصيد الافتتاحي'} aria-label={isEnglish ? `Opening stock ${index + 1}` : `الرصيد الافتتاحي ${index + 1}`} />}
                      {variantDrafts.length > 1 && <button type="button" className="product-variant-remove" onClick={() => setVariantDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={isEnglish ? 'Remove option' : 'حذف الخيار'}><X size={14} /></button>}
                    </div>
                  ))}
                  <small>{isEnglish ? 'Each color-size pair is tracked separately.' : 'يُتابع مخزون كل تركيبة لون ومقاس بشكل مستقل.'}</small>
                </div>
              )}
              {productActionError && <div className="product-action-error">{productActionError}</div>}
              <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setProductDialog(null)}>{t.cancel}</button><button className="button-primary" type="submit" disabled={savingProduct}>{savingProduct ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={15} />}{savingProduct ? (isEnglish ? 'Saving...' : 'جارٍ الحفظ...') : productDialog === 'edit' ? (isEnglish ? 'Save changes' : 'حفظ التعديلات') : t.save}</button></div>
            </form>
          ) : productDialog === 'variant' && selectedProduct ? (
            <form className="product-modal glass-card" onSubmit={(event) => void handleSaveVariant(event)}>
              <div className="modal-heading"><div><span className="modal-icon"><Plus size={18} /></span><div><h2>{isEnglish ? 'Add product option' : 'إضافة خيار للمنتج'}</h2><p>{selectedProduct.name}</p></div></div><button type="button" className="icon-button" onClick={() => setProductDialog(null)} aria-label={isEnglish ? 'Close dialog' : 'إغلاق النافذة'}><X size={18} /></button></div>
              <label>{isEnglish ? 'Color' : 'اللون'}<input autoFocus required maxLength={60} value={variantDraft.color} onChange={(event) => setVariantDraft((current) => ({ ...current, color: event.target.value }))} /></label>
              <label>{isEnglish ? 'Size' : 'المقاس'}<input required maxLength={60} value={variantDraft.size} onChange={(event) => setVariantDraft((current) => ({ ...current, size: event.target.value }))} /></label>
              {productActionError && <div className="product-action-error">{productActionError}</div>}
              <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setProductDialog(null)}>{t.cancel}</button><button className="button-primary" type="submit" disabled={savingProduct}>{savingProduct ? <LoaderCircle size={14} className="loading-spin" /> : <Plus size={14} />}{isEnglish ? 'Add option' : 'إضافة الخيار'}</button></div>
            </form>
          ) : selectedProduct ? (
            <form className="product-modal glass-card" onSubmit={(event) => void handleStockAdjustment(event)}>
              <div className="modal-heading"><div><span className="modal-icon"><Boxes size={18} /></span><div><h2>{isEnglish ? 'Adjust inventory' : 'تعديل المخزون'}</h2><p>{selectedProduct.name}</p></div></div><button type="button" className="icon-button" onClick={() => setProductDialog(null)} aria-label={isEnglish ? 'Close dialog' : 'إغلاق النافذة'}><X size={18} /></button></div>
              <label>{isEnglish ? 'Product option' : 'خيار المنتج'}<select required value={stockDraft.variantId} onChange={(event) => setStockDraft((current) => ({ ...current, variantId: event.target.value }))}>{selectedProduct.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.color} · {variant.size}{variant.stock !== null ? ` · ${variant.stock}` : ''}</option>)}</select></label>
              <label>{isEnglish ? 'Quantity change (+ or −)' : 'تغيير الكمية (زيادة أو نقصان)'}<input autoFocus required type="number" min="-10000000" max="10000000" step="1" value={stockDraft.delta} onChange={(event) => setStockDraft((current) => ({ ...current, delta: event.target.value }))} placeholder="+20" dir="ltr" /></label>
              <label>{isEnglish ? 'Reason for adjustment' : 'سبب التعديل'}<input required minLength={2} maxLength={160} value={stockDraft.reason} onChange={(event) => setStockDraft((current) => ({ ...current, reason: event.target.value }))} placeholder={isEnglish ? 'External sale or stock count' : 'بيع خارجي أو جرد مخزون'} /></label>
              {productActionError && <div className="product-action-error">{productActionError}</div>}
              <div className="modal-note"><ShieldCheck size={15} />{isEnglish ? 'Every adjustment is recorded with the operator and reason.' : 'يُسجل كل تعديل مع اسم الموظف والسبب.'}</div>
              <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setProductDialog(null)}>{t.cancel}</button><button className="button-primary" type="submit" disabled={savingProduct}>{savingProduct ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{isEnglish ? 'Save adjustment' : 'حفظ التعديل'}</button></div>
            </form>
          ) : null}
        </div>
      )}

      {selectedOrder && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedOrder(null)
        }}>
          <section className="product-modal order-details-modal glass-card" aria-labelledby="order-details-title">
            <div className="modal-heading">
              <div><span className="modal-icon"><ClipboardList size={18} /></span><div><h2 id="order-details-title">{selectedOrder.orderNumber}</h2><p>{new Intl.DateTimeFormat(isEnglish ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(selectedOrder.createdAt))}</p></div></div>
              <button type="button" className="icon-button" onClick={() => setSelectedOrder(null)} aria-label={isEnglish ? 'Close dialog' : 'إغلاق النافذة'}><X size={18} /></button>
            </div>
            <div className="order-detail-trader"><strong>{selectedOrder.companyName ?? (isEnglish ? 'Trader details restricted' : 'بيانات التاجر محجوبة')}</strong><span>{selectedOrder.traderName ?? (isEnglish ? 'Trader details restricted' : 'بيانات التاجر محجوبة')}{selectedOrder.email ? ` · ${selectedOrder.email}` : ''}</span>{selectedOrder.requiresTraderReview && <b>{isEnglish ? 'New trader · review required' : 'تاجر جديد · الحساب قيد المراجعة'}</b>}</div>
            <div className="order-detail-delivery">{selectedOrder.deliveryMethod === 'company_pickup' ? <Building2 size={15} /> : <Truck size={15} />}{selectedOrder.deliveryMethod === 'company_pickup' ? (isEnglish ? 'Pick up from company location' : 'استلام من موقع الشركة') : selectedOrder.companyName ? (isEnglish ? `Deliver to ${selectedOrder.companyName}` : `توصيل إلى ${selectedOrder.companyName}`) : (isEnglish ? 'Deliver to trader company' : 'توصيل إلى منشأة التاجر')}</div>
            <div className="order-detail-delivery"><PackageSearch size={14} />{deliveryStatusLabel(selectedOrder.deliveryStatus)}</div>
            {selectedOrder.businessLocation && <div className="order-detail-business-location"><Building2 size={14} /><span>{selectedOrder.businessLocation}</span></div>}
            {canViewDelivery && selectedOrder.deliveryMethod === 'trader_company' && selectedOrder.deliveryAddress && <div className="order-detail-business-location"><MapPin size={14} /><span>{selectedOrder.deliveryAddress}</span></div>}
            {canViewDelivery && (selectedOrder.carrier || selectedOrder.trackingNumber) && <div className="order-detail-business-location"><Truck size={14} /><span>{[selectedOrder.carrier, selectedOrder.trackingNumber && `${isEnglish ? 'Tracking' : 'التتبع'}: ${selectedOrder.trackingNumber}`].filter(Boolean).join(' · ')}</span></div>}
            {selectedOrder.hasBusinessPhoto && selectedOrder.traderId && user.permissions.includes('traders.view') && <img className="order-detail-business-photo" src={`/api/traders/${selectedOrder.traderId}/business-photo`} alt={isEnglish ? 'Trader business storefront' : 'واجهة منشأة التاجر'} />}
            {canManageDelivery && selectedOrder.deliveryStatus !== 'delivered' && selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'completed' && <section className="order-payment-panel">
              <div className="order-payment-panel-heading"><Truck size={15} /><strong>{isEnglish ? 'Delivery and handover details' : 'تفاصيل التوصيل والتسليم'}</strong></div>
              {selectedOrder.deliveryMethod === 'trader_company' && <label>{isEnglish ? 'Delivery address' : 'عنوان التوصيل'}<textarea maxLength={300} rows={2} value={deliveryDraft.deliveryAddress} onChange={(event) => setDeliveryDraft((current) => ({ ...current, deliveryAddress: event.target.value }))} /></label>}
              <div className="order-payment-inputs">
                {selectedOrder.deliveryMethod === 'trader_company' && <>
                  <label>{isEnglish ? 'Carrier' : 'شركة الشحن'}<input maxLength={120} value={deliveryDraft.carrier} onChange={(event) => setDeliveryDraft((current) => ({ ...current, carrier: event.target.value }))} /></label>
                  <label>{isEnglish ? 'Tracking number' : 'رقم التتبع'}<input maxLength={120} value={deliveryDraft.trackingNumber} onChange={(event) => setDeliveryDraft((current) => ({ ...current, trackingNumber: event.target.value }))} /></label>
                  <label>{isEnglish ? 'Delivery fee (IQD)' : 'أجور التوصيل (د.ع)'}<input type="number" min="0" max="1000000000" step="1" value={deliveryDraft.shippingCost} onChange={(event) => setDeliveryDraft((current) => ({ ...current, shippingCost: event.target.value }))} /></label>
                </>}
                <label>{isEnglish ? 'Delivery notes' : 'ملاحظات التسليم'}<input maxLength={500} value={deliveryDraft.deliveryNotes} onChange={(event) => setDeliveryDraft((current) => ({ ...current, deliveryNotes: event.target.value }))} /></label>
              </div>
              <button className="button-secondary compact-button" disabled={savingOrderAction} onClick={() => void handleUpdateDelivery()}>{isEnglish ? 'Save delivery details' : 'حفظ تفاصيل التوصيل'}</button>
              <div className="order-delivery-actions">
                {selectedOrder.deliveryStatus === 'pending' && <button className="button-primary order-payment-action" disabled={savingOrderAction} onClick={() => void handleUpdateDelivery('preparing')}>{isEnglish ? 'Start preparing' : 'بدء التجهيز'}</button>}
                {selectedOrder.deliveryStatus === 'preparing' && selectedOrder.deliveryMethod === 'trader_company' && <button className="button-primary order-payment-action" disabled={savingOrderAction || (selectedOrder.upfrontPaymentRequired && !selectedOrder.upfrontPaid)} onClick={() => void handleUpdateDelivery('in_transit')}>{isEnglish ? 'Dispatch shipment' : 'إرسال الشحنة'}</button>}
                {selectedOrder.deliveryStatus === 'preparing' && selectedOrder.deliveryMethod === 'company_pickup' && <button className="button-primary order-payment-action" disabled={savingOrderAction || (selectedOrder.upfrontPaymentRequired && !selectedOrder.upfrontPaid)} onClick={() => void handleUpdateDelivery('ready_for_pickup')}>{isEnglish ? 'Ready for pickup' : 'تجهيز الطلب للاستلام'}</button>}
                {selectedOrder.deliveryStatus === 'in_transit' && <button className="button-secondary order-arrival-action" disabled={savingOrderAction || (selectedOrder.upfrontPaymentRequired && !selectedOrder.upfrontPaid)} onClick={() => void handleMarkOrderArrival()}><Truck size={14} />{isEnglish ? 'Record arrival in Iraq' : 'تسجيل وصول الشحنة إلى العراق'}</button>}
                {(selectedOrder.deliveryStatus === 'arrived_in_iraq' || selectedOrder.deliveryStatus === 'ready_for_pickup') && <button className="button-primary order-payment-action" disabled={savingOrderAction || !selectedOrder.handoverPaymentComplete} onClick={() => void handleUpdateDelivery('delivered')}>{isEnglish ? 'Confirm handover' : 'تأكيد التسليم'}</button>}
              </div>
            </section>}
            <div className="order-detail-lines">{selectedOrder.items.map((item, index) => (
              <div className="order-detail-line" key={`${selectedOrder.id}-${index}`}><div><strong>{item.productName}</strong><span>{item.color} · {item.size} · {item.quantity} {isEnglish ? 'pcs' : 'قطعة'}</span>{item.customsDetails && <small>{item.customsDetails}</small>}</div><b>{item.lineTotal === null ? '—' : `${item.lineTotal.toLocaleString(isEnglish ? 'en-IQ' : 'ar-IQ')} ${isEnglish ? 'IQD' : 'د.ع'}`}{item.customsTotal !== null && item.customsTotal > 0 && <small>{isEnglish ? ' + customs ' : ' + تخليص '}{formatOrderMoney(item.customsTotal)}</small>}{item.shippingFeePerUnit !== null && item.shippingFeePerUnit * item.quantity > 0 && <small>{isEnglish ? ' + product shipping ' : ' + شحن المنتج '}{formatOrderMoney(item.shippingFeePerUnit * item.quantity)}</small>}</b></div>
            ))}</div>
            <div className="order-detail-total"><span>{isEnglish ? 'Merchandise subtotal' : 'مجموع البضائع'}</span><strong>{formatOrderMoney(selectedOrder.subtotal)}</strong></div>
            {canSeeFinance && <>
              <div className="order-detail-total"><span>{isEnglish ? 'Customs clearance' : 'التخليص الكمركي'}</span><strong>{formatOrderMoney(selectedOrder.customsAmount)}</strong></div>
              <div className="order-detail-total"><span>{isEnglish ? 'Product shipping' : 'شحن المنتجات'}</span><strong>{formatOrderMoney(selectedOrder.productShippingAmount)}</strong></div>
              <div className="order-detail-total"><span>{isEnglish ? 'Delivery fee' : 'أجور التوصيل'}</span><strong>{formatOrderMoney(selectedOrder.shippingCost)}</strong></div>
              <div className="order-detail-total"><span>{isEnglish ? 'Total order value' : 'إجمالي الطلب'}</span><strong>{formatOrderMoney(selectedOrder.totalAmount)}</strong></div>
            </>}
            {canSeeFinance && <section className="order-payment-panel">
              <div className="order-payment-panel-heading"><Wallet size={15} /><strong>{isEnglish ? 'Payment schedule' : 'جدول الدفعات'}</strong></div>
              <div className="order-payment-row"><span>{isEnglish ? `Initial payment · ${selectedOrder.upfrontPercent ?? '—'}%` : `الدفعة الأولى · ${selectedOrder.upfrontPercent ?? '—'}٪`}</span><strong>{formatOrderMoney(selectedOrder.upfrontAmount)}{selectedOrder.upfrontPaid && <small>{isEnglish ? 'Received' : 'مستلمة'}</small>}</strong></div>
              <div className="order-payment-row"><span>{isEnglish ? `Deferred balance + delivery fee · ${selectedOrder.deferredPercent ?? '—'}%` : `الرصيد المؤجل وأجور التوصيل · ${selectedOrder.deferredPercent ?? '—'}٪`}</span><strong>{formatOrderMoney(selectedOrder.balanceAmount)}{selectedOrder.balancePaid && <small>{isEnglish ? 'Received' : 'مستلم'}</small>}</strong></div>
              <div className="order-payment-totals"><span>{isEnglish ? 'Received' : 'المقبوض'} <strong>{formatOrderMoney(selectedOrder.amountReceived)}</strong></span><span>{isEnglish ? 'Remaining' : 'المتبقي'} <strong>{formatOrderMoney(selectedOrder.remainingAmount)}</strong></span></div>
              {selectedOrder.arrivedInIraqAt && <div className="order-arrival-note"><Truck size={14} />{isEnglish ? `Arrived in Iraq · ${new Intl.DateTimeFormat('en-IQ', { dateStyle: 'medium' }).format(new Date(selectedOrder.arrivedInIraqAt))}` : `وصل إلى العراق · ${new Intl.DateTimeFormat('ar-IQ', { dateStyle: 'medium' }).format(new Date(selectedOrder.arrivedInIraqAt))}`}</div>}
              {selectedOrder.payments.length > 0 && <div className="order-payment-history">
                <strong>{isEnglish ? 'Recorded receipts' : 'إيصالات الدفعات'}</strong>
                {selectedOrder.payments.map((payment) => <div key={payment.id}><span>{payment.stage === 'upfront' ? (isEnglish ? 'Initial payment' : 'الدفعة الأولى') : (isEnglish ? 'Balance' : 'الرصيد')} · {new Intl.DateTimeFormat(isEnglish ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium' }).format(new Date(payment.receivedAt))}</span><b>{formatOrderMoney(payment.amount)}</b></div>)}
              </div>}
              {canManagePaymentTerms && !selectedOrder.upfrontPaid && !selectedOrder.balancePaid && selectedOrder.deliveryStatus === 'pending' && <div className="order-terms-editor">
                <label>{isEnglish ? 'Deferred percentage for this and future orders' : 'نسبة الأجل لهذا الطلب والطلبات القادمة'}<input required type="number" min="0" max="100" step="1" value={deferredPercentDraft} onChange={(event) => setDeferredPercentDraft(event.target.value)} /></label>
                <span>{isEnglish ? `${100 - (Number(deferredPercentDraft) || 0)}% due before shipment` : `${100 - (Number(deferredPercentDraft) || 0)}٪ تُدفع قبل الشحن`}</span>
                <button className="button-secondary compact-button" disabled={savingOrderAction} onClick={() => void handleUpdatePaymentTerms()}>{isEnglish ? 'Save terms' : 'حفظ النسبة'}</button>
              </div>}
              {canManageFinance && <div className="order-payment-controls">
                <div className="order-payment-inputs">
                  <label>{isEnglish ? 'Payment method' : 'طريقة الدفع'}<select value={paymentMethod} onChange={(event) => {
                    const value = event.currentTarget.value
                    if (value === 'cash' || value === 'bank_transfer' || value === 'card' || value === 'other') {
                      setPaymentMethod(value)
                    }
                  }}>
                    <option value="cash">{isEnglish ? 'Cash' : 'نقدًا'}</option>
                    <option value="bank_transfer">{isEnglish ? 'Bank transfer' : 'تحويل مصرفي'}</option>
                    <option value="card">{isEnglish ? 'Card' : 'بطاقة'}</option>
                    <option value="other">{isEnglish ? 'Other' : 'أخرى'}</option>
                  </select></label>
                  <label>{isEnglish ? 'Receipt / reference (optional)' : 'رقم الإيصال / المرجع (اختياري)'}<input maxLength={120} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} /></label>
                </div>
                {!selectedOrder.upfrontPaid && (selectedOrder.deliveryStatus === 'pending' || selectedOrder.deliveryStatus === 'preparing') && (selectedOrder.upfrontAmount ?? 0) > 0 && <button className="button-primary order-payment-action" disabled={savingOrderAction} onClick={() => void handleRecordPayment('upfront')}>{savingOrderAction ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{isEnglish ? `Record initial payment · ${formatOrderMoney(selectedOrder.upfrontAmount)}` : `تسجيل الدفعة الأولى · ${formatOrderMoney(selectedOrder.upfrontAmount)}`}</button>}
                {(selectedOrder.deliveryStatus === 'arrived_in_iraq' || selectedOrder.deliveryStatus === 'ready_for_pickup') && !selectedOrder.balancePaid && (selectedOrder.balanceAmount ?? 0) > 0 && <button className="button-primary order-payment-action" disabled={savingOrderAction} onClick={() => void handleRecordPayment('balance')}>{savingOrderAction ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{isEnglish ? `Record balance at handover · ${formatOrderMoney(selectedOrder.balanceAmount)}` : `تسجيل الرصيد عند التسليم · ${formatOrderMoney(selectedOrder.balanceAmount)}`}</button>}
              </div>}
            </section>}
            {canSeeFinance && <button className="button-secondary order-invoice-action" disabled={downloadingInvoice} onClick={() => void handleDownloadInvoice()}>{downloadingInvoice ? <LoaderCircle size={14} className="loading-spin" /> : <Download size={14} />}{isEnglish ? 'Download Excel invoice' : 'تنزيل الفاتورة Excel'}</button>}
            {orderActionError && <div className="order-action-error">{orderActionError}</div>}
            <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setSelectedOrder(null)}>{isEnglish ? 'Close' : 'إغلاق'}</button></div>
          </section>
        </div>
      )}

      {showAccountSettings && (
        <AccountSettings
          user={user}
          language={language}
          onClose={() => setShowAccountSettings(false)}
          onUpdated={onUserUpdated}
          onMessage={showToast}
        />
      )}

      {toast && <div className="toast-message"><span><Check size={14} /></span>{toast}</div>}
    </div>
  )
}

function OrdersTable({
  orders,
  english,
  onOpen,
}: {
  orders: Order[]
  english: boolean
  onOpen: (id: string) => void
}) {
  const labels = translations[english ? 'en' : 'ar']
  const statusLabels: Record<Order['status'], string> = {
    submitted: english ? 'Submitted' : 'مستلم',
    confirmed: english ? 'Confirmed' : 'مؤكد',
    processing: english ? 'Processing' : 'قيد التجهيز',
    completed: english ? 'Completed' : 'مكتمل',
    cancelled: english ? 'Cancelled' : 'ملغي',
  }

  if (!orders.length) return <div className="empty-results"><Search size={22} />{english ? 'No orders have been submitted yet.' : 'لم يتم إرسال أي طلب حتى الآن.'}</div>

  return (
    <div className="table-scroll">
      <table className="orders-table">
        <thead><tr><th>{labels.orderNo}</th><th>{labels.trader}</th><th>{labels.items}</th><th>{labels.amount}</th><th>{labels.status}</th><th>{labels.date}</th><th aria-label={english ? 'Actions' : 'إجراءات'} /></tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td><strong className="order-id">{order.orderNumber}</strong></td>
              <td><div className="trader-order-cell"><strong>{order.companyName ?? (english ? 'Trader details restricted' : 'بيانات التاجر محجوبة')}</strong><span>{order.traderName ?? (english ? 'Trader details restricted' : 'بيانات التاجر محجوبة')}</span>{order.requiresTraderReview && <b>{english ? 'New trader' : 'تاجر جديد'}</b>}</div></td>
              <td className="muted-cell">{order.items.length} {english ? 'lines' : 'أصناف'} · {order.items.reduce((total, item) => total + item.quantity, 0)} {english ? 'pcs' : 'قطعة'}</td>
              <td className="amount-cell">{order.subtotal === null ? '—' : `${order.subtotal.toLocaleString(english ? 'en-IQ' : 'ar-IQ')} ${english ? 'IQD' : 'د.ع'}`}</td>
              <td><span className={`status-pill ${order.status === 'completed' ? 'status-complete' : order.status === 'submitted' ? 'status-payment' : order.status === 'cancelled' ? 'status-shipping' : 'status-processing'}`}><i />{statusLabels[order.status]}</span></td>
              <td className="muted-cell">{new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}</td>
              <td><button className="row-action" aria-label={english ? `View order ${order.orderNumber}` : `عرض الطلب ${order.orderNumber}`} onClick={() => onOpen(order.id)}><MoreHorizontal size={18} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DeliverySection({
  orders,
  english,
  loading,
  error,
  canManageDelivery,
  onRetry,
  onOpen,
}: {
  orders: Order[]
  english: boolean
  loading: boolean
  error: string
  canManageDelivery: boolean
  onRetry: () => void
  onOpen: (orderId: string) => void
}) {
  const activeOrders = orders.filter(
    ({ deliveryStatus, status }) => deliveryStatus !== 'delivered' && status !== 'cancelled',
  ).length
  const readyOrders = orders.filter(
    ({ deliveryStatus }) => deliveryStatus === 'ready_for_pickup' || deliveryStatus === 'arrived_in_iraq',
  ).length
  const deliveryStatusLabels: Record<OrderDeliveryStatus, string> = english
    ? {
        pending: 'Awaiting preparation',
        preparing: 'Preparing',
        in_transit: 'In transit',
        arrived_in_iraq: 'Arrived in Iraq',
        ready_for_pickup: 'Ready for pickup',
        delivered: 'Delivered',
      }
    : {
        pending: 'بانتظار التجهيز',
        preparing: 'قيد التجهيز',
        in_transit: 'قيد الشحن',
        arrived_in_iraq: 'وصل إلى العراق',
        ready_for_pickup: 'جاهز للاستلام',
        delivered: 'تم التسليم',
      }

  const renderOrders = () => {
    if (error) {
      return (
        <div className="empty-results product-load-error">
          <span>{error}</span>
          <button className="button-secondary compact-button" onClick={onRetry}>
            {english ? 'Try again' : 'إعادة المحاولة'}
          </button>
        </div>
      )
    }
    if (loading) {
      return (
        <div className="empty-results">
          <LoaderCircle size={19} className="loading-spin" />
          {english ? 'Loading delivery records...' : 'جارٍ تحميل سجلات التوصيل...'}
        </div>
      )
    }
    if (!orders.length) {
      return (
        <div className="empty-results">
          <Search size={22} />
          {english ? 'No matching delivery records.' : 'لا توجد سجلات توصيل مطابقة.'}
        </div>
      )
    }

    return (
      <div className="table-scroll">
        <table className="orders-table">
          <thead>
            <tr>
              <th>{english ? 'Order' : 'الطلب'}</th>
              <th>{english ? 'Destination' : 'الوجهة'}</th>
              <th>{english ? 'Carrier and tracking' : 'شركة الشحن والتتبع'}</th>
              <th>{english ? 'Delivery status' : 'حالة التسليم'}</th>
              <th>{english ? 'Actions' : 'الإجراءات'}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const status = order.deliveryStatus
              const destination = order.deliveryMethod === 'company_pickup'
                ? (english ? 'Company pickup' : 'استلام من موقع الشركة')
                : order.deliveryAddress || order.companyName || (english ? 'Address not provided' : 'لم يحدد العنوان')
              const statusClass = status === 'delivered'
                ? 'status-complete'
                : status === 'in_transit'
                  ? 'status-shipping'
                  : status === 'arrived_in_iraq' || status === 'ready_for_pickup' || status === 'pending'
                    ? 'status-payment'
                    : 'status-processing'

              return (
                <tr key={order.id}>
                  <td><strong className="order-id">{order.orderNumber}</strong></td>
                  <td>
                    <div className="trader-order-cell">
                      <strong>{destination}</strong>
                      <span>{order.companyName ?? (english ? 'Trader details restricted' : 'بيانات التاجر محجوبة')}</span>
                    </div>
                  </td>
                  <td className="muted-cell">
                    {[order.carrier, order.trackingNumber].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td>
                    <span className={`status-pill ${statusClass}`}>
                      <i />
                      {status ? deliveryStatusLabels[status] : (english ? 'Restricted' : 'محجوب')}
                    </span>
                  </td>
                  <td>
                    <button
                      className="button-secondary compact-button"
                      onClick={() => onOpen(order.id)}
                      aria-label={english
                        ? `${canManageDelivery ? 'Manage delivery for' : 'View delivery for'} ${order.orderNumber}`
                        : `${canManageDelivery ? 'إدارة توصيل الطلب' : 'عرض توصيل الطلب'} ${order.orderNumber}`}
                    >
                      <Truck size={14} />
                      {canManageDelivery
                        ? (english ? 'Manage delivery' : 'إدارة التوصيل')
                        : (english ? 'View details' : 'عرض التفاصيل')}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <section className="panel table-panel glass-card section-table-panel">
      <div className="section-summary">
        <span className="section-summary-icon"><Truck size={19} /></span>
        <div>
          <strong>{english ? 'Delivery operations' : 'عمليات التوصيل'}</strong>
          <span>{english ? 'Review shipment progress and update handover actions.' : 'تابع تقدم الشحنات وحدّث إجراءات التسليم والاستلام.'}</span>
        </div>
        <span className="permission-note">
          <PackageSearch size={14} />
          {english ? `${activeOrders} active · ${readyOrders} awaiting handover` : `${activeOrders} نشط · ${readyOrders} بانتظار التسليم`}
        </span>
      </div>
      <div className="filter-toolbar">
        <div className="filter-tabs">
          <span className="selected">{english ? 'Delivery records' : 'سجلات التوصيل'} <b>{orders.length}</b></span>
        </div>
        <button className="button-secondary compact-button" onClick={onRetry} disabled={loading}>
          {loading ? <LoaderCircle size={14} className="loading-spin" /> : <Filter size={15} />}
          {english ? 'Refresh' : 'تحديث'}
        </button>
      </div>
      {renderOrders()}
    </section>
  )
}

function FinanceSection({
  orders,
  english,
  loading,
  error,
  onRetry,
  onOpen,
}: {
  orders: Order[]
  english: boolean
  loading: boolean
  error: string
  onRetry: () => void
  onOpen: (orderId: string) => void
}) {
  const amount = (value: number | null) => value === null
    ? '—'
    : `${value.toLocaleString(english ? 'en-IQ' : 'ar-IQ')} ${english ? 'IQD' : 'د.ع'}`
  const total = orders.reduce((sum, order) => sum + (order.subtotal ?? 0), 0)
  const received = orders.reduce((sum, order) => sum + (order.amountReceived ?? 0), 0)
  const remaining = orders.reduce((sum, order) => sum + (order.remainingAmount ?? 0), 0)

  return (
    <section className="finance-workspace">
      <div className="finance-summary-grid">
        <article className="panel glass-card"><span>{english ? 'Order totals' : 'إجمالي الطلبات'}</span><strong>{amount(total)}</strong><small>{english ? `${orders.length} orders` : `${orders.length} طلب`}</small></article>
        <article className="panel glass-card"><span>{english ? 'Payments received' : 'المبالغ المقبوضة'}</span><strong>{amount(received)}</strong><small>{english ? 'Recorded receipts' : 'الدفعات المسجلة'}</small></article>
        <article className="panel glass-card"><span>{english ? 'Outstanding balances' : 'الأرصدة المتبقية'}</span><strong>{amount(remaining)}</strong><small>{english ? 'Awaiting payment' : 'بانتظار التحصيل'}</small></article>
      </div>
      <section className="panel table-panel glass-card section-table-panel">
        <div className="filter-toolbar">
          <div className="filter-tabs"><span className="selected">{english ? 'Payment ledger' : 'سجل الدفعات'} <b>{orders.length}</b></span></div>
          <button className="button-secondary compact-button" onClick={onRetry} disabled={loading}>
            {loading ? <LoaderCircle size={14} className="loading-spin" /> : <Filter size={15} />}
            {english ? 'Refresh' : 'تحديث'}
          </button>
        </div>
        {error
          ? <div className="empty-results product-load-error"><span>{error}</span><button className="button-secondary compact-button" onClick={onRetry}>{english ? 'Try again' : 'إعادة المحاولة'}</button></div>
          : loading
            ? <div className="empty-results"><LoaderCircle size={19} className="loading-spin" />{english ? 'Loading payment records...' : 'جارٍ تحميل سجل الدفعات...'}</div>
            : orders.length
              ? <div className="table-scroll"><table className="orders-table">
                <thead><tr>
                  <th>{english ? 'Order' : 'الطلب'}</th>
                  <th>{english ? 'First payment' : 'الدفعة الأولى'}</th>
                  <th>{english ? 'Received' : 'المقبوض'}</th>
                  <th>{english ? 'Outstanding' : 'المتبقي'}</th>
                  <th>{english ? 'Payment status' : 'حالة الدفع'}</th>
                  <th />
                </tr></thead>
                <tbody>{orders.map((order) => {
                  const paymentStatus = order.remainingAmount === 0
                    ? (english ? 'Paid in full' : 'مدفوع بالكامل')
                    : !order.upfrontPaid
                      ? (english ? 'Initial payment due' : 'الدفعة الأولى مستحقة')
                      : !order.arrivedInIraqAt
                        ? (english ? 'Balance at handover' : 'الرصيد عند الاستلام')
                        : (english ? 'Balance due' : 'الرصيد مستحق')
                  return <tr key={order.id}>
                    <td><strong className="order-id">{order.orderNumber}</strong></td>
                    <td className="amount-cell">{amount(order.upfrontAmount)}</td>
                    <td className="amount-cell">{amount(order.amountReceived)}</td>
                    <td className="amount-cell">{amount(order.remainingAmount)}</td>
                    <td><span className={`status-pill ${order.remainingAmount === 0 ? 'status-complete' : 'status-payment'}`}><i />{paymentStatus}</span></td>
                    <td><button className="row-action" aria-label={english ? `View invoice ${order.orderNumber}` : `عرض فاتورة ${order.orderNumber}`} onClick={() => onOpen(order.id)}><MoreHorizontal size={18} /></button></td>
                  </tr>
                })}</tbody>
              </table></div>
              : <div className="empty-results"><Search size={22} />{english ? 'No orders have been submitted yet.' : 'لم يتم إرسال أي طلب حتى الآن.'}</div>}
      </section>
    </section>
  )
}

function ProductsSection({
  products,
  english,
  onAdd,
  onEdit,
  onAddVariant,
  onAdjustStock,
  search,
  noResults,
  catalogOnly,
  canManageProducts,
  canManageInventory,
  canSeeInventory,
  canSeePrices,
  loading,
  error,
  onRetry,
}: {
  products: Product[]
  english: boolean
  onAdd: () => void
  onEdit: (product: Product) => void
  onAddVariant: (product: Product) => void
  onAdjustStock: (product: Product) => void
  search: string
  noResults: string
  catalogOnly: boolean
  canManageProducts: boolean
  canManageInventory: boolean
  canSeeInventory: boolean
  canSeePrices: boolean
  loading: boolean
  error: string
  onRetry: () => void
}) {
  const t = translations[english ? 'en' : 'ar']
  const lowStockProducts = products.filter((product) =>
    product.totalStock !== null && product.totalStock <= 25,
  )
  const totalUnits = products.reduce((total, product) =>
    total + (product.totalStock ?? 0), 0,
  )
  return (
    <section className="products-layout">
      <div className="panel product-table-panel glass-card">
        <div className="product-toolbar">
          <div className="filter-tabs"><span className="selected">{english ? 'Catalog' : 'الكتالوج'} <b>{products.length}</b></span></div>
          {canManageProducts && <button className="button-primary compact-button" onClick={onAdd}><Plus size={14} />{t.addProduct}</button>}
        </div>
        <div className="product-list">
          {loading ? (
            <div className="empty-results"><LoaderCircle size={20} className="loading-spin" />{english ? 'Loading catalog...' : 'جارٍ تحميل الكتالوج...'}</div>
          ) : error ? (
            <div className="empty-results product-load-error"><span>{error}</span><button className="button-secondary compact-button" onClick={onRetry}>{english ? 'Try again' : 'إعادة المحاولة'}</button></div>
          ) : products.length ? products.map((product) => (
            <article className="product-row product-data-row" key={product.id}>
              <div className={`product-thumb product-blue ${product.media[0] ? 'has-media' : ''}`}>
                {product.media[0]?.kind === 'image'
                  ? <img src={productMediaUrl(product.id, product.media[0].id)} alt={product.name} />
                  : product.media[0]?.kind === 'video'
                    ? <b className="product-thumb-video" aria-label={english ? 'Product video' : 'فيديو المنتج'}>▶</b>
                    : <>{product.name.trim().slice(0, 1)}<span /></>}
              </div>
              <div className="product-info">
                <strong>{product.name}</strong>
                <span>{product.category}{product.variants.length > 0 && <> <i /> {product.variants.length} {english ? 'options' : 'خيارات'}</>}</span>
                {product.description && <small>{product.description}</small>}
                {(product.customsDetails || (product.customsFeePerUnit ?? 0) > 0) && <small>{product.customsDetails || (english ? 'Customs clearance' : 'التخليص الكمركي')}{product.customsFeePerUnit !== null ? ` · ${product.customsFeePerUnit.toLocaleString(english ? 'en-US' : 'ar-IQ')} ${english ? 'IQD per piece' : 'د.ع للقطعة'}` : ''}</small>}
                <div className="product-variant-list">{product.variants.map((variant) => (
                  <span key={variant.id}>{variant.color} · {variant.size}{canSeeInventory && variant.stock !== null ? ` · ${variant.stock} ${english ? 'units' : 'قطعة'}` : ''}</span>
                ))}</div>
              </div>
              {!catalogOnly && canSeePrices && product.wholesalePrice !== null && (
                <div className="product-price"><strong>{product.wholesalePrice.toLocaleString(english ? 'en-US' : 'ar-IQ')} <small>{english ? 'IQD' : 'د.ع'}</small></strong><span>{english ? 'Wholesale price' : 'سعر الجملة'}</span></div>
              )}
              {!catalogOnly && canSeeInventory && product.totalStock !== null && (
                <div className="product-stock"><strong className={product.totalStock <= 25 ? 'stock-warning' : ''}>{product.totalStock.toLocaleString(english ? 'en-US' : 'ar-IQ')} <small>{english ? 'units' : 'قطعة'}</small></strong><span>{product.totalStock <= 25 ? t.lowStock : t.available}</span></div>
              )}
              {(canManageProducts || canManageInventory) && <div className="product-row-actions">
                {canManageProducts && <button className="row-action" onClick={() => onEdit(product)} aria-label={english ? `Edit ${product.name}` : `تعديل ${product.name}`} title={english ? 'Edit product' : 'تعديل المنتج'}><Edit3 size={15} /></button>}
                {canManageProducts && <button className="row-action" onClick={() => onAddVariant(product)} aria-label={english ? `Add option to ${product.name}` : `إضافة خيار إلى ${product.name}`} title={english ? 'Add color or size' : 'إضافة لون أو مقاس'}><Plus size={16} /></button>}
                {canManageInventory && product.variants.length > 0 && <button className="row-action" onClick={() => onAdjustStock(product)} aria-label={english ? `Adjust ${product.name} inventory` : `تعديل مخزون ${product.name}`} title={english ? 'Adjust inventory' : 'تعديل المخزون'}><Boxes size={15} /></button>}
              </div>}
            </article>
          )) : <div className="empty-results"><Search size={22} />{search ? noResults : (english ? 'No products yet.' : 'لا توجد منتجات بعد.')}{canManageProducts && !search && <button className="text-button" onClick={onAdd}><Plus size={14} />{t.addProduct}</button>}</div>}
        </div>
        <div className="product-pagination"><span>{english ? `${products.length} products` : `${products.length} منتج`}</span>{canSeeInventory && <span>{english ? `${totalUnits.toLocaleString('en-US')} units in stock` : `${totalUnits.toLocaleString('ar-IQ')} قطعة في المخزون`}</span>}</div>
      </div>
      {!catalogOnly && canSeeInventory && <aside className="inventory-aside">
        <div className="inventory-summary glass-card">
          <div className="summary-icon"><Boxes size={18} /></div>
          <span>{english ? 'Units in stock' : 'إجمالي القطع في المخزون'}</span>
          <strong>{totalUnits.toLocaleString(english ? 'en-US' : 'ar-IQ')} <small>{english ? 'units' : 'قطعة'}</small></strong>
          <div className="inventory-summary-footer"><span><i /> {english ? `${lowStockProducts.length} low-stock products` : `${lowStockProducts.length} منتجات منخفضة المخزون`}</span></div>
        </div>
        <div className="stock-alert-card glass-card">
          <div className="panel-heading"><div><h3>{english ? 'Stock alerts' : 'تنبيهات المخزون'}</h3><span>{english ? 'Products at or below 25 units' : 'المنتجات التي رصيدها ٢٥ قطعة أو أقل'}</span></div><span className="alert-count">{lowStockProducts.length}</span></div>
          {lowStockProducts.length ? lowStockProducts.slice(0, 4).map((product) => <div className="alert-product" key={product.id}><div className="alert-thumb product-blue">{product.name.trim().slice(0, 1)}</div><div><strong>{product.name}</strong><span>{product.totalStock} {english ? 'units remaining' : 'قطعة متبقية'}</span></div></div>) : <div className="empty-stock-alert">{english ? 'No low-stock products.' : 'لا توجد منتجات منخفضة المخزون.'}</div>}
        </div>
        <div className="inventory-hint glass-card"><Sparkles size={16} /><p>{english ? 'Add sizes and colors to track each product variant separately.' : 'أضف المقاسات والألوان لمتابعة مخزون كل خيار بشكل مستقل.'}</p></div>
        {canManageProducts && <button className="button-primary full-width" onClick={onAdd}><Plus size={16} />{t.addProduct}</button>}
      </aside>}
    </section>
  )
}

function SectionPlaceholder({
  section,
  english,
  search,
  noResults,
  onAction,
  actionLabel,
}: {
  section: SectionKey
  english: boolean
  search: string
  noResults: string
  onAction: () => void
  actionLabel: string
}) {
  const t = translations[english ? 'en' : 'ar']
  const details: Record<Exclude<SectionKey, 'dashboard' | 'orders' | 'products'>, { icon: LucideIcon; rows: string[][] }> = {
    traders: {
      icon: Users,
      rows: [
        [english ? 'Al-Rafidain Markets' : 'أسواق الرافدين', english ? 'New · Under review' : 'جديد · قيد المراجعة', english ? 'Documents received' : 'المستندات مستلمة'],
        [english ? 'Basra Commercial Center' : 'مركز البصرة التجاري', english ? 'Approved trader' : 'تاجر معتمد', english ? 'Active' : 'نشط'],
        [english ? 'Al-Nukhba Trading' : 'شركة النخبة للتجارة', english ? 'Premium trader' : 'تاجر مميز', english ? 'Active' : 'نشط'],
      ],
    },
    manufacturing: {
      icon: Sparkles,
      rows: [
        [english ? 'Private label workwear' : 'ملابس عمل بعلامة خاصة', english ? 'Logo approval' : 'اعتماد الشعار', english ? 'Awaiting approval' : 'بانتظار الموافقة'],
        [english ? 'Custom tool set · 500 pcs' : 'طقم عدد خاص · ٥٠٠ قطعة', english ? 'Sampling' : 'إعداد العينة', english ? 'In progress' : 'قيد التنفيذ'],
        [english ? 'Cotton t-shirt · 1,200 pcs' : 'تيشيرت قطني · ١٬٢٠٠ قطعة', english ? 'Production' : 'قيد التصنيع', english ? 'In production' : 'قيد الإنتاج'],
      ],
    },
    delivery: {
      icon: Truck,
      rows: [],
    },
    finance: {
      icon: Wallet,
      rows: [
        ['DJ-2047', english ? '70% deposit' : 'دفعة مقدمة ٧٠٪', '٨٤٠٬٠٠٠ د.ع'],
        ['DJ-2042', english ? 'Remaining on delivery' : 'المتبقي عند التسليم', '٣٦٠٬٠٠٠ د.ع'],
        ['DJ-2039', english ? 'Invoice issued' : 'تم إصدار الفاتورة', '٢٬١٥٠٬٠٠٠ د.ع'],
      ],
    },
    staff: {
      icon: ShieldCheck,
      rows: [
        [english ? 'Accountant' : 'محاسب', english ? 'Payments · Stock quantities' : 'الدفعات · كميات المخزون', english ? 'Active' : 'نشط'],
        [english ? 'Delivery coordinator' : 'مسؤول التسليم', english ? 'Dispatch · Handover' : 'الشحن · التسليم', english ? 'Active' : 'نشط'],
        [english ? 'Product catalog editor' : 'موظف إدخال المنتجات', english ? 'Products · Images' : 'المنتجات · الصور', english ? 'Active' : 'نشط'],
      ],
    },
    reports: {
      icon: Boxes,
      rows: [
        [english ? 'Sales performance' : 'أداء المبيعات', english ? 'Monthly summary' : 'ملخص شهري', '٢٤٬٨٥٠٬٠٠٠ د.ع'],
        [english ? 'Inventory movement' : 'حركة المخزون', english ? 'This month' : 'هذا الشهر', english ? '342 movements' : '٣٤٢ حركة'],
        [english ? 'Trader activity' : 'نشاط التجار', english ? 'Repeat orders' : 'طلبات متكررة', '٦٨٪'],
      ],
    },
    support: {
      icon: CircleHelp,
      rows: [],
    },
    whatsapp: {
      icon: MessageCircle,
      rows: [],
    },
  }
  const content = details[section as keyof typeof details]
  const Icon = content.icon
  const filteredRows = content.rows.filter((row) =>
    `${row.join(' ')}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const columnLabels = section === 'traders'
    ? [english ? 'Trader' : 'التاجر', english ? 'Classification' : 'التصنيف', english ? 'Account status' : 'الحساب']
    : section === 'manufacturing'
      ? [english ? 'Request' : 'الطلب', english ? 'Stage' : 'المرحلة', english ? 'Status' : 'الحالة']
      : section === 'delivery'
        ? [english ? 'Order' : 'الطلب', english ? 'Destination' : 'الوجهة', english ? 'Delivery status' : 'حالة التسليم']
        : section === 'finance'
          ? [english ? 'Order' : 'الطلب', english ? 'Payment status' : 'حالة الدفع', english ? 'Amount' : 'المبلغ']
          : section === 'staff'
            ? [english ? 'Job title' : 'المسمى الوظيفي', english ? 'Assigned permissions' : 'الصلاحيات الممنوحة', english ? 'Status' : 'الحالة']
            : [english ? 'Report' : 'التقرير', english ? 'Period' : 'الفترة', english ? 'Result' : 'النتيجة']

  return (
    <section className="panel table-panel glass-card section-table-panel">
      <div className="section-summary">
        <span className="section-summary-icon"><Icon size={19} /></span>
        <div><strong>{t.nav[section]}</strong><span>{section === 'staff' ? (english ? 'User access is managed by the general manager.' : 'إدارة الحسابات والصلاحيات تتم من المدير العام.') : (english ? 'Operational overview' : 'نظرة تشغيلية عامة')}</span></div>
        {section === 'staff' && <span className="permission-note"><ShieldCheck size={14} />{english ? 'Role-based access' : 'وصول حسب الدور'}</span>}
      </div>
      <div className="table-scroll">
        <table className="orders-table generic-table">
          <thead><tr>{columnLabels.map((label) => <th key={label}>{label}</th>)}<th>{english ? 'Actions' : 'إجراءات'}</th></tr></thead>
          <tbody>{filteredRows.map((row, index) => <tr key={`${row[0]}-${index}`}><td><div className="generic-primary"><span className="generic-icon"><Icon size={15} /></span><strong>{row[0]}</strong></div></td><td className="muted-cell">{row[1]}</td><td><span className={`status-pill ${index === 0 && section === 'traders' ? 'status-payment' : 'status-complete'}`}><i />{row[2]}</span></td><td><button className="row-action" aria-label={english ? 'More options' : 'خيارات'}><MoreHorizontal size={18} /></button></td></tr>)}</tbody>
        </table>
        {!filteredRows.length && <div className="empty-results"><Search size={22} />{noResults}</div>}
      </div>
      {section === 'staff' && <div className="staff-permission-banner"><ShieldCheck size={17} /><p><strong>{english ? 'Granular access control' : 'تحكم دقيق بالصلاحيات'}</strong><span>{english ? 'Create custom job titles and assign view, edit, approve, and export rights.' : 'أنشئ مسميات وظيفية مخصصة وحدد صلاحيات العرض والتعديل والموافقة والتصدير.'}</span></p><button className="button-secondary compact-button" onClick={onAction}><Settings2 size={14} />{english ? 'Manage roles' : 'إدارة الأدوار'}</button></div>}
      <div className="generic-footer"><span>{english ? `Showing ${filteredRows.length} records` : `عرض ${filteredRows.length} سجلات`}</span><button className="text-button" onClick={onAction}>{actionLabel}{english ? <ArrowUpRight size={14} /> : <ArrowUpLeft size={14} />}</button></div>
    </section>
  )
}

function App() {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return <DemoAuthGate />
  return (
    <AuthGate>
      {({ user, logout, updateUser }) => (
        <DashboardApp user={user} onLogout={logout} onUserUpdated={updateUser} />
      )}
    </AuthGate>
  )
}

export default App
