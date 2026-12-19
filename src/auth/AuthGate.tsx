import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowUpLeft, Building2, Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck, Sparkles, Store } from 'lucide-react'
import { apiRequest, ApiError } from '../lib/api'
import TraderLanding from './TraderLanding'
import './AuthGate.css'

export type AuthUser = {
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

type AuthResponse = { user: AuthUser }
export type TraderProfile = {
  id: string
  fullName: string
  email: string
  phone: string
  companyName: string
  businessLocation: string
  hasBusinessPhoto: boolean
  deferredPercent: number
  reviewStatus: 'pending' | 'approved'
  createdAt: string
}
type TraderAuthResponse = { trader: TraderProfile }
type SetupResponse = { needsAdministrator: boolean; usesBootstrapProfile: boolean }
type AuthMode = 'checking' | 'setup' | 'login' | 'authenticated' | 'error'
type Portal = 'management' | 'trader'
type TraderFormMode = 'login' | 'register'

type AuthGateProps = {
  children: (session: {
    user: AuthUser
    logout: () => Promise<void>
    updateUser: (user: AuthUser) => void
  }) => ReactNode
}

export default function AuthGate({ children }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('checking')
  const [setupUsesBootstrapProfile, setSetupUsesBootstrapProfile] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [trader, setTrader] = useState<TraderProfile | null>(null)
  const [portal, setPortal] = useState<Portal>('management')
  const [traderFormMode, setTraderFormMode] = useState<TraderFormMode>('login')
  const [errorMessage, setErrorMessage] = useState('')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('ali')
  const [email, setEmail] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [phone, setPhone] = useState('')
  const [businessLocation, setBusinessLocation] = useState('')
  const [businessPhoto, setBusinessPhoto] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const checkSession = useCallback(async () => {
    try {
      const setup = await apiRequest<SetupResponse>('/api/setup/status')
      if (setup.needsAdministrator) {
        setSetupUsesBootstrapProfile(setup.usesBootstrapProfile)
        setMode('setup')
        return
      }
      try {
        const session = await apiRequest<AuthResponse>('/api/auth/me')
        setUser(session.user)
        setPortal('management')
        setMode('authenticated')
        return
      } catch (managementError) {
        if (!(managementError instanceof ApiError) || managementError.status !== 401) {
          throw managementError
        }
      }
      try {
        const session = await apiRequest<TraderAuthResponse>('/api/trader-auth/me')
        setTrader(session.trader)
        setPortal('trader')
        setMode('authenticated')
      } catch (traderError) {
        if (traderError instanceof ApiError && traderError.status === 401) {
          setMode('login')
          return
        }
        throw traderError
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'تعذر الاتصال بالخادم.')
      setMode('error')
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
    // The API request completes asynchronously; its result updates the session state.
    // oxlint-disable-next-line react/set-state-in-effect
    void checkSession()
  }, [checkSession])

  const submitAuthentication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage('')
    try {
      if (mode === 'setup') {
        const session = await apiRequest<AuthResponse>('/api/setup/administrator', {
          method: 'POST',
          body: JSON.stringify(setupUsesBootstrapProfile
            ? { password }
            : { fullName: name, email, username, password }),
        })
        setUser(session.user)
        setPortal('management')
      } else if (portal === 'management') {
        const session = await apiRequest<AuthResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier: email, password }),
        })
        setUser(session.user)
      } else {
        let session: TraderAuthResponse
        if (traderFormMode === 'register') {
          if (!businessPhoto) throw new Error('أرفق صورة واضحة لواجهة الشركة أو المحل.')
          const registration = new FormData()
          registration.set('fullName', name)
          registration.set('companyName', companyName)
          registration.set('phone', phone)
          registration.set('businessLocation', businessLocation)
          registration.set('email', email)
          registration.set('password', password)
          registration.set('businessPhoto', businessPhoto)
          session = await apiRequest<TraderAuthResponse>('/api/trader-auth/register', {
              method: 'POST',
              body: registration,
            })
        } else {
          session = await apiRequest<TraderAuthResponse>('/api/trader-auth/login', {
              method: 'POST',
              body: JSON.stringify({ email, password }),
            })
        }
        setTrader(session.trader)
      }
      setMode('authenticated')
      setPassword('')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'تعذر تسجيل الدخول.')
    } finally {
      setSubmitting(false)
    }
  }

  const logout = async () => {
    await apiRequest<void>('/api/auth/logout', { method: 'POST' })
    setUser(null)
    setPassword('')
    setMode('login')
  }

  const traderLogout = async () => {
    await apiRequest<void>('/api/trader-auth/logout', { method: 'POST' })
    setTrader(null)
    setPassword('')
    setPortal('trader')
    setMode('login')
  }

  const selectPortal = (nextPortal: Portal) => {
    setPortal(nextPortal)
    setTraderFormMode('login')
    setErrorMessage('')
    setPassword('')
    setEmail('')
  }

  if (mode === 'authenticated' && trader) {
    return <TraderLanding trader={trader} onLogout={traderLogout} onProfileUpdated={setTrader} />
  }

  if (mode === 'authenticated' && user) {
    return children({ user, logout, updateUser: setUser })
  }

  if (mode === 'checking') {
    return (
      <main className="auth-shell" dir="rtl">
        <div className="auth-check glass-card">
          <div className="auth-brand-mark"><span>د</span></div>
          <div className="auth-loader" />
          <p>جارٍ تجهيز مساحة العمل الآمنة...</p>
        </div>
      </main>
    )
  }

  const isSetup = mode === 'setup'
  const isOffline = mode === 'error'
  const isTrader = portal === 'trader'
  const isTraderRegistration = isTrader && traderFormMode === 'register'

  return (
    <main className="auth-shell" dir="rtl">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-brand">
            <div className="auth-brand-mark"><span>د</span></div>
            <div><strong>دجلة <em>جملة</em></strong><small>DIJLA WHOLESALE</small></div>
          </div>
          <div className="auth-story-copy">
            <span className="auth-kicker"><Sparkles size={14} /> منصة تجارة الجملة العراقية</span>
            <h1>كل تجارتك<br /><em>تبدأ من هنا.</em></h1>
            <p>مساحة موحدة لإدارة التجار والطلبات والمخزون — بصلاحيات واضحة وتجربة مصممة لنمو أعمالك.</p>
          </div>
          <div className="auth-story-footer">
            <span><i /> بياناتك محمية ومشفّرة</span>
            <span>نسخة تأسيسية · ٠١</span>
          </div>
          <div className="auth-illustration" aria-hidden="true">
            <div className="auth-illustration-ring ring-a" />
            <div className="auth-illustration-ring ring-b" />
            <div className="auth-package package-back" />
            <div className="auth-package package-front"><span /></div>
            <div className="auth-glass-chip"><ShieldCheck size={16} /><span>صلاحياتك، تحت سيطرتك</span></div>
          </div>
        </section>

        <section className="auth-form-side">
          <form className="auth-form glass-card" onSubmit={submitAuthentication}>
            <div className="auth-form-icon">{isSetup ? <Sparkles size={19} /> : <KeyRound size={19} />}</div>
            <span className="auth-step">{isSetup ? 'التهيئة الأولية · خطوة ١ من ١' : isTrader ? 'بوابة التجار · حسابات مستقلة' : 'مساحة الإدارة الآمنة'}</span>
            <h2>{isOffline ? 'تعذر الاتصال بالخادم' : isSetup ? 'أنشئ حساب المدير العام' : isTraderRegistration ? 'أنشئ حساب التاجر' : isTrader ? 'مرحبًا بعودتك' : 'مرحبًا بعودتك'}</h2>
            <p className="auth-form-intro">
              {isOffline
                ? 'تأكد من تشغيل واجهة الموقع وواجهة API معًا، ثم أعد المحاولة.'
                : isSetup
                  ? setupUsesBootstrapProfile
                    ? 'تم تحميل بيانات الحساب من ملف إعداد محلي خارج ملفات الواجهة. أدخل كلمة مرور قوية من ١٢ حرفًا فأكثر لإكمال التهيئة.'
                    : 'أنشئ الحساب الرئيسي واختر كلمة مرور قوية من ١٢ حرفًا فأكثر؛ لا توجد كلمة مرور افتراضية.'
                  : isTraderRegistration
                    ? 'أنشئ حساب منشأتك لاستعراض كتالوج الجملة وإرسال الطلبات، حتى أثناء مراجعة حساب التاجر.'
                    : isTrader
                      ? 'ادخل إلى حساب منشأتك لاستعراض بضائع الجملة ومتابعة طلباتك.'
                      : 'سجّل الدخول للوصول إلى لوحة إدارة دجلة جملة.'}
            </p>

            {!isSetup && !isOffline && (
              <div className="auth-portal-switch" role="tablist" aria-label="نوع الحساب">
                <button type="button" className={!isTrader ? 'selected' : ''} onClick={() => selectPortal('management')} role="tab" aria-selected={!isTrader}>
                  <Building2 size={15} /> الإدارة
                </button>
                <button type="button" className={isTrader ? 'selected' : ''} onClick={() => selectPortal('trader')} role="tab" aria-selected={isTrader}>
                  <Store size={15} /> التاجر
                </button>
              </div>
            )}

            {isOffline ? (
              <>
                <div className="auth-error"><LockKeyhole size={15} /><span>{errorMessage}</span></div>
                <button type="button" className="auth-submit" onClick={() => void checkSession()}>
                  إعادة المحاولة <ArrowUpLeft size={16} />
                </button>
              </>
            ) : (
              <>
                {isSetup && !setupUsesBootstrapProfile && (
                  <label className="auth-field">
                    <span>الاسم الكامل</span>
                    <input autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="مثال: أحمد محمد" />
                  </label>
                )}
                {isSetup && !setupUsesBootstrapProfile && (
                  <label className="auth-field">
                    <span>اسم مستخدم المدير</span>
                    <input autoComplete="username" required minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" value={username} onChange={(event) => setUsername(event.target.value)} dir="ltr" />
                    <small className="auth-field-hint">يمكنك استخدام ali أو اختيار اسم آخر.</small>
                  </label>
                )}
                {isTraderRegistration && (
                  <>
                    <label className="auth-field">
                      <span>الاسم الكامل</span>
                      <input autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="اسم صاحب الحساب" />
                    </label>
                    <label className="auth-field">
                      <span>اسم الشركة أو المحل</span>
                      <input required minLength={2} maxLength={120} value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="اسم المنشأة التجارية" />
                    </label>
                    <label className="auth-field">
                      <span>رقم الهاتف</span>
                      <input autoComplete="tel" type="tel" required minLength={7} maxLength={24} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+964 7XX XXX XXXX" dir="ltr" />
                    </label>
                    <label className="auth-field">
                      <span>موقع العمل</span>
                      <textarea required minLength={5} maxLength={300} rows={2} value={businessLocation} onChange={(event) => setBusinessLocation(event.target.value)} placeholder="المحافظة، المنطقة، وأقرب نقطة دالة" />
                      <small className="auth-field-hint">اكتب عنوانًا يساعد فريقنا على التحقق من موقع المنشأة.</small>
                    </label>
                    <label className="auth-field">
                      <span>صورة واجهة الشركة أو المحل</span>
                      <input className="auth-file-input" type="file" required accept="image/jpeg,image/png,image/webp" onChange={(event) => setBusinessPhoto(event.target.files?.[0] ?? null)} />
                      <small className="auth-field-hint">{businessPhoto ? `الصورة المختارة: ${businessPhoto.name}` : 'صورة واضحة للباب أو الواجهة · JPG أو PNG أو WebP · حتى 5 MB'}</small>
                    </label>
                  </>
                )}
                {isSetup && !setupUsesBootstrapProfile && (
                  <label className="auth-field">
                    <span>البريد الإلكتروني</span>
                    <input autoComplete="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" dir="ltr" />
                  </label>
                )}
                {!isSetup && <label className="auth-field">
                  <span>{portal === 'management' && !isSetup ? 'اسم المستخدم أو البريد الإلكتروني' : 'البريد الإلكتروني'}</span>
                  <input autoComplete="username" type={portal === 'management' && !isSetup ? 'text' : 'email'} required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder={portal === 'management' && !isSetup ? 'ali أو name@company.com' : 'name@company.com'} dir="ltr" />
                </label>}
                <label className="auth-field">
                  <span>كلمة المرور</span>
                  <div className="auth-password-wrap">
                    <input autoComplete={isSetup || isTraderRegistration ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} required minLength={isSetup || isTraderRegistration ? 12 : 1} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSetup || isTraderRegistration ? '١٢ حرفًا على الأقل' : 'أدخل كلمة المرور'} dir="ltr" />
                    <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {(isSetup || isTraderRegistration) && <small className="auth-field-hint">استخدم ١٢ حرفًا على الأقل، واحتفظ بها في مكان آمن.</small>}
                </label>

                {errorMessage && <div className="auth-error"><LockKeyhole size={15} /><span>{errorMessage}</span></div>}

                <button className="auth-submit" type="submit" disabled={submitting}>
                  {submitting ? 'جارٍ التحقق...' : isSetup ? 'إنشاء الحساب الآمن' : isTraderRegistration ? 'إنشاء حساب التاجر' : 'تسجيل الدخول'}
                  {!submitting && <ArrowUpLeft size={16} />}
                </button>
                {isTrader && !isSetup && (
                  <button type="button" className="auth-mode-toggle" onClick={() => {
                    setTraderFormMode(isTraderRegistration ? 'login' : 'register')
                    setErrorMessage('')
                    setPassword('')
                    setBusinessPhoto(null)
                  }}>
                    {isTraderRegistration ? 'لديك حساب؟ سجّل الدخول' : 'تاجر جديد؟ أنشئ حسابًا'}
                  </button>
                )}
              </>
            )}

            <div className="auth-security-note"><ShieldCheck size={14} /><span>جلسة آمنة ومحمية · لا تُشارك كلمة المرور مع أحد</span></div>
          </form>
          <div className="auth-footer"><span>© 2026 دجلة جملة</span><span>بُني للتجارة التي تنمو بثقة</span></div>
        </section>
      </div>
    </main>
  )
}
