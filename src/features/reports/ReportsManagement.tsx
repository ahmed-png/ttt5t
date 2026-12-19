import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, BarChart3, CircleDollarSign, LoaderCircle, Package, RefreshCw, Users } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type BusinessReport = {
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

export default function ReportsManagement({ language }: { language: 'ar' | 'en' }) {
  const english = language === 'en'
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30)
  const [report, setReport] = useState<BusinessReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReport = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ report: BusinessReport }>(
        `/api/reports/summary?rangeDays=${rangeDays}`,
      )
      setReport(response.report)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load reports.' : 'تعذر تحميل التقارير.'))
    } finally {
      setLoading(false)
    }
  }, [english, rangeDays])

  useEffect(() => {
    // Refresh reports when the selected period changes.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadReport()
  }, [loadReport])

  const money = (value: number) => `${value.toLocaleString(english ? 'en-IQ' : 'ar-IQ')} ${english ? 'IQD' : 'د.ع'}`
  const maxSales = Math.max(1, ...(report?.dailySales.map(({ sales }) => sales) ?? []))

  return (
    <section className="reports-workspace">
      <div className="reports-toolbar">
        <div><strong>{english ? 'Business performance' : 'أداء النشاط التجاري'}</strong><span>{english ? 'Figures are calculated from stored orders, payments, traders, and live inventory.' : 'تُحتسب المؤشرات من الطلبات والدفعات والتجار والمخزون الفعلي.'}</span></div>
        <div>
          <label>{english ? 'Period' : 'الفترة'}
            <select value={rangeDays} onChange={(event) => {
              const next = Number(event.currentTarget.value)
              if (next === 7 || next === 30 || next === 90) setRangeDays(next)
            }}>
              <option value={7}>{english ? 'Last 7 days' : 'آخر ٧ أيام'}</option>
              <option value={30}>{english ? 'Last 30 days' : 'آخر ٣٠ يومًا'}</option>
              <option value={90}>{english ? 'Last 90 days' : 'آخر ٩٠ يومًا'}</option>
            </select>
          </label>
          <button className="button-secondary compact-button" onClick={() => void loadReport()} disabled={loading}>
            {loading ? <LoaderCircle size={14} className="loading-spin" /> : <RefreshCw size={14} />}
            {english ? 'Refresh' : 'تحديث'}
          </button>
        </div>
      </div>

      {error && <div className="reports-error" role="alert">{error}</div>}
      {loading && !report ? (
        <div className="reports-empty"><LoaderCircle size={18} className="loading-spin" />{english ? 'Calculating reports...' : 'جارٍ احتساب التقارير...'}</div>
      ) : report ? (
        <>
          <div className={`reports-metrics ${loading ? 'is-refreshing' : ''}`}>
            <article className="glass-card"><span className="reports-metric-icon mint"><CircleDollarSign size={17} /></span><small>{english ? 'Order value' : 'قيمة الطلبات'}</small><strong>{money(report.totalSales)}</strong><span>{report.orderCount} {english ? 'active orders' : 'طلب غير ملغي'}</span></article>
            <article className="glass-card"><span className="reports-metric-icon blue"><BarChart3 size={17} /></span><small>{english ? 'Received payments' : 'الدفعات المقبوضة'}</small><strong>{money(report.receivedAmount)}</strong><span>{english ? 'Received against orders created in this period' : 'المبالغ المقبوضة عن طلبات أُنشئت في الفترة'}</span></article>
            <article className="glass-card"><span className="reports-metric-icon amber"><CircleDollarSign size={17} /></span><small>{english ? 'Outstanding balance' : 'الرصيد المتبقي'}</small><strong>{money(report.outstandingAmount)}</strong><span>{english ? 'Uncollected order value' : 'قيمة الطلبات غير المحصلة'}</span></article>
            <article className="glass-card"><span className="reports-metric-icon violet"><Users size={17} /></span><small>{english ? 'Active traders' : 'التجار النشطون'}</small><strong>{report.activeTraderCount}</strong><span>{report.newTraderCount} {english ? 'new registrations' : 'تسجيل جديد في الفترة'}</span></article>
            <article className="glass-card"><span className="reports-metric-icon mint"><Package size={17} /></span><small>{english ? 'Available stock' : 'المخزون المتاح'}</small><strong>{report.totalStock.toLocaleString(english ? 'en-IQ' : 'ar-IQ')}</strong><span>{report.lowStockVariantCount} {english ? 'variants at or below 25 units' : 'خيارًا رصيدُه ٢٥ قطعة أو أقل'}</span></article>
            <article className="glass-card"><span className="reports-metric-icon amber"><AlertTriangle size={17} /></span><small>{english ? 'Trader reviews' : 'مراجعات التجار'}</small><strong>{report.pendingTraderReviews}</strong><span>{report.cancelledOrderCount} {english ? 'cancelled orders in period' : 'طلب ملغي خلال الفترة'}</span></article>
          </div>

          <div className="reports-detail-grid">
            <article className="panel glass-card reports-chart">
              <div className="reports-panel-heading"><h2>{english ? 'Daily order value' : 'قيمة الطلبات حسب اليوم'}</h2><span>{english ? 'Non-cancelled orders' : 'الطلبات غير الملغاة'}</span></div>
              {report.dailySales.length ? <div className="reports-bars" role="img" aria-label={english ? 'Daily order value chart' : 'مخطط قيمة الطلبات اليومية'}>
                {report.dailySales.map((item) => (
                  <div className="reports-bar-column" key={item.date} title={`${item.date}: ${money(item.sales)} · ${item.orderCount}`}>
                    <span style={{ height: `${Math.max(4, item.sales / maxSales * 100)}%` }} />
                    <small>{new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(`${item.date}T12:00:00Z`))}</small>
                  </div>
                ))}
              </div> : <div className="reports-empty compact">{english ? 'No orders in this period.' : 'لا توجد طلبات في هذه الفترة.'}</div>}
            </article>
            <article className="panel glass-card reports-ranking">
              <div className="reports-panel-heading"><h2>{english ? 'Top products' : 'أكثر المنتجات طلبًا'}</h2><span>{english ? 'By sales value' : 'حسب قيمة المبيعات'}</span></div>
              {report.topProducts.length ? report.topProducts.map((item, index) => (
                <div className="reports-ranking-row" key={`${item.productName}-${index}`}>
                  <i>{index + 1}</i><strong>{item.productName}</strong><span>{item.quantity.toLocaleString(english ? 'en-IQ' : 'ar-IQ')} {english ? 'pcs' : 'قطعة'}</span><b>{money(item.sales)}</b>
                </div>
              )) : <div className="reports-empty compact">{english ? 'No product sales in this period.' : 'لا توجد مبيعات منتجات في هذه الفترة.'}</div>}
            </article>
          </div>

          <article className="panel glass-card reports-ranking reports-traders">
            <div className="reports-panel-heading"><h2>{english ? 'Top traders' : 'أكثر التجار نشاطًا'}</h2><span>{english ? 'By non-cancelled orders' : 'حسب قيمة الطلبات غير الملغاة'}</span></div>
            {report.topTraders.length ? report.topTraders.map((trader, index) => (
              <div className="reports-ranking-row" key={`${trader.companyName}-${index}`}>
                <i>{index + 1}</i><strong>{trader.companyName}</strong><span>{trader.orderCount} {english ? 'orders' : 'طلب'}</span><b>{money(trader.sales)}</b>
              </div>
            )) : <div className="reports-empty compact">{english ? 'No trader orders in this period.' : 'لا توجد طلبات للتجار في هذه الفترة.'}</div>}
          </article>
        </>
      ) : null}
    </section>
  )
}
