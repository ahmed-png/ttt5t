import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowUpLeft, KeyRound, Sparkles } from 'lucide-react'
import type { AuthUser } from '../auth/AuthGate'
import { createDemoUser, setDemoUser } from './session'
import '../auth/AuthGate.css'

type Props = {
  children: (session: {
    user: AuthUser
    logout: () => Promise<void>
    updateUser: (user: AuthUser) => void
  }) => ReactNode
}

export default function DemoAuthGate({ children }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [registering, setRegistering] = useState(false)
  const [fullName, setFullName] = useState('المدير التجريبي')
  const [username, setUsername] = useState('demo')
  const [email, setEmail] = useState('demo@example.test')

  const updateUser = (next: AuthUser) => {
    setDemoUser(next)
    setUser(next)
  }

  const enter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    updateUser(registering ? createDemoUser(fullName.trim(), username.trim(), email.trim()) : createDemoUser())
  }

  if (user) {
    return children({
      user,
      updateUser,
      logout: async () => { setUser(null) },
    })
  }

  return (
    <main className="auth-shell" dir="rtl" lang="ar">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-brand"><div className="auth-brand-mark"><span>د</span></div><div><strong>دجلة <em>جملة</em></strong><small>DIJLA WHOLESALE</small></div></div>
          <div className="auth-story-copy"><span className="auth-kicker"><Sparkles size={14} /> منصة تجارة الجملة العراقية</span><h1>كل تجارتك<br /><em>تبدأ من هنا.</em></h1><p>استكشف لوحة المدير العام وخصائص الإدارة ببيانات وعمليات تجريبية.</p></div>
        </section>
        <section className="auth-form-side">
          <form className="auth-form glass-card" onSubmit={enter}>
            <div className="auth-form-icon"><KeyRound size={19} /></div>
            <span className="auth-step">معاينة تجريبية · المدير العام</span>
            <h2>{registering ? 'إنشاء حساب تجريبي' : 'تسجيل دخول تجريبي'}</h2>
            <p className="auth-form-intro">لا توجد مصادقة حقيقية أو حساب دائم. لا تُدخل بيانات شخصية أو كلمات مرور حقيقية؛ تُعاد البيانات عند تحديث الصفحة.</p>
            {registering && <>
              <label className="auth-field">الاسم التجريبي<input required minLength={2} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
              <label className="auth-field">اسم المستخدم التجريبي<input required minLength={3} maxLength={32} pattern="[-A-Za-z0-9._]+" value={username} onChange={(event) => setUsername(event.target.value)} dir="ltr" /></label>
              <label className="auth-field">البريد التجريبي<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></label>
            </>}
            <button className="auth-submit" type="submit">{registering ? 'إنشاء والدخول كمدير عام' : 'الدخول كمدير عام'} <ArrowUpLeft size={16} /></button>
            <button type="button" className="auth-mode-toggle" onClick={() => setRegistering((current) => !current)}>{registering ? 'العودة لتسجيل الدخول' : 'إنشاء حساب تجريبي'}</button>
          </form>
        </section>
      </div>
    </main>
  )
}
