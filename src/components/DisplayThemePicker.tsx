import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Moon, Palette, Sun } from 'lucide-react'
import './DisplayThemePicker.css'

export type AccentTheme = 'emerald' | 'ocean' | 'violet' | 'amber' | 'rose'
type DisplayTheme = 'dark' | 'light'

type DisplayThemePickerProps = {
  language: 'ar' | 'en'
  theme: DisplayTheme
  accent: AccentTheme
  onThemeChange: (theme: DisplayTheme) => void
  onAccentChange: (accent: AccentTheme) => void
}

const accents: { id: AccentTheme; color: string; nameAr: string; nameEn: string; detailAr: string; detailEn: string }[] = [
  { id: 'emerald', color: '#16b982', nameAr: 'زمرد فاخر', nameEn: 'Emerald', detailAr: 'أخضر عميق ومتوازن', detailEn: 'A poised, deep green' },
  { id: 'ocean', color: '#4ca9e8', nameAr: 'ياقوت أزرق', nameEn: 'Sapphire', detailAr: 'أزرق هادئ وواضح', detailEn: 'Calm, confident blue' },
  { id: 'violet', color: '#a581e8', nameAr: 'أماثيست ملكي', nameEn: 'Amethyst', detailAr: 'بنفسجي راقٍ', detailEn: 'A refined royal violet' },
  { id: 'amber', color: '#d2a44f', nameAr: 'شامبانيا ذهبي', nameEn: 'Champagne', detailAr: 'ذهبي دافئ وأنيق', detailEn: 'Warm, understated gold' },
  { id: 'rose', color: '#dc718c', nameAr: 'ياقوت وردي', nameEn: 'Ruby', detailAr: 'وردي غني وناعم', detailEn: 'A rich, soft rose' },
]

export default function DisplayThemePicker({
  language,
  theme,
  accent,
  onThemeChange,
  onAccentChange,
}: DisplayThemePickerProps) {
  const english = language === 'en'
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const selectedAccent = accents.find((item) => item.id === accent) ?? accents[0]!

  useEffect(() => {
    if (!open) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div className="display-theme-picker" ref={rootRef}>
      <button
        type="button"
        className={`display-theme-trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={english ? 'Open appearance settings' : 'فتح إعدادات المظهر'}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="display-theme-trigger-swatch" style={{ backgroundColor: selectedAccent.color }}><Palette size={14} /></span>
        <span className="display-theme-trigger-copy">
          <small>{english ? 'APPEARANCE' : 'المظهر'}</small>
          <strong>{english ? selectedAccent.nameEn : selectedAccent.nameAr}</strong>
        </span>
        <ChevronDown size={13} className="display-theme-chevron" />
      </button>

      {open && <section className="display-theme-panel" role="dialog" aria-label={english ? 'Appearance settings' : 'إعدادات المظهر'}>
        <header className="display-theme-panel-heading">
          <span className="display-theme-panel-icon"><Palette size={16} /></span>
          <div>
            <strong>{english ? 'Your workspace style' : 'أناقة مساحة العمل'}</strong>
            <small>{english ? 'A refined look, focused on your work' : 'مظهر راقٍ يُبقي التركيز على عملك'}</small>
          </div>
        </header>

        <div className="display-theme-mode" role="group" aria-label={english ? 'Display mode' : 'نمط العرض'}>
          <button type="button" className={theme === 'light' ? 'selected' : ''} aria-pressed={theme === 'light'} onClick={() => onThemeChange('light')}>
            <Sun size={15} /><span>{english ? 'Day' : 'نهاري'}</span>
          </button>
          <button type="button" className={theme === 'dark' ? 'selected' : ''} aria-pressed={theme === 'dark'} onClick={() => onThemeChange('dark')}>
            <Moon size={15} /><span>{english ? 'Night' : 'ليلي'}</span>
          </button>
        </div>

        <div className="display-theme-section-label">{english ? 'COLOR PALETTE' : 'لوحة الألوان'}</div>
        <div className="display-theme-accent-list" role="group" aria-label={english ? 'Accent palette' : 'لوحة الألوان'}>
          {accents.map((option) => (
            <button
              type="button"
              key={option.id}
              className={`display-theme-accent ${accent === option.id ? 'selected' : ''}`}
              aria-pressed={accent === option.id}
              onClick={() => onAccentChange(option.id)}
            >
              <span className="display-theme-accent-swatch" style={{ backgroundColor: option.color }} />
              <span className="display-theme-accent-copy">
                <strong>{english ? option.nameEn : option.nameAr}</strong>
                <small>{english ? option.detailEn : option.detailAr}</small>
              </span>
              {accent === option.id && <Check size={15} className="display-theme-accent-check" />}
            </button>
          ))}
        </div>

        <footer className="display-theme-footer">
          {english ? 'Saved on this device · Shared by admin and trader accounts' : 'يُحفظ على هذا الجهاز ويُطبّق لحسابات المسؤول والتاجر'}
        </footer>
      </section>}
    </div>
  )
}
