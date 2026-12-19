import { useState } from 'react'
import { Boxes, LayoutDashboard, Package, Store, Users } from 'lucide-react'
import './Demo.css'

const products = [
  { name: 'تيشيرت قطني كلاسيكي', category: 'ملابس', price: 8500, stock: 240 },
  { name: 'حقيبة ظهر يومية', category: 'حقائب', price: 15000, stock: 85 },
  { name: 'حذاء رياضي', category: 'أحذية', price: 22000, stock: 120 },
]

const traders = [
  { name: 'أحمد محمد', company: 'متجر النخيل', location: 'بغداد', status: 'معتمد' },
  { name: 'سارة علي', company: 'أسواق الرافدين', location: 'البصرة', status: 'معتمد' },
  { name: 'عمر حسن', company: 'شركة دجلة للتجارة', location: 'أربيل', status: 'قيد المراجعة' },
]

type Section = 'overview' | 'products' | 'traders'

export default function Demo() {
  const [section, setSection] = useState<Section>('overview')
  const [search, setSearch] = useState('')
  const query = search.trim().toLocaleLowerCase('ar')
  const visibleProducts = products.filter((product) => `${product.name} ${product.category}`.toLocaleLowerCase('ar').includes(query))
  const visibleTraders = traders.filter((trader) => `${trader.name} ${trader.company} ${trader.location}`.toLocaleLowerCase('ar').includes(query))

  const navigate = (next: Section) => {
    setSection(next)
    setSearch('')
  }

  return (
    <main className="demo" lang="ar" dir="rtl">
      <header className="demo-header">
        <div className="demo-brand"><span>د</span><div><strong>دجلة جملة</strong><small>DIJLA WHOLESALE</small></div></div>
        <span className="demo-badge">نسخة تجريبية</span>
      </header>
      <div className="demo-layout">
        <nav className="demo-nav" aria-label="أقسام المعاينة">
          <button type="button" className={section === 'overview' ? 'active' : ''} aria-current={section === 'overview' ? 'page' : undefined} onClick={() => navigate('overview')}><LayoutDashboard size={18} /> الرئيسية</button>
          <button type="button" className={section === 'products' ? 'active' : ''} aria-current={section === 'products' ? 'page' : undefined} onClick={() => navigate('products')}><Package size={18} /> المنتجات والمخزون</button>
          <button type="button" className={section === 'traders' ? 'active' : ''} aria-current={section === 'traders' ? 'page' : undefined} onClick={() => navigate('traders')}><Users size={18} /> التجار</button>
        </nav>
        <div className="demo-content">
          <div className="demo-notice">وضع المعاينة للعرض فقط. جميع المنتجات والتجار بيانات وهمية، ولا تُحفظ أي بيانات أو تُرسل إلى الخادم.</div>
          <div className="demo-heading">
            <div>
              <span>مساحة العمل التجريبية</span>
              <h1>{section === 'overview' ? 'مرحبًا بك في دجلة جملة' : section === 'products' ? 'المنتجات والمخزون' : 'التجار'}</h1>
              <p>{section === 'overview' ? 'استكشف لمحة عن منصة تجارة الجملة.' : 'استعرض بيانات تجريبية لا تمثل معاملات حقيقية.'}</p>
            </div>
          </div>
          {section === 'overview' ? (
            <div className="demo-cards">
              <button type="button" className="demo-card" onClick={() => navigate('products')}><Package size={22} /><span>المنتجات التجريبية</span><strong>{products.length}</strong><small>عرض المنتجات ←</small></button>
              <button type="button" className="demo-card" onClick={() => navigate('traders')}><Store size={22} /><span>التجار التجريبيون</span><strong>{traders.length}</strong><small>عرض التجار ←</small></button>
              <div className="demo-card"><Boxes size={22} /><span>إجمالي المخزون التجريبي</span><strong>{products.reduce((total, product) => total + product.stock, 0)}</strong><small>قطعة</small></div>
            </div>
          ) : (
            <section className="demo-panel">
              <label className="demo-search">بحث <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={section === 'products' ? 'ابحث عن منتج أو تصنيف' : 'ابحث عن تاجر أو منشأة أو مدينة'} /></label>
              <div className="demo-table-wrap">
                {section === 'products' ? (
                  <table>
                    <thead><tr><th>المنتج</th><th>التصنيف</th><th>سعر الجملة</th><th>المخزون</th></tr></thead>
                    <tbody>{visibleProducts.map((product) => <tr key={product.name}><td>{product.name}</td><td>{product.category}</td><td>{product.price.toLocaleString('ar-IQ')} د.ع</td><td>{product.stock}</td></tr>)}</tbody>
                  </table>
                ) : (
                  <table>
                    <thead><tr><th>التاجر</th><th>المنشأة</th><th>المدينة</th><th>الحالة</th></tr></thead>
                    <tbody>{visibleTraders.map((trader) => <tr key={trader.company}><td>{trader.name}</td><td>{trader.company}</td><td>{trader.location}</td><td>{trader.status}</td></tr>)}</tbody>
                  </table>
                )}
              </div>
              {(section === 'products' ? visibleProducts.length : visibleTraders.length) === 0 && <p className="demo-empty">لا توجد نتائج مطابقة.</p>}
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
