import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, Building2, Check, Clock3, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type Trader = {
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
  orderCount: number
  firstOrderNumber: string | null
  firstOrderAt: string | null
  createdAt: string
}

export default function TraderManagement({
  language,
  canReview,
  onMessage,
}: {
  language: 'ar' | 'en'
  canReview: boolean
  onMessage: (message: string) => void
}) {
  const english = language === 'en'
  const [traders, setTraders] = useState<Trader[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')

  const loadTraders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ traders: Trader[] }>('/api/traders')
      setTraders(response.traders)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load traders.' : 'تعذر تحميل التجار.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  useEffect(() => {
    // Load the latest review queue whenever this section is opened.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadTraders()
  }, [loadTraders])

  const approve = async (trader: Trader) => {
    setSavingId(trader.id)
    setError('')
    try {
      const response = await apiRequest<{ trader: Pick<Trader, 'id' | 'reviewStatus' | 'reviewedAt'> }>(
        `/api/traders/${trader.id}/review`,
        { method: 'PATCH', body: JSON.stringify({ decision: 'approve' }) },
      )
      setTraders((current) => current.map((item) => item.id === trader.id
        ? { ...item, reviewStatus: response.trader.reviewStatus, reviewedAt: response.trader.reviewedAt }
        : item))
      onMessage(english ? 'Trader account approved.' : 'تم اعتماد حساب التاجر.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not approve this trader.' : 'تعذر اعتماد التاجر.'))
    } finally {
      setSavingId('')
    }
  }

  const pending = traders.filter(({ reviewStatus }) => reviewStatus === 'pending')
  const approved = traders.filter(({ reviewStatus }) => reviewStatus === 'approved')

  return (
    <section className="trader-review-workspace">
      <div className="trader-review-toolbar">
        <div>
          <strong>{english ? 'Trader account review' : 'مراجعة حسابات التجار'}</strong>
          <span>{english ? 'A trader can order before approval. Approval is available after their first order.' : 'يستطيع التاجر الطلب قبل الاعتماد؛ ويتاح اعتماد الحساب بعد وصول أول طلب.'}</span>
        </div>
        <button className="button-secondary compact-button" onClick={() => void loadTraders()} disabled={loading}>
          {loading ? <LoaderCircle size={14} className="loading-spin" /> : <RefreshCw size={14} />}
          {english ? 'Refresh' : 'تحديث'}
        </button>
      </div>

      {error && <div className="trader-review-error" role="alert">{error}</div>}
      {loading ? (
        <div className="trader-review-empty"><LoaderCircle size={18} className="loading-spin" />{english ? 'Loading trader accounts...' : 'جارٍ تحميل حسابات التجار...'}</div>
      ) : traders.length === 0 ? (
        <div className="trader-review-empty">{english ? 'No trader accounts have registered yet.' : 'لا توجد حسابات تجار مسجلة بعد.'}</div>
      ) : (
        <>
          <div className="trader-review-group-heading">
            <h2>{english ? 'Awaiting review' : 'بانتظار المراجعة'}</h2><b>{pending.length}</b>
          </div>
          {pending.length ? <div className="trader-review-list">{pending.map((trader) => (
            <article className="trader-review-card glass-card" key={trader.id}>
              <div className="trader-review-card-heading">
                {trader.hasBusinessPhoto
                  ? <img src={`/api/traders/${trader.id}/business-photo`} alt={english ? `${trader.companyName} storefront` : `واجهة ${trader.companyName}`} />
                  : <span className="trader-review-photo-placeholder"><Building2 size={20} /></span>}
                <div><h3>{trader.companyName}</h3><span>{trader.fullName} · {trader.phone}</span><a href={`mailto:${encodeURIComponent(trader.email)}`}>{trader.email}</a></div>
                <span className="trader-review-pending"><Clock3 size={13} />{english ? 'Pending' : 'قيد المراجعة'}</span>
              </div>
              <div className="trader-review-details">
                <div><span>{english ? 'Work location' : 'موقع العمل'}</span><strong>{trader.businessLocation || '—'}</strong></div>
                <div><span>{english ? 'Orders' : 'الطلبات'}</span><strong>{trader.orderCount}</strong></div>
                <div><span>{english ? 'First order' : 'أول طلب'}</span><strong>{trader.firstOrderNumber ?? (english ? 'Not submitted' : 'لم يُرسل بعد')}</strong></div>
                <div><span>{english ? 'Deferred share' : 'نسبة الأجل'}</span><strong>{trader.deferredPercent}%</strong></div>
              </div>
              {canReview && (
                <div className="trader-review-card-actions">
                  {trader.orderCount > 0
                    ? <button className="button-primary" disabled={savingId === trader.id} onClick={() => void approve(trader)}>
                      {savingId === trader.id ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}
                      {english ? 'Approve account' : 'اعتماد الحساب'}
                    </button>
                    : <span><ShieldCheck size={14} />{english ? 'Approval unlocks after the first order.' : 'يُتاح الاعتماد بعد إرسال أول طلب.'}</span>}
                </div>
              )}
            </article>
          ))}</div> : <div className="trader-review-empty compact">{english ? 'No pending trader reviews.' : 'لا توجد حسابات بانتظار المراجعة.'}</div>}

          <div className="trader-review-group-heading approved-heading">
            <h2>{english ? 'Approved traders' : 'التجار المعتمدون'}</h2><b>{approved.length}</b>
          </div>
          {approved.length ? <div className="trader-approved-list">{approved.map((trader) => (
            <article key={trader.id}>
              <span className="trader-approved-icon"><BadgeCheck size={16} /></span>
              <div><strong>{trader.companyName}</strong><small>{trader.fullName} · {trader.email}</small></div>
              <span>{trader.orderCount} {english ? 'orders' : 'طلب'}</span>
            </article>
          ))}</div> : <div className="trader-review-empty compact">{english ? 'No approved traders yet.' : 'لا يوجد تجار معتمدون بعد.'}</div>}
        </>
      )}
    </section>
  )
}
