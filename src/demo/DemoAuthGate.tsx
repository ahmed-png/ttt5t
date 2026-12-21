import { useState } from 'react'
import { ArrowUpLeft, KeyRound, PackageSearch, Sparkles } from 'lucide-react'
import type { TraderProfile } from '../auth/AuthGate'
import TraderLanding from '../auth/TraderLanding'
import '../auth/AuthGate.css'

const demoTrader: TraderProfile = {
  id: 'demo-trader-1',
  fullName: 'أحمد علي',
  email: 'ahmed@example.test',
  phone: '07701234567',
  companyName: 'شركة الرافدين',
  businessLocation: 'بغداد، المنصور',
  hasBusinessPhoto: true,
  deferredPercent: 30,
  reviewStatus: 'pending',
  createdAt: new Date(Date.now() - 8 * 86_400_000).toISOString(),
}

export default function DemoAuthGate() {
  const [trader, setTrader] = useState<TraderProfile | null>(null)

  if (trader) {
    return (
      <TraderLanding
        trader={trader}
        onProfileUpdated={setTrader}
        onLogout={async () => setTrader(null)}
      />
    )
  }

  return (
    <main className="auth-shell" dir="rtl" lang="ar">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />
      <div className="auth-layout">
        <section className="auth-story">
          <div className="auth-brand"><div className="auth-brand-mark"><span>د</span></div><div><strong>دجلة <em>جملة</em></strong><small>DIJLA WHOLESALE</small></div></div>
          <div className="auth-story-copy"><span className="auth-kicker"><Sparkles size={14} /> منصة تجارة الجملة العراقية</span><h1>تجارتك<br /><em>تبدأ من هنا.</em></h1><p>استكشف كتالوج الجملة، كوّن طلباتك، وتابع التصنيع والدعم من مساحة التاجر الكاملة.</p></div>
        </section>
        <section className="auth-form-side">
          <div className="auth-form glass-card">
            <div className="auth-form-icon"><KeyRound size={19} /></div>
            <span className="auth-step">معاينة تجريبية · حساب تاجر</span>
            <h2>الدخول كتاجر</h2>
            <p className="auth-form-intro">بيانات وعمليات تجريبية داخل المتصفح فقط؛ لا توجد مصادقة أو معاملات حقيقية، وتُعاد البيانات عند تحديث الصفحة.</p>
            <div className="auth-field"><span>المنشأة</span><strong>{demoTrader.companyName}</strong></div>
            <button className="auth-submit" type="button" onClick={() => setTrader(demoTrader)}>الدخول إلى مساحة التاجر <ArrowUpLeft size={16} /></button>
            <span className="auth-mode-toggle"><PackageSearch size={14} /> كتالوج وسلة وطلبات وتصنيع ودعم</span>
          </div>
        </section>
      </div>
    </main>
  )
}
