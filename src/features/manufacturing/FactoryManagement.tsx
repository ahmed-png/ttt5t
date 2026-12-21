import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, Check, LoaderCircle, Plus, RefreshCw, Store } from 'lucide-react'
import { apiRequest } from '../../lib/api'

type Factory = {
  id: string
  name: string
  location: string
  description: string
  specialties: string
  active: boolean
  productCount: number
}

type FactoryManagementProps = {
  language: 'ar' | 'en'
  canManage: boolean
}

const emptyDraft = { name: '', location: '', description: '', specialties: '' }

export default function FactoryManagement({ language, canManage }: FactoryManagementProps) {
  const english = language === 'en'
  const [factories, setFactories] = useState<Factory[]>([])
  const [draft, setDraft] = useState(emptyDraft)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadFactories = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiRequest<{ factories: Factory[] }>('/api/factories')
      setFactories(response.factories)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : (english ? 'Could not load factories.' : 'تعذر تحميل المصانع.'))
    } finally {
      setLoading(false)
    }
  }, [english])

  useEffect(() => {
    // The factory directory is refreshed whenever its management section opens.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadFactories()
  }, [loadFactories])

  const createFactory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ factory: Factory }>('/api/factories', {
        method: 'POST',
        body: JSON.stringify({ ...draft, active: true }),
      })
      setFactories((current) => [...current, response.factory].sort((a, b) => a.name.localeCompare(b.name)))
      setDraft(emptyDraft)
      setNotice(english ? 'Factory is now available in the trader directory.' : 'أُضيف المصنع وأصبح ظاهرًا في قائمة التاجر.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not save the factory.' : 'تعذر حفظ المصنع.'))
    } finally {
      setSaving(false)
    }
  }

  const toggleFactory = async (factory: Factory) => {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await apiRequest<{ factory: Factory }>(`/api/factories/${factory.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...factory, active: !factory.active }),
      })
      setFactories((current) => current.map((item) => item.id === factory.id ? response.factory : item))
      setNotice(english ? 'Factory visibility updated.' : 'تم تحديث ظهور المصنع للتجار.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : (english ? 'Could not update the factory.' : 'تعذر تحديث المصنع.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="factory-management">
      <div className="manufacturing-toolbar panel glass-card">
        <div className="manufacturing-intro">
          <span className="manufacturing-icon"><Building2 size={18} /></span>
          <div>
            <h2>{english ? 'Ready factories' : 'المصانع الجاهزة'}</h2>
            <p>{english ? 'Manage the factories shown to traders. Assign factory products from the product catalog.' : 'أدر المصانع التي تظهر للتجار، ثم اربط منتجاتها من كتالوج المنتجات.'}</p>
          </div>
        </div>
        <button className="button-secondary compact-button" onClick={() => void loadFactories()} disabled={loading}>
          {loading ? <LoaderCircle size={14} className="loading-spin" /> : <RefreshCw size={14} />}
          {english ? 'Refresh' : 'تحديث'}
        </button>
      </div>

      {error && <div className="manufacturing-error" role="alert">{error}</div>}
      {notice && <div className="factory-notice" role="status">{notice}</div>}

      {canManage && <form className="factory-create-form panel glass-card" onSubmit={(event) => void createFactory(event)}>
        <h3><Plus size={16} />{english ? 'Add a ready factory' : 'إضافة مصنع جاهز'}</h3>
        <div className="factory-form-grid">
          <label>{english ? 'Factory name' : 'اسم المصنع'}<input required minLength={2} maxLength={120} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label>
          <label>{english ? 'Location' : 'الموقع'}<input maxLength={200} value={draft.location} onChange={(event) => setDraft((current) => ({ ...current, location: event.target.value }))} /></label>
          <label>{english ? 'Specialties' : 'التخصصات'}<input maxLength={500} value={draft.specialties} onChange={(event) => setDraft((current) => ({ ...current, specialties: event.target.value }))} placeholder={english ? 'Clothing, packaging...' : 'ملابس، تغليف...'} /></label>
        </div>
        <label>{english ? 'Factory profile' : 'نبذة عن المصنع'}<textarea maxLength={1000} rows={2} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} /></label>
        <button className="button-primary compact-button" disabled={saving}>{saving ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{english ? 'Publish factory' : 'نشر المصنع للتجار'}</button>
      </form>}

      {loading ? <div className="manufacturing-empty panel glass-card"><LoaderCircle size={18} className="loading-spin" />{english ? 'Loading factories...' : 'جارٍ تحميل المصانع...'}</div>
        : factories.length ? <div className="factory-directory-list">{factories.map((factory) => (
          <article className="factory-directory-card panel glass-card" key={factory.id}>
            <div className="factory-directory-icon"><Store size={18} /></div>
            <div className="factory-directory-info">
              <strong>{factory.name}</strong>
              <span>{[factory.location, factory.specialties].filter(Boolean).join(' · ') || (english ? 'Factory profile not added yet' : 'لم تُضف تفاصيل الموقع والتخصص بعد')}</span>
              {factory.description && <p>{factory.description}</p>}
            </div>
            <span className={`factory-visibility ${factory.active ? 'active' : ''}`}>{factory.active ? (english ? 'Visible to traders' : 'ظاهر للتجار') : (english ? 'Hidden' : 'مخفي')}</span>
            {canManage && <button className="button-secondary compact-button" disabled={saving} onClick={() => void toggleFactory(factory)}>{factory.active ? (english ? 'Hide' : 'إخفاء') : (english ? 'Publish' : 'إظهار')}</button>}
            <small>{factory.productCount} {english ? 'products' : 'منتج'}</small>
          </article>
        ))}</div> : <div className="manufacturing-empty panel glass-card"><Building2 size={18} />{english ? 'No factories have been added yet.' : 'لم تتم إضافة مصانع بعد.'}</div>}
    </section>
  )
}
