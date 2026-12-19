import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, CircleHelp, Clock3, LoaderCircle, MessageSquareText, RefreshCw, Send } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type SupportTicket = {
  id: string
  ticketNumber: string
  traderId: string
  traderName: string
  companyName: string
  email: string
  subject: string
  status: 'open' | 'in_progress' | 'resolved'
  createdAt: string
  updatedAt: string
  messages: {
    id: string
    authorType: 'trader' | 'staff'
    authorName: string
    message: string
    createdAt: string
  }[]
}

export default function SupportManagement({
  language,
  canManage,
}: {
  language: 'ar' | 'en'
  canManage: boolean
}) {
  const english = language === 'en'
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<SupportTicket['status']>('in_progress')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ tickets: SupportTicket[] }>('/api/support/tickets')
      setTickets(response.tickets)
      setSelectedId((current) => response.tickets.some(({ id }) => id === current)
        ? current
        : response.tickets[0]?.id ?? '')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load support tickets.' : 'تعذر تحميل طلبات الدعم.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  useEffect(() => {
    // Load the support queue when the section is opened.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadTickets()
  }, [loadTickets])

  const selected = tickets.find(({ id }) => id === selectedId)
  const statusLabel = (ticketStatus: SupportTicket['status']) => {
    const labels: Record<SupportTicket['status'], string> = english
      ? { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' }
      : { open: 'مفتوح', in_progress: 'قيد المتابعة', resolved: 'تم الحل' }
    return labels[ticketStatus]
  }

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !message.trim()) return
    setSaving(true)
    setError('')
    try {
      const response = await apiRequest<{ ticket: SupportTicket }>(`/api/support/tickets/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ message, status }),
      })
      setTickets((current) => current.map((ticket) => ticket.id === response.ticket.id ? response.ticket : ticket)
        .sort((left, right) => {
          const statusOrder: Record<SupportTicket['status'], number> = { open: 0, in_progress: 1, resolved: 2 }
          return statusOrder[left.status] - statusOrder[right.status]
            || right.updatedAt.localeCompare(left.updatedAt)
        }))
      setMessage('')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not update this ticket.' : 'تعذر تحديث طلب الدعم.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="support-workspace">
      <div className="support-toolbar">
        <div><strong>{english ? 'Technical support queue' : 'قائمة طلبات الدعم الفني'}</strong><span>{english ? 'Trader messages and staff replies are kept together in each ticket.' : 'تُحفظ رسائل التاجر وردود الموظفين ضمن سجل واحد لكل طلب.'}</span></div>
        <button className="button-secondary compact-button" onClick={() => void loadTickets()} disabled={loading}>
          {loading ? <LoaderCircle size={14} className="loading-spin" /> : <RefreshCw size={14} />}
          {english ? 'Refresh' : 'تحديث'}
        </button>
      </div>
      {error && <div className="support-error" role="alert">{error}</div>}
      {loading && tickets.length === 0 ? (
        <div className="support-empty"><LoaderCircle size={18} className="loading-spin" />{english ? 'Loading support tickets...' : 'جارٍ تحميل طلبات الدعم...'}</div>
      ) : tickets.length === 0 ? (
        <div className="support-empty"><CircleHelp size={20} />{english ? 'There are no support tickets yet.' : 'لا توجد طلبات دعم حتى الآن.'}</div>
      ) : (
        <div className="support-ticket-layout">
          <aside className="support-ticket-list">
            {tickets.map((ticket) => (
              <button key={ticket.id} className={`support-ticket-list-item ${ticket.id === selectedId ? 'selected' : ''}`} onClick={() => {
                setSelectedId(ticket.id)
                setStatus(ticket.status === 'resolved' ? 'in_progress' : ticket.status)
                setMessage('')
              }}>
                <span><strong>{ticket.subject}</strong><small>{ticket.ticketNumber} · {ticket.companyName}</small></span>
                <i className={`support-status-dot ${ticket.status}`} />
                <b>{statusLabel(ticket.status)}</b>
              </button>
            ))}
          </aside>
          {selected && (
            <article className="support-ticket-detail">
              <header>
                <div><span>{selected.ticketNumber}</span><h2>{selected.subject}</h2><small>{selected.companyName} · {selected.traderName} · {selected.email}</small></div>
                <strong className={`support-status-pill ${selected.status}`}><Clock3 size={13} />{statusLabel(selected.status)}</strong>
              </header>
              <div className="support-conversation">
                {selected.messages.map((entry) => (
                  <div className={`support-message ${entry.authorType}`} key={entry.id}>
                    <span><strong>{entry.authorType === 'trader' ? (english ? 'Trader' : 'التاجر') : entry.authorName}</strong><small>{new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.createdAt))}</small></span>
                    <p>{entry.message}</p>
                  </div>
                ))}
              </div>
              {canManage ? (
                <form className="support-reply-form" onSubmit={(event) => void sendReply(event)}>
                  <label>{english ? 'Reply to trader' : 'الرد على التاجر'}<textarea required minLength={1} maxLength={2000} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={english ? 'Write a clear, actionable response...' : 'اكتب ردًا واضحًا ومفيدًا للتاجر...'} /></label>
                  <div><label>{english ? 'Ticket status' : 'حالة الطلب'}<select value={status} onChange={(event) => {
                    if (event.currentTarget.value === 'open' || event.currentTarget.value === 'in_progress' || event.currentTarget.value === 'resolved') setStatus(event.currentTarget.value)
                  }}>
                    <option value="open">{english ? 'Open' : 'مفتوح'}</option>
                    <option value="in_progress">{english ? 'In progress' : 'قيد المتابعة'}</option>
                    <option value="resolved">{english ? 'Resolved' : 'تم الحل'}</option>
                  </select></label>
                  <button className="button-primary" disabled={saving || !message.trim()}>{saving ? <LoaderCircle size={14} className="loading-spin" /> : <Send size={14} />}{english ? 'Send reply' : 'إرسال الرد'}</button></div>
                </form>
              ) : null}
            </article>
          )}
        </div>
      )}
      {!canManage && <div className="support-readonly-note"><MessageSquareText size={14} />{english ? 'Read-only support access.' : 'وصول للعرض فقط.'}</div>}
      {canManage && <span className="support-resolved-hint"><Check size={12} />{english ? 'Resolved tickets remain available for the trader to review.' : 'تبقى الطلبات المحلولة ظاهرة للتاجر للرجوع إليها.'}</span>}
    </section>
  )
}
