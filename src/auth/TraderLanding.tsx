import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowUpLeft,
  BadgeCheck,
  Building2,
  Check,
  CircleHelp,
  Clock3,
  Download,
  Factory,
  Globe2,
  LoaderCircle,
  LogOut,
  Minus,
  Moon,
  PackageSearch,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Trash2,
  Truck,
} from 'lucide-react'
import type { TraderProfile } from './AuthGate'
import { getDemoBusinessPhotoUrl } from '../demo/commerce'
import { apiRequest, downloadFile } from '../lib/api'
import TraderSupport from './TraderSupport'
import './AuthGate.css'

type CatalogVariant = {
  id: string
  color: string
  size: string
  stock: number
}

type CatalogMedia = {
  id: string
  kind: 'image' | 'video'
  contentType: string
  size: number
}

type CatalogProduct = {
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
  variants: CatalogVariant[]
  media: CatalogMedia[]
}

type CartLine = {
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

type TraderOrder = {
  id: string
  orderNumber: string
  traderName: string
  companyName: string
  businessLocation: string
  hasBusinessPhoto: boolean
  requiresTraderReview: boolean
  status: string
  deliveryMethod: 'company_pickup' | 'trader_company'
  deliveryStatus: 'pending' | 'preparing' | 'in_transit' | 'arrived_in_iraq' | 'ready_for_pickup' | 'delivered'
  deliveryAddress: string
  carrier: string
  trackingNumber: string
  deliveryNotes: string
  shippingCost: number
  productShippingAmount: number
  customsAmount: number
  totalAmount: number
  subtotal: number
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
  payments: {
    id: string
    stage: 'upfront' | 'balance'
    amount: number
    method: 'cash' | 'bank_transfer' | 'card' | 'other'
    reference: string
    receivedAt: string
  }[]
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

type ManufacturingRequest = {
  id: string
  requestNumber: string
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
  status: 'submitted' | 'reviewing' | 'quoted' | 'accepted' | 'in_production' | 'ready' | 'completed' | 'declined' | 'cancelled'
  quoteTotal: number | null
  quoteLeadTimeDays: number | null
  quoteNotes: string
  quotedAt: string | null
  acceptedAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}

type TraderFactory = {
  id: string
  name: string
  location: string
  description: string
  specialties: string
  active: boolean
  productCount: number
}

type StoreTab = 'catalog' | 'cart' | 'orders' | 'factories' | 'manufacturing' | 'support'
type DeliveryMethod = TraderOrder['deliveryMethod']
type AccentTheme = 'emerald' | 'ocean' | 'violet' | 'amber' | 'rose'

type TraderLandingProps = {
  trader: TraderProfile
  onLogout: () => Promise<void>
  onProfileUpdated: (trader: TraderProfile) => void
}

function formatMoney(value: number, english: boolean) {
  return `${value.toLocaleString(english ? 'en-IQ' : 'ar-IQ')} ${english ? 'IQD' : 'د.ع'}`
}

function amountForPercent(amount: number, percentage: number) {
  return Number((BigInt(amount) * BigInt(percentage) + 50n) / 100n)
}

function businessPhotoUrl() {
  return import.meta.env.VITE_DEMO_MODE === 'true'
    ? getDemoBusinessPhotoUrl()
    : '/api/trader-auth/business-photo'
}

function savedAccentTheme(): AccentTheme {
  const saved = window.localStorage.getItem('dijla-accent') ?? window.localStorage.getItem('dijla-trader-accent')
  return saved === 'ocean' || saved === 'violet' || saved === 'amber' || saved === 'rose'
    ? saved
    : 'emerald'
}

export default function TraderLanding({ trader, onLogout, onProfileUpdated }: TraderLandingProps) {
  const [language, setLanguage] = useState<'ar' | 'en'>(() => window.localStorage.getItem('dijla-language') === 'en' ? 'en' : 'ar')
  const english = language === 'en'
  const approved = trader.reviewStatus === 'approved'
  const createdAt = new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium' })
    .format(new Date(trader.createdAt))
  const [tab, setTab] = useState<StoreTab>('catalog')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const savedTheme = window.localStorage.getItem('dijla-theme') ?? window.localStorage.getItem('dijla-trader-theme')
    return savedTheme === 'light' ? 'light' : 'dark'
  })
  const [accent, setAccent] = useState<AccentTheme>(savedAccentTheme)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [catalog, setCatalog] = useState<CatalogProduct[]>([])
  const [factories, setFactories] = useState<TraderFactory[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [orders, setOrders] = useState<TraderOrder[]>([])
  const [manufacturingRequests, setManufacturingRequests] = useState<ManufacturingRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({})
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('company_pickup')
  const [deliveryAddress, setDeliveryAddress] = useState(trader.businessLocation)
  const [profileEditing, setProfileEditing] = useState(!trader.businessLocation || !trader.hasBusinessPhoto)
  const [profileLocation, setProfileLocation] = useState(trader.businessLocation)
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null)

  const toggleLanguage = () => {
    const nextLanguage = english ? 'ar' : 'en'
    setLanguage(nextLanguage)
    try {
      window.localStorage.setItem('dijla-language', nextLanguage)
      setError('')
    } catch {
      setError(english ? 'Could not save the language preference on this device.' : 'تعذر حفظ تفضيل اللغة على هذا الجهاز.')
    }
  }

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    try {
      window.localStorage.setItem('dijla-theme', nextTheme)
      setError('')
    } catch {
      setError(english ? 'Could not save the theme preference on this device.' : 'تعذر حفظ تفضيل المظهر على هذا الجهاز.')
    }
  }

  const changeAccent = (nextAccent: AccentTheme) => {
    setAccent(nextAccent)
    try {
      window.localStorage.setItem('dijla-accent', nextAccent)
      setError('')
    } catch {
      setError(english ? 'Could not save the color preference on this device.' : 'تعذر حفظ تفضيل اللون على هذا الجهاز.')
    }
  }

  const loadWorkspace = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [catalogResponse, cartResponse, ordersResponse, manufacturingResponse, factoriesResponse] = await Promise.all([
        apiRequest<{ products: CatalogProduct[] }>('/api/trader-auth/catalog'),
        apiRequest<{ items: CartLine[] }>('/api/trader-auth/cart'),
        apiRequest<{ orders: TraderOrder[] }>('/api/trader-auth/orders'),
        apiRequest<{ requests: ManufacturingRequest[] }>('/api/trader-auth/manufacturing/requests'),
        apiRequest<{ factories: TraderFactory[] }>('/api/trader-auth/factories'),
      ])
      setCatalog(catalogResponse.products)
      setCart(cartResponse.items)
      setOrders(ordersResponse.orders)
      setManufacturingRequests(manufacturingResponse.requests)
      setFactories(factoriesResponse.factories)
      setSelectedVariants((current) => {
        const next = { ...current }
        for (const product of catalogResponse.products) {
          const currentVariant = product.variants.find((variant) => variant.id === next[product.id])
          if (!currentVariant || currentVariant.stock === 0) {
            next[product.id] = product.variants.find(({ stock }) => stock > 0)?.id
              ?? product.variants[0]?.id
              ?? ''
          }
        }
        return next
      })
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load your store.' : 'تعذر تحميل مساحة التاجر.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  const saveBusinessProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const profile = new FormData()
      profile.set('businessLocation', profileLocation)
      if (profilePhoto) profile.set('businessPhoto', profilePhoto)
      const response = await apiRequest<{ trader: TraderProfile }>('/api/trader-auth/business-profile', {
        method: 'PUT',
        body: profile,
      })
      onProfileUpdated(response.trader)
      setProfileLocation(response.trader.businessLocation)
      setDeliveryAddress(response.trader.businessLocation)
      setProfilePhoto(null)
      setProfileEditing(false)
      setNotice(english ? 'Business details were saved.' : 'تم حفظ تفاصيل المنشأة.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not save your business details.' : 'تعذر حفظ تفاصيل المنشأة.'))
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    // Load the trader's catalog, persistent cart, and order history after authentication.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadWorkspace()
  }, [loadWorkspace])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = english ? 'ltr' : 'rtl'
  }, [english, language])

  const regularCatalog = useMemo(() => catalog.filter(({ factoryId }) => !factoryId), [catalog])
  const filteredCatalog = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return regularCatalog.filter((product) => {
      if (selectedCategory && product.category !== selectedCategory) return false
      if (!term) return true
      const variants = product.variants.map(({ color, size }) => `${color} ${size}`).join(' ')
      return `${product.name} ${product.category} ${product.description} ${variants}`
        .toLocaleLowerCase()
        .includes(term)
    })
  }, [regularCatalog, search, selectedCategory])

  const categories = useMemo(
    () => [...new Set(regularCatalog.map(({ category }) => category))].sort((a, b) => a.localeCompare(b)),
    [regularCatalog],
  )

  const cartTotal = cart.reduce((total, item) => total + item.lineTotal, 0)
  const customsTotal = cart.reduce((total, item) => total + item.customsFeePerUnit * item.quantity, 0)
  const productShippingTotal = cart.reduce((total, item) => total + item.shippingFeePerUnit * item.quantity, 0)
  const paymentBase = cartTotal + customsTotal + productShippingTotal
  const upfrontPercent = 100 - trader.deferredPercent
  const upfrontAmount = amountForPercent(paymentBase, upfrontPercent)
  const balanceAmount = paymentBase - upfrontAmount
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const quantitiesByProduct = cart.reduce<Record<string, number>>((totals, item) => {
    totals[item.productId] = (totals[item.productId] ?? 0) + item.quantity
    return totals
  }, {})
  const minimumsByProduct = cart.reduce<Record<string, number>>((minimums, item) => {
    minimums[item.productId] = item.minimumOrderQuantity
    return minimums
  }, {})
  const unmetMinimums = Object.entries(minimumsByProduct).filter(
    ([productId, minimum]) => (quantitiesByProduct[productId] ?? 0) < minimum,
  )

  const updateCart = async (variantId: string, quantity: number): Promise<boolean> => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ items: CartLine[] }>(`/api/trader-auth/cart/items/${variantId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      })
      setCart(response.items)
      return true
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : (english ? 'Could not update your cart.' : 'تعذر تحديث السلة.'))
      return false
    } finally {
      setSaving(false)
    }
  }

  const removeCartItem = async (variantId: string) => {
    setSaving(true)
    setError('')
    try {
      const response = await apiRequest<{ items: CartLine[] }>(`/api/trader-auth/cart/items/${variantId}`, {
        method: 'DELETE',
      })
      setCart(response.items)
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : (english ? 'Could not remove this item.' : 'تعذر حذف الصنف من السلة.'))
    } finally {
      setSaving(false)
    }
  }

  const addToCart = async (product: CatalogProduct, requestedQuantity?: number) => {
    const variantId = selectedVariants[product.id]
    const variant = product.variants.find((option) => option.id === variantId)
    const quantity = requestedQuantity ?? quantities[product.id] ?? 1
    if (!variant || quantity < 1) return
    const existingQuantity = cart.find((item) => item.variantId === variantId)?.quantity ?? 0
    if (await updateCart(variantId, existingQuantity + quantity)) setTab('cart')
  }

  const submitOrder = async () => {
    if (unmetMinimums.length) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ order: TraderOrder }>('/api/trader-auth/orders', {
        method: 'POST',
        body: JSON.stringify({ deliveryMethod, deliveryAddress }),
      })
      setOrders((current) => [response.order, ...current.filter(({ id }) => id !== response.order.id)])
      setCart([])
      setTab('orders')
      setNotice(english
        ? `Order ${response.order.orderNumber} was submitted successfully.`
        : `تم إرسال الطلب ${response.order.orderNumber} بنجاح.`)
      try {
        const [catalogResponse, ordersResponse] = await Promise.all([
          apiRequest<{ products: CatalogProduct[] }>('/api/trader-auth/catalog'),
          apiRequest<{ orders: TraderOrder[] }>('/api/trader-auth/orders'),
        ])
        setCatalog(catalogResponse.products)
        setOrders(ordersResponse.orders)
      } catch {
        setError(english
          ? 'Your order was submitted, but some page data could not be refreshed.'
          : 'تم إرسال الطلب، لكن تعذر تحديث بعض البيانات المعروضة.')
      }

    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : (english ? 'Could not submit your order.' : 'تعذر إرسال الطلب.'))
    } finally {
      setSaving(false)
    }
  }

  const requestFactoryQuote = async (factory: TraderFactory, product: CatalogProduct) => {
    const quantity = quantities[product.id] ?? product.minimumOrderQuantity
    if (!Number.isSafeInteger(quantity) || quantity < product.minimumOrderQuantity) {
      setError(english
        ? `Minimum quote quantity is ${product.minimumOrderQuantity}.`
        : `الحد الأدنى لطلب عرض السعر ${product.minimumOrderQuantity} قطعة.`)
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ request: ManufacturingRequest }>(`/api/trader-auth/factories/${factory.id}/quotes`, {
        method: 'POST',
        body: JSON.stringify({ productId: product.id, quantity }),
      })
      setManufacturingRequests((current) => [response.request, ...current])
      setNotice(english
        ? `Quote request ${response.request.requestNumber} was sent to ${factory.name}.`
        : `تم إرسال طلب عرض السعر ${response.request.requestNumber} إلى ${factory.name}.`)
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : (english ? 'Could not request this factory quote.' : 'تعذر طلب عرض السعر من المصنع.'))
    } finally {
      setSaving(false)
    }
  }

  const decideManufacturingRequest = async (
    request: ManufacturingRequest,
    decision: 'accept' | 'decline' | 'cancel',
  ) => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ request: ManufacturingRequest }>(
        `/api/trader-auth/manufacturing/requests/${request.id}/decision`,
        { method: 'PATCH', body: JSON.stringify({ decision }) },
      )
      setManufacturingRequests((current) => current.map((item) =>
        item.id === response.request.id ? response.request : item,
      ))
      setNotice(english ? 'Your manufacturing request was updated.' : 'تم تحديث طلب التصنيع.')
    } catch (decisionError) {
      setError(decisionError instanceof Error
        ? decisionError.message
        : (english ? 'Could not update this manufacturing request.' : 'تعذر تحديث طلب التصنيع.'))
    } finally {
      setSaving(false)
    }
  }

  const downloadInvoice = async (order: TraderOrder) => {
    setSaving(true)
    setError('')
    try {
      await downloadFile(
        `/api/trader-auth/orders/${order.id}/invoice.xlsx`,
        `${order.orderNumber}.xlsx`,
      )
    } catch (downloadError) {
      setError(downloadError instanceof Error
        ? downloadError.message
        : (english ? 'Could not download the invoice.' : 'تعذر تنزيل الفاتورة.'))
    } finally {
      setSaving(false)
    }
  }

  const orderStatus = (status: string) => {
    if (status === 'submitted') return english ? 'Submitted' : 'مستلم'
    if (status === 'confirmed') return english ? 'Confirmed' : 'مؤكد'
    if (status === 'processing') return english ? 'Processing' : 'قيد التجهيز'
    if (status === 'completed') return english ? 'Completed' : 'مكتمل'
    return english ? 'Cancelled' : 'ملغي'
  }

  const deliveryStatusLabel = (status: TraderOrder['deliveryStatus']) => {
    const labels: Record<TraderOrder['deliveryStatus'], string> = english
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

  const manufacturingStatusLabel = (status: ManufacturingRequest['status']) => {
    const labels: Record<ManufacturingRequest['status'], string> = english
      ? {
          submitted: 'Submitted',
          reviewing: 'Under review',
          quoted: 'Quote sent',
          accepted: 'Accepted',
          in_production: 'In production',
          ready: 'Ready for handover',
          completed: 'Completed',
          declined: 'Declined',
          cancelled: 'Cancelled',
        }
      : {
          submitted: 'تم الإرسال',
          reviewing: 'قيد المراجعة',
          quoted: 'وصل عرض السعر',
          accepted: 'تم القبول',
          in_production: 'قيد التصنيع',
          ready: 'جاهز للتسليم',
          completed: 'مكتمل',
          declined: 'مرفوض',
          cancelled: 'ملغي',
        }
    return labels[status]
  }

  return (
    <main className="auth-shell trader-shell" dir={english ? 'ltr' : 'rtl'} data-theme={theme} data-accent={accent}>
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <section className="trader-landing trader-store glass-card">
        <header className="trader-landing-header">
          <div className="auth-brand">
            <div className="auth-brand-mark"><span>د</span></div>
            <div><strong>دجلة <em>جملة</em></strong><small>DIJLA WHOLESALE</small></div>
          </div>
          <div className="trader-header-actions">
            <button type="button" className="trader-language-toggle" onClick={toggleLanguage} aria-label={english ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'} title={english ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}>
              <Globe2 size={15} /><span>{english ? 'EN' : 'عربي'}</span>
            </button>
            <label className="trader-accent-picker" title={english ? 'Choose accent color' : 'اختر لون الواجهة'}>
              <Palette size={15} />
              <select aria-label={english ? 'Accent color' : 'لون الواجهة'} value={accent} onChange={(event) => {
                const value = event.currentTarget.value
                if (value === 'emerald' || value === 'ocean' || value === 'violet' || value === 'amber' || value === 'rose') changeAccent(value)
              }}>
                <option value="emerald">{english ? 'Emerald' : 'زمردي'}</option>
                <option value="ocean">{english ? 'Ocean' : 'بحري'}</option>
                <option value="violet">{english ? 'Violet' : 'بنفسجي'}</option>
                <option value="amber">{english ? 'Amber' : 'كهرماني'}</option>
                <option value="rose">{english ? 'Rose' : 'وردي'}</option>
              </select>
            </label>
            <button type="button" className="trader-theme-toggle" onClick={toggleTheme} aria-label={theme === 'dark' ? (english ? 'Switch to light theme' : 'التبديل إلى الوضع النهاري') : (english ? 'Switch to dark theme' : 'التبديل إلى الوضع الليلي')}>
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              {theme === 'dark' ? (english ? 'Light' : 'نهاري') : (english ? 'Dark' : 'ليلي')}
            </button>
            <button type="button" className="trader-logout" onClick={() => void onLogout()}>
              <LogOut size={15} />{english ? 'Sign out' : 'تسجيل الخروج'}
            </button>
          </div>
        </header>

        <div className="trader-welcome trader-store-welcome">
          <span className="auth-kicker"><PackageSearch size={15} />{english ? 'TRADER WHOLESALE STORE' : 'متجر التاجر للجملة'}</span>
          <h1>{english ? `Welcome, ${trader.fullName}` : `أهلًا ${trader.fullName}`}</h1>
          <p>{english ? 'Browse wholesale products, build your order, and track submitted requests from one place.' : 'استعرض منتجات الجملة، كوّن طلبك، وتابع الطلبات المرسلة من مكان واحد.'}</p>
        </div>

        <div className={`trader-review-banner ${approved ? 'approved' : ''}`}>
          <span className="trader-review-icon">{approved ? <BadgeCheck size={19} /> : <Clock3 size={19} />}</span>
          <div>
            <strong>{approved ? (english ? 'Account approved' : 'الحساب معتمد') : (english ? 'Account under review' : 'الحساب قيد المراجعة')}</strong>
            <p>{approved
              ? (english ? 'You can place wholesale orders with your approved account.' : 'يمكنك تقديم طلبات الجملة بحسابك المعتمد.')
              : (english ? 'You may place your first order now. It will be marked for the team to review your trader account.' : 'يمكنك تقديم طلبك الأول الآن، وسيظهر للفريق أنه مرتبط بتاجر جديد لمراجعة حسابه.')}</p>
          </div>
          <span className="trader-review-status">{approved ? (english ? 'Approved' : 'معتمد') : (english ? 'Pending' : 'قيد المراجعة')}</span>
        </div>

        <div className="trader-profile-grid">
          <article><span><Building2 size={15} />{english ? 'Business' : 'المنشأة'}</span><strong>{trader.companyName}</strong></article>
          <article><span><ShieldCheck size={15} />{english ? 'Account email' : 'البريد المسجل'}</span><strong dir="ltr">{trader.email}</strong></article>
          <article><span><Building2 size={15} />{english ? 'Business location' : 'موقع العمل'}</span><strong>{trader.businessLocation || (english ? 'Not provided' : 'لم يحدد بعد')}</strong></article>
          <article><span><Clock3 size={15} />{english ? 'Registered' : 'تاريخ التسجيل'}</span><strong>{createdAt}</strong></article>
          <article className="trader-profile-photo">
            <span><Store size={15} />{english ? 'Storefront photo' : 'صورة واجهة المنشأة'}</span>
            {trader.hasBusinessPhoto
              ? <img src={businessPhotoUrl()} alt={english ? 'Your business storefront' : 'واجهة منشأتك'} />
              : <strong>{english ? 'Photo required' : 'الصورة مطلوبة'}</strong>}
          </article>
        </div>

        <div className="trader-profile-actions">
          {!profileEditing && <button className="trader-inline-link" onClick={() => setProfileEditing(true)}>{english ? 'Update business details' : 'تعديل تفاصيل المنشأة'}<Building2 size={14} /></button>}
        </div>
        {profileEditing && <form className="trader-business-profile-form" onSubmit={(event) => void saveBusinessProfile(event)}>
          <div className="trader-profile-form-heading">
            <div><strong>{english ? 'Business verification details' : 'بيانات التحقق من المنشأة'}</strong><span>{english ? 'Your location and storefront photo are shared with authorized review staff.' : 'لن تظهر بيانات الموقع والصورة إلا للتاجر والموظفين المخولين بمراجعة الحساب.'}</span></div>
            {trader.businessLocation && trader.hasBusinessPhoto && <button type="button" className="trader-inline-link" onClick={() => setProfileEditing(false)}>{english ? 'Cancel' : 'إلغاء'}</button>}
          </div>
          <label className="trader-business-field"><span>{english ? 'Work location' : 'موقع العمل'}</span><textarea required minLength={5} maxLength={300} rows={2} value={profileLocation} onChange={(event) => setProfileLocation(event.target.value)} placeholder={english ? 'City, district, and a nearby landmark' : 'المحافظة، المنطقة، وأقرب نقطة دالة'} /></label>
          <label className="trader-business-field"><span>{english ? 'Storefront / company entrance photo' : 'صورة واجهة الشركة أو باب المحل'}</span><input type="file" accept="image/jpeg,image/png,image/webp" required={!trader.hasBusinessPhoto} onChange={(event) => setProfilePhoto(event.target.files?.[0] ?? null)} /><small>{profilePhoto ? profilePhoto.name : (trader.hasBusinessPhoto ? (english ? 'Choose a new photo only if you want to replace the current one.' : 'اختر صورة جديدة فقط إذا أردت استبدال الصورة الحالية.') : (english ? 'JPG, PNG, or WebP · up to 5 MB' : 'JPG أو PNG أو WebP · حتى 5 ميغابايت'))}</small></label>
          <button className="trader-submit-order trader-profile-save" type="submit" disabled={saving || (!trader.hasBusinessPhoto && !profilePhoto)}>{saving ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{english ? 'Save business details' : 'حفظ تفاصيل المنشأة'}</button>
        </form>}

        {(error || notice) && <div className={error ? 'trader-store-message is-error' : 'trader-store-message is-success'}>
          {error ? <AlertCircle size={16} /> : <Check size={16} />}<span>{error || notice}</span>
        </div>}

        <div className="trader-store-workspace">
          <aside className="trader-store-sidebar">
            <nav className="trader-store-tabs" aria-label={english ? 'Trader workspace' : 'مساحة التاجر'}>
              <button className={tab === 'catalog' ? 'selected' : ''} onClick={() => setTab('catalog')}><Store size={16} /><span>{english ? 'Catalog' : 'الكتالوج'}</span></button>
              <button className={tab === 'cart' ? 'selected' : ''} onClick={() => setTab('cart')}><ShoppingBag size={16} /><span>{english ? 'Cart' : 'السلة'}</span><b>{cartCount}</b></button>
              <button className={tab === 'orders' ? 'selected' : ''} onClick={() => setTab('orders')}><PackageSearch size={16} /><span>{english ? 'My orders' : 'طلباتي'}</span><b>{orders.length}</b></button>
              <button className={tab === 'factories' ? 'selected' : ''} onClick={() => setTab('factories')}><Factory size={16} /><span>{english ? 'Factories' : 'المصانع'}</span><b>{factories.length}</b></button>
              <button className={tab === 'manufacturing' ? 'selected' : ''} onClick={() => setTab('manufacturing')}><Sparkles size={16} /><span>{english ? 'Private label' : 'التصنيع الخاص'}</span><b>{manufacturingRequests.length}</b></button>
              <button className={tab === 'support' ? 'selected' : ''} onClick={() => setTab('support')}><CircleHelp size={16} /><span>{english ? 'Support' : 'الدعم الفني'}</span></button>
            </nav>
            <div className="trader-sidebar-summary">
              <span>{english ? 'Cart subtotal' : 'مجموع السلة'}</span>
              <strong>{formatMoney(cartTotal, english)}</strong>
              <small>{english ? `${cartCount} pieces · ${orders.length} orders` : `${cartCount} قطعة · ${orders.length} طلب`}</small>
              <button onClick={() => setTab('cart')} disabled={!cart.length}><ShoppingBag size={14} />{english ? 'Review cart' : 'مراجعة السلة'}</button>
            </div>
            {orders.some(({ requiresTraderReview }) => requiresTraderReview) && <div className="trader-sidebar-review"><Clock3 size={14} /><span>{english ? 'An order is awaiting new-trader review.' : 'يوجد طلب مرتبط بمراجعة حساب التاجر.'}</span></div>}
          </aside>
          <div className="trader-store-main">
        {loading ? (
          <div className="trader-store-loading"><LoaderCircle size={20} className="loading-spin" />{english ? 'Loading your wholesale store...' : 'جارٍ تحميل متجر الجملة...'}</div>
        ) : tab === 'catalog' ? (
          <section className="trader-catalog-section">
            <div className="trader-catalog-toolbar">
              <div><h2>{english ? 'Wholesale catalog' : 'كتالوج الجملة'}</h2><p>{english ? 'Minimum quantities are applied to each product.' : 'يُحتسب الحد الأدنى لكل منتج على مجموع خياراته.'}</p></div>
              <label className="trader-catalog-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={english ? 'Find a product...' : 'ابحث عن منتج...'} /></label>
            </div>
            <div className="trader-category-filters" aria-label={english ? 'Product categories' : 'تصنيفات المنتجات'}>
              <button className={!selectedCategory ? 'selected' : ''} onClick={() => setSelectedCategory('')}>{english ? 'All' : 'الكل'}<b>{regularCatalog.length}</b></button>
              {categories.map((category) => <button key={category} className={selectedCategory === category ? 'selected' : ''} onClick={() => setSelectedCategory(category)}>{category}<b>{regularCatalog.filter((product) => product.category === category).length}</b></button>)}
            </div>
            {filteredCatalog.length ? <div className="trader-product-grid">{filteredCatalog.map((product) => {
              const variantId = selectedVariants[product.id] ?? product.variants[0]?.id ?? ''
              const variant = product.variants.find((option) => option.id === variantId)
              const quantity = quantities[product.id] ?? 1
              return (
                <article className="trader-product-card" key={product.id}>
                  <div className={`trader-product-art ${product.media.length ? 'has-media' : ''}`}>
                    {product.media.length
                      ? product.media.map((media) => media.kind === 'image' ? (
                        <img
                          key={media.id}
                          src={`/api/trader-auth/catalog/${product.id}/media/${media.id}`}
                          alt={product.name}
                        />
                      ) : (
                        <video key={media.id} controls preload="metadata" aria-label={`${english ? 'Product video' : 'فيديو المنتج'}: ${product.name}`}>
                          <source src={`/api/trader-auth/catalog/${product.id}/media/${media.id}`} type={media.contentType} />
                        </video>
                      ))
                      : <PackageSearch size={25} />}
                    <span>{product.category}</span>
                  </div>
                  <div className="trader-product-content">
                    <span className="trader-product-category">{product.category}</span>
                    <h3>{product.name}</h3>
                    {product.description && <p className="trader-product-description">{product.description}</p>}
                    <strong className="trader-product-price">{formatMoney(product.wholesalePrice, english)} <small>{english ? 'per piece' : 'للقطعة'}</small></strong>
                    <span className="trader-minimum-note">{english ? `Minimum ${product.minimumOrderQuantity} pieces per product` : `الحد الأدنى ${product.minimumOrderQuantity} قطعة للمنتج`}</span>
                    {(product.customsDetails || product.customsFeePerUnit > 0) && <span className="trader-minimum-note">{product.customsDetails || (english ? 'Customs clearance' : 'التخليص الكمركي')}{product.customsFeePerUnit > 0 ? ` · ${formatMoney(product.customsFeePerUnit, english)} ${english ? 'per piece' : 'للقطعة'}` : ''}</span>}
                    <label className="trader-product-field"><span>{english ? 'Color / size' : 'اللون / المقاس'}</span>
                      <select value={variantId} onChange={(event) => {
                        setSelectedVariants((current) => ({ ...current, [product.id]: event.target.value }))
                        setQuantities((current) => ({ ...current, [product.id]: 1 }))
                      }} disabled={!product.variants.length}>
                        {product.variants.map((option) => <option key={option.id} value={option.id} disabled={option.stock < 1}>{option.color} · {option.size} — {option.stock} {english ? 'available' : 'متاح'}</option>)}
                      </select>
                    </label>
                    <div className="trader-product-actions">
                      <label className="trader-quantity-input"><span>{english ? 'Qty' : 'الكمية'}</span><input type="number" min="1" max={variant?.stock ?? 1} step="1" value={quantity} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: Number(event.target.value) }))} /></label>
                      <button className="trader-add-button" disabled={!variant || variant.stock < 1 || quantity < 1 || quantity > (variant?.stock ?? 0) || saving} onClick={() => void addToCart(product)}><Plus size={15} />{english ? 'Add to cart' : 'أضف للسلة'}</button>
                    </div>
                    <span className={`trader-stock-note ${product.totalStock <= 0 ? 'out-of-stock' : ''}`}>{product.totalStock > 0 ? (english ? `${product.totalStock} pieces in stock` : `${product.totalStock} قطعة متوفرة`) : (english ? 'Out of stock' : 'نفد المخزون')}</span>
                  </div>
                </article>
              )
            })}</div> : <div className="trader-store-empty"><Search size={20} />{english ? 'No matching products found.' : 'لا توجد منتجات مطابقة.'}</div>}
          </section>
        ) : tab === 'cart' ? (
          <section className="trader-cart-section">
            <div className="trader-catalog-toolbar"><div><h2>{english ? 'Your order cart' : 'سلة طلبك'}</h2><p>{english ? 'Inventory is confirmed again when you submit.' : 'سيُتحقق من المخزون مرة أخرى عند إرسال الطلب.'}</p></div></div>
            {cart.length ? <>
              <div className="trader-cart-lines">{cart.map((item) => (
                <article className="trader-cart-line" key={item.variantId}>
                  <div className="trader-cart-item-info"><strong>{item.productName}</strong><span>{item.color} · {item.size}</span><small>{formatMoney(item.unitPrice, english)} {english ? 'each' : 'للقطعة'}{item.shippingFeePerUnit > 0 ? ` · ${english ? 'shipping' : 'شحن'} ${formatMoney(item.shippingFeePerUnit * item.quantity, english)}` : ''}</small></div>
                  <div className="trader-cart-quantity">
                    <button aria-label={english ? 'Decrease quantity' : 'تقليل الكمية'} disabled={saving || item.quantity <= 1} onClick={() => void updateCart(item.variantId, item.quantity - 1)}><Minus size={13} /></button>
                    <span>{item.quantity}</span>
                    <button aria-label={english ? 'Increase quantity' : 'زيادة الكمية'} disabled={saving || item.quantity >= item.availableStock} onClick={() => void updateCart(item.variantId, item.quantity + 1)}><Plus size={13} /></button>
                  </div>
                  <strong className="trader-cart-line-total">{formatMoney(item.lineTotal, english)}</strong>
                  <button className="trader-remove-line" aria-label={english ? 'Remove item' : 'حذف الصنف'} disabled={saving} onClick={() => void removeCartItem(item.variantId)}><Trash2 size={15} /></button>
                </article>
              ))}</div>
              {Object.entries(minimumsByProduct).map(([productId, minimum]) => {
                const total = quantitiesByProduct[productId] ?? 0
                const itemName = cart.find((item) => item.productId === productId)?.productName ?? ''
                return <div key={productId} className={`trader-minimum-status ${total >= minimum ? 'is-met' : 'is-unmet'}`}>
                  {total >= minimum ? <Check size={14} /> : <AlertCircle size={14} />}
                  <span>{itemName}: {english ? `${total} / ${minimum} minimum pieces` : `${total} / ${minimum} قطعة كحد أدنى`}</span>
                </div>
              })}
              <div className="trader-checkout">
                <div className="trader-delivery-choice">
                  <h3>{english ? 'Delivery method' : 'طريقة الاستلام'}</h3>
                  <button className={deliveryMethod === 'company_pickup' ? 'selected' : ''} onClick={() => setDeliveryMethod('company_pickup')}><Building2 size={16} /><span><strong>{english ? 'Pick up from company' : 'استلام من موقع الشركة'}</strong><small>{english ? 'Collect the order from our company location.' : 'استلام الطلب من موقع شركتنا.'}</small></span><i /></button>
                  <button className={deliveryMethod === 'trader_company' ? 'selected' : ''} onClick={() => setDeliveryMethod('trader_company')}><Truck size={16} /><span><strong>{english ? 'Deliver to my business' : 'توصيل إلى شركتي'}</strong><small>{english ? 'Delivery details will be arranged with your order.' : 'سيتم تنسيق تفاصيل التوصيل مع طلبك.'}</small></span><i /></button>
                </div>
                {deliveryMethod === 'trader_company' && <label className="trader-business-field trader-order-address"><span>{english ? 'Delivery address for this order' : 'عنوان التوصيل لهذا الطلب'}</span><textarea required minLength={5} maxLength={300} rows={2} value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} placeholder={english ? 'City, district, street, and a nearby landmark' : 'المحافظة، المنطقة، الشارع، وأقرب نقطة دالة'} /></label>}
                <div className="trader-order-summary">
                  <span>{english ? 'Merchandise subtotal' : 'مجموع البضائع'}</span>
                  <strong>{formatMoney(cartTotal, english)}</strong>
                  <span>{english ? 'Customs clearance' : 'التخليص الكمركي'}</span>
                  <strong>{formatMoney(customsTotal, english)}</strong>
                  <span>{english ? 'Product shipping' : 'شحن المنتجات'}</span>
                  <strong>{formatMoney(productShippingTotal, english)}</strong>
                  <span>{english ? 'Order total' : 'إجمالي الطلب'}</span>
                  <strong>{formatMoney(paymentBase, english)}</strong>
                  <small>{english
                    ? `${upfrontPercent}% due with order: ${formatMoney(upfrontAmount, true)} · ${trader.deferredPercent}% balance: ${formatMoney(balanceAmount, true)}. Product shipping is included; delivery fees, if any, are due at handover.`
                    : `${upfrontPercent}٪ عند الطلب: ${formatMoney(upfrontAmount, false)} · ${trader.deferredPercent}٪ رصيد: ${formatMoney(balanceAmount, false)}. شحن المنتجات مشمول؛ تضاف أجور التوصيل - إن وجدت - عند التسليم.`}</small>
                  <button className="trader-submit-order" disabled={saving || unmetMinimums.length > 0} onClick={() => void submitOrder()}>
                    {saving ? <LoaderCircle size={15} className="loading-spin" /> : <Check size={15} />}
                    {english ? 'Submit order' : 'إرسال الطلب'}
                  </button>
                </div>
              </div>
            </> : <div className="trader-store-empty"><ShoppingBag size={21} /><span>{english ? 'Your cart is empty.' : 'سلتك فارغة.'}</span><button className="trader-inline-link" onClick={() => setTab('catalog')}>{english ? 'Browse catalog' : 'تصفح الكتالوج'}<ArrowUpLeft size={14} /></button></div>}
          </section>
        ) : tab === 'orders' ? (
          <section className="trader-orders-section">
            <div className="trader-catalog-toolbar"><div><h2>{english ? 'My orders' : 'طلباتي'}</h2><p>{english ? 'Review submitted orders and their current status.' : 'راجع طلباتك المرسلة وحالتها الحالية.'}</p></div></div>
            {orders.length ? <div className="trader-order-list">{orders.map((order) => (
              <details className="trader-order-card" key={order.id}>
                <summary><span className="trader-order-number"><strong>{order.orderNumber}</strong><small>{new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}</small></span><span className="trader-order-status">{orderStatus(order.status)}</span><strong className="trader-order-total">{formatMoney(order.totalAmount, english)}</strong><span className="trader-order-expand">{english ? 'Details' : 'التفاصيل'}</span></summary>
                <div className="trader-order-details">
                  {order.requiresTraderReview && <div className="trader-order-review"><Clock3 size={14} />{english ? 'Your trader profile is pending review. The team has been notified with this order.' : 'ملفك التجاري قيد المراجعة، وقد وصل إشعار للفريق مرتبط بهذا الطلب.'}</div>}
                  <div className="trader-order-delivery">{order.deliveryMethod === 'company_pickup' ? <Building2 size={14} /> : <Truck size={14} />}{order.deliveryMethod === 'company_pickup' ? (english ? 'Pick up from company' : 'استلام من موقع الشركة') : (english ? `Deliver to ${trader.companyName}` : `توصيل إلى ${trader.companyName}`)}</div>
                  <div className="trader-order-delivery">{deliveryStatusLabel(order.deliveryStatus)}</div>
                  {order.deliveryMethod === 'trader_company' && order.deliveryAddress && <div className="trader-order-business-location"><Building2 size={14} /><span>{order.deliveryAddress}</span></div>}
                  {(order.carrier || order.trackingNumber) && <div className="trader-order-business-location"><Truck size={14} /><span>{[order.carrier, order.trackingNumber && `${english ? 'Tracking' : 'التتبع'}: ${order.trackingNumber}`].filter(Boolean).join(' · ')}</span></div>}
                  {order.businessLocation && <div className="trader-order-business-location"><Building2 size={14} /><span>{order.businessLocation}</span></div>}
                  {order.hasBusinessPhoto && <img className="trader-order-business-photo" src={businessPhotoUrl()} alt={english ? 'Your registered business storefront' : 'واجهة منشأتك المسجلة'} />}
                  {order.items.map((item, index) => <div className="trader-order-item" key={`${order.id}-${index}`}><span>{item.productName} · {item.color} · {item.size}{item.customsDetails ? ` · ${item.customsDetails}` : ''}</span><span>{item.quantity} × {formatMoney(item.unitPrice, english)}{item.customsFeePerUnit > 0 ? ` · ${english ? 'Customs' : 'تخليص'} ${formatMoney(item.customsTotal, english)}` : ''}{item.shippingFeePerUnit > 0 ? ` · ${english ? 'Product shipping' : 'شحن المنتج'} ${formatMoney(item.shippingFeePerUnit * item.quantity, english)}` : ''}</span><strong>{formatMoney(item.lineTotal + item.customsTotal + item.shippingFeePerUnit * item.quantity, english)}</strong></div>)}
                  <div className="trader-order-payment-summary">
                    <div><span>{english ? 'Merchandise subtotal' : 'مجموع البضائع'}</span><strong>{formatMoney(order.subtotal, english)}</strong></div>
                    <div><span>{english ? 'Customs clearance' : 'التخليص الكمركي'}</span><strong>{formatMoney(order.customsAmount, english)}</strong></div>
                    <div><span>{english ? 'Product shipping' : 'شحن المنتجات'}</span><strong>{formatMoney(order.productShippingAmount, english)}</strong></div>
                    <div><span>{english ? 'Delivery fee' : 'أجور التوصيل'}</span><strong>{formatMoney(order.shippingCost, english)}</strong></div>
                    <div><span>{english ? 'Total order value' : 'إجمالي الطلب'}</span><strong>{formatMoney(order.totalAmount, english)}</strong></div>
                    <div><span>{english ? `Initial payment · ${order.upfrontPercent}%` : `الدفعة الأولى · ${order.upfrontPercent}٪`}</span><strong>{formatMoney(order.upfrontAmount, english)}{order.upfrontPaid && <small>{english ? 'Received' : 'مستلمة'}</small>}</strong></div>
                    <div><span>{english ? 'Deferred balance + delivery fee' : 'الرصيد المؤجل وأجور التوصيل'}</span><strong>{formatMoney(order.balanceAmount, english)}{order.balancePaid && <small>{english ? 'Received' : 'مستلم'}</small>}</strong></div>
                    <div><span>{english ? 'Total received' : 'إجمالي المقبوض'}</span><strong>{formatMoney(order.amountReceived, english)}</strong></div>
                    <div><span>{english ? 'Remaining balance' : 'الرصيد المتبقي'}</span><strong>{formatMoney(order.remainingAmount, english)}</strong></div>
                  </div>
                  {(order.arrivedInIraqAt || order.deliveryStatus === 'ready_for_pickup') && order.remainingAmount > 0 && <div className="trader-order-review"><Truck size={14} />{english ? 'Your order is ready for handover. The remaining balance is payable when you receive the goods.' : 'أصبح طلبك جاهزًا للاستلام؛ يُدفع الرصيد المتبقي عند استلام البضاعة.'}</div>}
                  <button className="trader-order-invoice" disabled={saving} onClick={() => void downloadInvoice(order)}>{saving ? <LoaderCircle size={13} className="loading-spin" /> : <Download size={13} />}{english ? 'Download Excel invoice' : 'تنزيل فاتورة Excel'}</button>
                </div>
              </details>
            ))}</div> : <div className="trader-store-empty"><PackageSearch size={21} /><span>{english ? 'You have not submitted an order yet.' : 'لم ترسل أي طلب بعد.'}</span><button className="trader-inline-link" onClick={() => setTab('catalog')}>{english ? 'Start shopping' : 'ابدأ التسوق'}<ArrowUpLeft size={14} /></button></div>}
          </section>
        ) : tab === 'factories' ? (
          <section className="trader-factories-section">
            <div className="trader-catalog-toolbar">
              <div><h2>{english ? 'Partner factories' : 'المصانع الجاهزة'}</h2><p>{english ? 'Factories and available wholesale items published by the Dijla team.' : 'مصانع ومنتجات جاهزة يضيفها فريق دجلة وتظهر لك مباشرة.'}</p></div>
            </div>
            {factories.length ? <div className="trader-factory-list">{factories.map((factory) => {
              const offerings = catalog.filter(({ factoryId }) => factoryId === factory.id)
              return (
                <article className="trader-factory-card" key={factory.id}>
                  <header>
                    <span className="trader-factory-icon"><Factory size={19} /></span>
                    <div><h3>{factory.name}</h3><p>{[factory.location, factory.specialties].filter(Boolean).join(' · ')}</p></div>
                    <span className="trader-factory-count">{offerings.length} {english ? 'offers' : 'منتج متاح'}</span>
                  </header>
                  {factory.description && <p className="trader-factory-description">{factory.description}</p>}
                  {offerings.length ? <div className="trader-factory-products">{offerings.map((product) => {
                    const variantId = selectedVariants[product.id] ?? product.variants.find(({ stock }) => stock > 0)?.id ?? product.variants[0]?.id ?? ''
                    const quantity = quantities[product.id] ?? product.minimumOrderQuantity
                    return (
                      <article className="trader-factory-product" key={product.id}>
                        <div className="trader-factory-product-main">
                          <strong>{product.name}</strong>
                          <span>{product.category} · {product.minimumOrderQuantity} {english ? 'minimum' : 'الحد الأدنى'}</span>
                          <b>{formatMoney(product.wholesalePrice, english)} {english ? 'per piece' : 'للقطعة'}</b>
                          {product.shippingFeePerUnit > 0 && <small>{english ? 'Shipping' : 'الشحن'} · {formatMoney(product.shippingFeePerUnit, english)} {english ? 'per piece' : 'للقطعة'}</small>}
                        </div>
                        <label className="trader-factory-option">
                          <span>{english ? 'Option' : 'الخيار'}</span>
                          <select value={variantId} onChange={(event) => setSelectedVariants((current) => ({ ...current, [product.id]: event.target.value }))}>
                            {product.variants.map((variant) => <option key={variant.id} value={variant.id} disabled={variant.stock <= 0}>{variant.color} · {variant.size} — {variant.stock} {english ? 'in stock' : 'متوفر'}</option>)}
                          </select>
                        </label>
                        <label className="trader-factory-quantity"><span>{english ? 'Quantity' : 'الكمية'}</span><input type="number" min={product.minimumOrderQuantity} max={product.totalStock} step="1" value={quantity} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: Number(event.target.value) }))} /></label>
                        <div className="trader-factory-actions">
                          <button className="trader-add-button" disabled={saving || !variantId || quantity < product.minimumOrderQuantity || quantity > (product.variants.find(({ id }) => id === variantId)?.stock ?? 0) || product.totalStock <= 0} onClick={() => void addToCart(product, quantity)}><ShoppingBag size={14} />{english ? 'Add to cart' : 'أضف للسلة'}</button>
                          <button className="trader-inline-link" disabled={saving} onClick={() => void requestFactoryQuote(factory, product)}>{english ? 'Request a quote' : 'اطلب عرض سعر'}</button>
                        </div>
                      </article>
                    )
                  })}</div> : <div className="trader-store-empty"><PackageSearch size={18} />{english ? 'Factory offers are being prepared.' : 'يتم تجهيز منتجات المصنع.'}</div>}
                </article>
              )
            })}</div> : <div className="trader-store-empty"><Factory size={20} /><span>{english ? 'No ready factories are currently listed.' : 'لا توجد مصانع جاهزة منشورة حاليًا.'}</span></div>}
          </section>
        ) : tab === 'manufacturing' ? (
          <section className="trader-manufacturing-section">
            <div className="trader-catalog-toolbar">
              <div><h2>{english ? 'Factory quotes and production' : 'عروض المصانع والتصنيع'}</h2><p>{english ? 'Review your factory quote requests and follow accepted work through production.' : 'راجع عروض المصانع التي طلبتها وتابع مراحل التصنيع بعد قبول العرض.'}</p></div>
            </div>

            <div className="trader-manufacturing-history">
              <h3>{english ? 'Your manufacturing requests' : 'طلبات التصنيع الخاصة بك'}</h3>
              {manufacturingRequests.length ? manufacturingRequests.map((request) => (
                <article className="trader-manufacturing-card" key={request.id}>
                  <header><div><strong>{request.productName}</strong><small>{request.requestNumber} · {request.quantity.toLocaleString(english ? 'en-US' : 'ar-IQ')} {english ? 'pcs' : 'قطعة'}</small></div><span className={`manufacturing-status status-${request.status}`}>{manufacturingStatusLabel(request.status)}</span></header>
                  <p>{request.factoryName ? `${request.factoryName} · ` : ''}{request.productType} · {request.brandName}{request.brandMode === 'private_brand' ? (english ? ' · Private brand' : ' · علامة خاصة') : ''}</p>
                  <div className="trader-manufacturing-specifications">{request.specifications}</div>
                  {request.quoteTotal !== null && <div className="trader-manufacturing-quote">
                    <strong>{formatMoney(request.quoteTotal, english)}</strong>
                    <span>{request.quoteLeadTimeDays} {english ? 'days estimated' : 'يومًا مدة تقديرية'}</span>
                    {request.quoteNotes && <p>{request.quoteNotes}</p>}
                  </div>}
                  {request.status === 'quoted' && <div className="trader-manufacturing-actions">
                    <button className="trader-add-button" disabled={saving} onClick={() => void decideManufacturingRequest(request, 'accept')}><Check size={14} />{english ? 'Accept quote' : 'قبول العرض'}</button>
                    <button className="trader-inline-link" disabled={saving} onClick={() => void decideManufacturingRequest(request, 'decline')}>{english ? 'Decline quote' : 'رفض العرض'}</button>
                  </div>}
                  {(request.status === 'submitted' || request.status === 'reviewing') && <button className="trader-inline-link" disabled={saving} onClick={() => void decideManufacturingRequest(request, 'cancel')}>{english ? 'Cancel request' : 'إلغاء الطلب'}</button>}
                </article>
              )) : <div className="trader-store-empty"><Sparkles size={20} /><span>{english ? 'No manufacturing requests yet.' : 'لم ترسل طلب تصنيع بعد.'}</span></div>}
            </div>
          </section>
        ) : <TraderSupport language={english ? 'en' : 'ar'} />}
          </div>
        </div>

        <footer className="trader-landing-footer">© 2026 Dijla Wholesale</footer>
      </section>
    </main>
  )
}
