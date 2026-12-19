import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Check, CircleHelp, Clock3, LoaderCircle, MessageSquareText, RefreshCw, Send } from 'lucide-react'
import { apiRequest } from '../lib/api'

type SupportTicket = {
  id: string
  ticketNumber: string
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

export default function TraderSupport({ language }: { language: 'ar' | 'en' }) {
  const english = language === 'en'
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [replies, setReplies] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ tickets: SupportTicket[] }>('/api/trader-auth/support/tickets')
      setTickets(response.tickets)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load support requests.' : 'تعذر تحميل طلبات الدعم.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  useEffect(() => {
    // Load the trader's private support history.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadTickets()
  }, [loadTickets])

  const createTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving('new')
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ ticket: SupportTicket }>('/api/trader-auth/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, message }),
      })
      setTickets((current) => [response.ticket, ...current])
      setSubject('')
      setMessage('')
      setNotice(english ? 'Your support request has been sent.' : 'تم إرسال طلب الدعم الفني.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not send your request.' : 'تعذر إرسال طلب الدعم.'))
    } finally {
      setSaving('')
    }
  }

  const replyToTicket = async (event: FormEvent<HTMLFormElement>, ticketId: string) => {
    event.preventDefault()
    const reply = replies[ticketId]?.trim()
    if (!reply) return
    setSaving(ticketId)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ ticket: SupportTicket }>(`/api/trader-auth/support/tickets/${ticketId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: reply }),
      })
      setTickets((current) => current.map((ticket) => ticket.id === ticketId ? response.ticket : ticket))
      setReplies((current) => ({ ...current, [ticketId]: '' }))
      setNotice(english ? 'Your message was added to the ticket.' : 'تمت إضافة رسالتك إلى الطلب.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not send your reply.' : 'تعذر إرسال الرد.'))
    } finally {
      setSaving('')
    }
  }

  const statusLabel = (status: SupportTicket['status']) => {
    const labels: Record<SupportTicket['status'], string> = english
      ? { open: 'Open', in_progress: 'In progress', resolved: 'Resolved' }
      : { open: 'مفتوح', in_progress: 'قيد المتابعة', resolved: 'تم الحل' }
    return labels[status]
  }

  return (
    <section className="trader-support-section">
      <div className="trader-catalog-toolbar">
        <div><h2>{english ? 'Technical support' : 'الدعم الفني'}</h2><p>{english ? 'Send a request and continue the conversation securely from your account.' : 'أرسل استفسارك وتابع الردود بأمان من حسابك.'}</p></div>
      </div>
      {(error || notice) && <div className={`trader-support-message ${error ? 'is-error' : 'is-success'}`} role={error ? 'alert' : 'status'}>{error || notice}</div>}
      <form className="trader-support-form" onSubmit={(event) => void createTicket(event)}>
        <label>{english ? 'Subject' : 'عنوان الطلب'}<input required minLength={3} maxLength={120} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder={english ? 'Briefly describe the issue' : 'اكتب عنوانًا مختصرًا للمشكلة'} /></label>
        <label>{english ? 'Message' : 'تفاصيل الطلب'}<textarea required minLength={10} maxLength={2000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={english ? 'Include details that help our team understand and resolve the issue.' : 'اشرح المشكلة والتفاصيل التي تساعد فريق الدعم على معالجتها.'} /></label>
        <button className="trader-submit-order" disabled={saving === 'new'}>{saving === 'new' ? <LoaderCircle size={14} className="loading-spin" /> : <Send size={14} />}{english ? 'Send support request' : 'إرسال طلب الدعم'}</button>
      </form>

      <div className="trader-support-history">
        <div className="trader-support-history-heading">
          <h3>{english ? 'Your requests' : 'طلباتك السابقة'}</h3>
          <button className="trader-inline-link" onClick={() => void loadTickets()} disabled={loading}><RefreshCw size={13} />{english ? 'Refresh' : 'تحديث'}</button>
        </div>
        {loading ? <div className="trader-store-empty"><LoaderCircle size={18} className="loading-spin" />{english ? 'Loading your requests...' : 'جارٍ تحميل طلباتك...'}</div>
          : tickets.length ? tickets.map((ticket) => (
            <article className="trader-support-ticket" key={ticket.id}>
              <header><div><strong>{ticket.subject}</strong><small>{ticket.ticketNumber}</small></div><span className={`trader-support-status ${ticket.status}`}><Clock3 size={12} />{statusLabel(ticket.status)}</span></header>
              <div className="trader-support-messages">
                {ticket.messages.map((entry) => (
                  <div className={`trader-support-message ${entry.authorType}`} key={entry.id}>
                    <span><b>{entry.authorType === 'trader' ? (english ? 'You' : 'أنت') : (english ? 'Dijla support' : 'دعم دجلة')}</b><small>{new Intl.DateTimeFormat(english ? 'en-IQ' : 'ar-IQ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.createdAt))}</small></span>
                    <p>{entry.message}</p>
                  </div>
                ))}
              </div>
              {ticket.status === 'resolved'
                ? <div className="trader-support-resolved"><Check size={13} />{english ? 'This request is resolved. Create a new request if the issue continues.' : 'تم حل هذا الطلب؛ أنشئ طلبًا جديدًا إذا استمرت المشكلة.'}</div>
                : <form className="trader-support-reply" onSubmit={(event) => void replyToTicket(event, ticket.id)}>
                  <label><MessageSquareText size={13} /><input required maxLength={2000} value={replies[ticket.id] ?? ''} onChange={(event) => setReplies((current) => ({ ...current, [ticket.id]: event.target.value }))} placeholder={english ? 'Add a message...' : 'أضف رسالة...'} /></label>
                  <button className="trader-inline-link" disabled={saving === ticket.id}>{saving === ticket.id ? <LoaderCircle size={13} className="loading-spin" /> : <Send size={13} />}{english ? 'Reply' : 'رد'}</button>
                </form>}
            </article>
          )) : <div className="trader-store-empty"><CircleHelp size={20} />{english ? 'You have not contacted support yet.' : 'لم ترسل طلب دعم بعد.'}</div>}
      </div>
    </section>
  )
}
