import { useCallback, useEffect, useMemo, useState } from 'react'
import { Check, Clock3, Factory, LoaderCircle, PackageSearch, RefreshCw, Sparkles, X } from 'lucide-react'
import { apiRequest } from '../../lib/api'
import FactoryManagement from './FactoryManagement'

type Language = 'ar' | 'en'
type RequestStatus =
  | 'submitted'
  | 'reviewing'
  | 'quoted'
  | 'accepted'
  | 'in_production'
  | 'ready'
  | 'completed'
  | 'declined'
  | 'cancelled'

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
  status: RequestStatus
  quoteTotal: number | null
  quoteLeadTimeDays: number | null
  quoteNotes: string
  staffNotes: string
  createdAt: string
  updatedAt: string
}

type QuoteDraft = {
  quoteTotal: string
  quoteLeadTimeDays: string
  quoteNotes: string
  staffNotes: string
}

type ManufacturingManagementProps = {
  language: Language
  canManage: boolean
}

function formatMoney(value: number, language: Language) {
  return `${value.toLocaleString(language === 'en' ? 'en-IQ' : 'ar-IQ')} ${language === 'en' ? 'IQD' : 'د.ع'}`
}

export default function ManufacturingManagement({ language, canManage }: ManufacturingManagementProps) {
  const english = language === 'en'
  const [requests, setRequests] = useState<ManufacturingRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [search, setSearch] = useState('')
  const [quoteEditorId, setQuoteEditorId] = useState('')
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, QuoteDraft>>({})
  const [error, setError] = useState('')
  const [workspace, setWorkspace] = useState<'requests' | 'factories'>('requests')

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ requests: ManufacturingRequest[] }>('/api/manufacturing/requests')
      setRequests(response.requests)
    } catch (loadError) {
      setError(loadError instanceof Error
        ? loadError.message
        : (english ? 'Could not load manufacturing requests.' : 'تعذر تحميل طلبات التصنيع.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  useEffect(() => {
    // Load only requests permitted for the signed-in staff account.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadRequests()
  }, [loadRequests])

  const filteredRequests = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return requests
    return requests.filter((request) =>
      `${request.requestNumber} ${request.companyName} ${request.traderName} ${request.productName} ${request.productType} ${request.brandName}`
        .toLocaleLowerCase()
        .includes(term),
    )
  }, [requests, search])

  const statusLabel = (status: RequestStatus) => {
    const labels: Record<RequestStatus, string> = english
      ? {
          submitted: 'New request',
          reviewing: 'Under review',
          quoted: 'Quote sent',
          accepted: 'Quote accepted',
          in_production: 'In production',
          ready: 'Ready for handover',
          completed: 'Completed',
          declined: 'Declined',
          cancelled: 'Cancelled',
        }
      : {
          submitted: 'طلب جديد',
          reviewing: 'قيد المراجعة',
          quoted: 'أُرسل عرض السعر',
          accepted: 'تم قبول العرض',
          in_production: 'قيد التصنيع',
          ready: 'جاهز للتسليم',
          completed: 'مكتمل',
          declined: 'مرفوض',
          cancelled: 'ملغي',
        }
    return labels[status]
  }

  const updateRequest = async (
    request: ManufacturingRequest,
    status: RequestStatus,
  ) => {
    const draft = quoteDrafts[request.id]
    const body: Record<string, string | number> = { status }
    if (status === 'quoted') {
      const quoteTotal = Number(draft?.quoteTotal)
      const quoteLeadTimeDays = Number(draft?.quoteLeadTimeDays)
      if (!Number.isSafeInteger(quoteTotal) || quoteTotal <= 0
        || !Number.isInteger(quoteLeadTimeDays) || quoteLeadTimeDays < 1 || quoteLeadTimeDays > 365) {
        setError(english
          ? 'Enter a valid total quote and a lead time from 1 to 365 days.'
          : 'أدخل سعرًا إجماليًا صحيحًا ومدة تنفيذ بين يوم و٣٦٥ يومًا.')
        return
      }
      body.quoteTotal = quoteTotal
      body.quoteLeadTimeDays = quoteLeadTimeDays
      body.quoteNotes = draft?.quoteNotes ?? ''
      body.staffNotes = draft?.staffNotes ?? ''
    } else if (draft?.staffNotes) {
      body.staffNotes = draft.staffNotes
    }

    setSavingId(request.id)
    setError('')
    try {
      const response = await apiRequest<{ request: ManufacturingRequest }>(
        `/api/manufacturing/requests/${request.id}`,
        { method: 'PATCH', body: JSON.stringify(body) },
      )
      setRequests((current) => current.map((item) =>
        item.id === response.request.id ? response.request : item,
      ))
      setQuoteEditorId('')
    } catch (saveError) {
      setError(saveError instanceof Error
        ? saveError.message
        : (english ? 'Could not update this manufacturing request.' : 'تعذر تحديث طلب التصنيع.'))
    } finally {
      setSavingId('')
    }
  }

  const openQuoteEditor = (request: ManufacturingRequest) => {
    setQuoteDrafts((current) => ({
      ...current,
      [request.id]: current[request.id] ?? {
        quoteTotal: '',
        quoteLeadTimeDays: '',
        quoteNotes: '',
        staffNotes: '',
      },
    }))
    setQuoteEditorId(request.id)
    setError('')
  }

  if (workspace === 'factories') {
    return (
      <section>
        <div className="factory-workspace-tabs">
          <button className="button-secondary compact-button" onClick={() => setWorkspace('requests')}>{english ? 'Quote requests' : 'طلبات عروض الأسعار'}</button>
          <button className="button-primary compact-button" onClick={() => setWorkspace('factories')}>{english ? 'Ready factories' : 'المصانع الجاهزة'}</button>
        </div>
        <FactoryManagement language={language} canManage={canManage} />
      </section>
    )
  }

  return (
    <section className="manufacturing-workspace">
      <div className="factory-workspace-tabs">
        <button className="button-primary compact-button" onClick={() => setWorkspace('requests')}>{english ? 'Quote requests' : 'طلبات عروض الأسعار'}</button>
        <button className="button-secondary compact-button" onClick={() => setWorkspace('factories')}>{english ? 'Ready factories' : 'المصانع الجاهزة'}</button>
      </div>
      <div className="manufacturing-toolbar panel glass-card">
        <div className="manufacturing-intro">
          <span className="manufacturing-icon"><Sparkles size={18} /></span>
          <div>
            <h2>{english ? 'Private-label requests' : 'طلبات التصنيع والعلامات الخاصة'}</h2>
            <p>{english
              ? 'Review specifications, prepare a quote, then track accepted work through production.'
              : 'راجع المواصفات، جهّز عرض السعر، ثم تابع الطلبات المقبولة حتى اكتمال التصنيع.'}</p>
          </div>
        </div>
        <div className="manufacturing-tools">
          <label className="manufacturing-search">
            <PackageSearch size={15} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={english ? 'Search requests...' : 'ابحث في طلبات التصنيع...'} />
          </label>
          <button className="button-secondary compact-button" onClick={() => void loadRequests()} disabled={loading}>
            {loading ? <LoaderCircle size={14} className="loading-spin" /> : <RefreshCw size={14} />}
            {english ? 'Refresh' : 'تحديث'}
          </button>
        </div>
      </div>

      {error && <div className="manufacturing-error" role="alert">{error}</div>}
      {loading ? (
        <div className="manufacturing-empty panel glass-card"><LoaderCircle size={20} className="loading-spin" />{english ? 'Loading requests...' : 'جارٍ تحميل الطلبات...'}</div>
      ) : filteredRequests.length ? (
        <div className="manufacturing-request-list">
          {filteredRequests.map((request) => {
            const draft = quoteDrafts[request.id] ?? {
              quoteTotal: '',
              quoteLeadTimeDays: '',
              quoteNotes: '',
              staffNotes: '',
            }
            return (
              <article className="manufacturing-request-card panel glass-card" key={request.id}>
                <header className="manufacturing-request-header">
                  <div>
                    <span className="manufacturing-request-number">{request.requestNumber}</span>
                    <h3>{request.productName}</h3>
                    <p>{request.factoryName ? `${request.factoryName} · ` : ''}{request.companyName} · {request.traderName}</p>
                  </div>
                  <span className={`manufacturing-status status-${request.status}`}>{statusLabel(request.status)}</span>
                </header>

                <div className="manufacturing-spec-grid">
                  <div><span>{english ? 'Product type' : 'نوع المنتج'}</span><strong>{request.productType}</strong></div>
                  <div><span>{english ? 'Quantity' : 'الكمية'}</span><strong>{request.quantity.toLocaleString(english ? 'en-US' : 'ar-IQ')} {english ? 'pcs' : 'قطعة'}</strong></div>
                  <div><span>{english ? 'Brand' : 'العلامة التجارية'}</span><strong>{request.brandName}{request.brandMode === 'private_brand' ? (english ? ' · Private brand' : ' · علامة خاصة') : ''}</strong></div>
                </div>
                <div className="manufacturing-specifications">
                  <strong>{english ? 'Specifications' : 'المواصفات المطلوبة'}</strong>
                  <p>{request.specifications}</p>
                  {request.traderNotes && <small>{english ? 'Trader notes: ' : 'ملاحظات التاجر: '}{request.traderNotes}</small>}
                </div>
                {request.quoteTotal !== null && (
                  <div className="manufacturing-quote-summary">
                    <div><span>{english ? 'Quoted total' : 'السعر الإجمالي المعروض'}</span><strong>{formatMoney(request.quoteTotal, language)}</strong></div>
                    <div><span>{english ? 'Estimated lead time' : 'مدة التنفيذ التقديرية'}</span><strong>{request.quoteLeadTimeDays} {english ? 'days' : 'يومًا'}</strong></div>
                    {request.quoteNotes && <p>{request.quoteNotes}</p>}
                  </div>
                )}
                {request.staffNotes && <div className="manufacturing-internal-note"><strong>{english ? 'Internal note' : 'ملاحظة داخلية'}</strong><p>{request.staffNotes}</p></div>}

                {canManage && request.status === 'submitted' && (
                  <div className="manufacturing-actions">
                    <button className="button-primary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'reviewing')}>
                      {savingId === request.id ? <LoaderCircle size={14} className="loading-spin" /> : <Clock3 size={14} />}
                      {english ? 'Start review' : 'بدء المراجعة'}
                    </button>
                    <button className="button-secondary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'declined')}>
                      <X size={14} />{english ? 'Decline' : 'رفض الطلب'}
                    </button>
                  </div>
                )}
                {canManage && request.status === 'reviewing' && (
                  quoteEditorId === request.id ? (
                    <div className="manufacturing-quote-editor">
                      <div className="manufacturing-form-grid">
                        <label>{english ? 'Total quote (IQD)' : 'السعر الإجمالي (د.ع)'}<input type="number" min="1" max="1000000000000" step="1" value={draft.quoteTotal} onChange={(event) => setQuoteDrafts((current) => ({ ...current, [request.id]: { ...draft, quoteTotal: event.target.value } }))} /></label>
                        <label>{english ? 'Lead time (days)' : 'مدة التنفيذ (يومًا)'}<input type="number" min="1" max="365" step="1" value={draft.quoteLeadTimeDays} onChange={(event) => setQuoteDrafts((current) => ({ ...current, [request.id]: { ...draft, quoteLeadTimeDays: event.target.value } }))} /></label>
                      </div>
                      <label>{english ? 'Quote details for trader' : 'تفاصيل العرض للتاجر'}<textarea maxLength={1000} rows={2} value={draft.quoteNotes} onChange={(event) => setQuoteDrafts((current) => ({ ...current, [request.id]: { ...draft, quoteNotes: event.target.value } }))} /></label>
                      <label>{english ? 'Internal note' : 'ملاحظة داخلية'}<textarea maxLength={1000} rows={2} value={draft.staffNotes} onChange={(event) => setQuoteDrafts((current) => ({ ...current, [request.id]: { ...draft, staffNotes: event.target.value } }))} /></label>
                      <div className="manufacturing-actions">
                        <button className="button-primary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'quoted')}>
                          {savingId === request.id ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}
                          {english ? 'Send quote' : 'إرسال عرض السعر'}
                        </button>
                        <button className="button-secondary compact-button" onClick={() => setQuoteEditorId('')}>{english ? 'Cancel' : 'إلغاء'}</button>
                      </div>
                    </div>
                  ) : (
                    <div className="manufacturing-actions">
                      <button className="button-primary compact-button" onClick={() => openQuoteEditor(request)}><Factory size={14} />{english ? 'Prepare quote' : 'إعداد عرض السعر'}</button>
                      <button className="button-secondary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'declined')}><X size={14} />{english ? 'Decline' : 'رفض الطلب'}</button>
                    </div>
                  )
                )}
                {canManage && request.status === 'accepted' && <button className="button-primary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'in_production')}><Factory size={14} />{english ? 'Start production' : 'بدء التصنيع'}</button>}
                {canManage && request.status === 'in_production' && <button className="button-primary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'ready')}><Check size={14} />{english ? 'Mark ready for handover' : 'تحديد الطلب جاهزًا للتسليم'}</button>}
                {canManage && request.status === 'ready' && <button className="button-primary compact-button" disabled={savingId === request.id} onClick={() => void updateRequest(request, 'completed')}><Check size={14} />{english ? 'Confirm completion' : 'تأكيد اكتمال الطلب'}</button>}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="manufacturing-empty panel glass-card">
          <PackageSearch size={20} />
          {english ? 'No manufacturing requests found.' : 'لا توجد طلبات تصنيع مطابقة.'}
        </div>
      )}
    </section>
  )
}
