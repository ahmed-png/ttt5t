import { useState, type FormEvent } from 'react'
import { KeyRound, LoaderCircle, Save, ShieldCheck, UserRound, X } from 'lucide-react'
import type { AuthUser } from '../../auth/AuthGate'
import { apiRequest } from '../../lib/api'
import './AccountSettings.css'

type Language = 'ar' | 'en'

type AccountSettingsProps = {
  user: AuthUser
  language: Language
  onClose: () => void
  onUpdated: (user: AuthUser) => void
  onMessage: (message: string) => void
}

const copy = {
  ar: {
    title: 'إعدادات الحساب',
    subtitle: 'حدّث بيانات دخول المدير العام بأمان.',
    profile: 'البيانات الشخصية',
    fullName: 'الاسم الكامل',
    username: 'اسم المستخدم',
    email: 'البريد الإلكتروني',
    saveProfile: 'حفظ البيانات',
    profileSaved: 'تم تحديث بيانات الحساب.',
    passwordTitle: 'تغيير كلمة المرور',
    currentPassword: 'كلمة المرور الحالية',
    newPassword: 'كلمة المرور الجديدة',
    confirmPassword: 'تأكيد كلمة المرور الجديدة',
    passwordHint: '١٢ حرفًا على الأقل. استخدم كلمة مرور فريدة ولا تشاركها.',
    savePassword: 'تحديث كلمة المرور',
    passwordSaved: 'تم تحديث كلمة المرور وإبطال الجلسات الأخرى.',
    mismatch: 'كلمتا المرور الجديدتان غير متطابقتين.',
    profileError: 'تعذر تحديث بيانات الحساب.',
    passwordError: 'تعذر تحديث كلمة المرور.',
    saving: 'جارٍ الحفظ...',
    cancel: 'إغلاق',
  },
  en: {
    title: 'Account settings',
    subtitle: 'Safely update your general manager account details.',
    profile: 'Profile details',
    fullName: 'Full name',
    username: 'Username',
    email: 'Email address',
    saveProfile: 'Save profile',
    profileSaved: 'Account details updated.',
    passwordTitle: 'Change password',
    currentPassword: 'Current password',
    newPassword: 'New password',
    confirmPassword: 'Confirm new password',
    passwordHint: 'At least 12 characters. Use a unique password and do not share it.',
    savePassword: 'Update password',
    passwordSaved: 'Password updated and other sessions revoked.',
    mismatch: 'The new passwords do not match.',
    profileError: 'Could not update account details.',
    passwordError: 'Could not update password.',
    saving: 'Saving...',
    cancel: 'Close',
  },
}

export default function AccountSettings({
  user,
  language,
  onClose,
  onUpdated,
  onMessage,
}: AccountSettingsProps) {
  const text = copy[language]
  const [fullName, setFullName] = useState(user.fullName)
  const [username, setUsername] = useState(user.username ?? '')
  const [email, setEmail] = useState(user.email)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSavingProfile(true)
    setProfileError('')
    try {
      const response = await apiRequest<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, username, email }),
      })
      onUpdated(response.user)
      onMessage(text.profileSaved)
    } catch (saveError) {
      setProfileError(saveError instanceof Error ? saveError.message : text.profileError)
    } finally {
      setSavingProfile(false)
    }
  }

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      setPasswordError(text.mismatch)
      return
    }
    setSavingPassword(true)
    setPasswordError('')
    try {
      await apiRequest<void>('/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onMessage(text.passwordSaved)
    } catch (saveError) {
      setPasswordError(saveError instanceof Error ? saveError.message : text.passwordError)
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="account-settings-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="account-settings-modal glass-card" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
        <header className="account-settings-heading">
          <div className="account-settings-title-icon"><UserRound size={17} /></div>
          <div><h2 id="account-settings-title">{text.title}</h2><p>{text.subtitle}</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={text.cancel}><X size={17} /></button>
        </header>

        <form className="account-settings-form" onSubmit={(event) => void saveProfile(event)}>
          <h3><UserRound size={15} />{text.profile}</h3>
          <label>{text.fullName}<input required minLength={2} maxLength={100} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
          <label>{text.username}<input required minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} dir="ltr" /></label>
          <label>{text.email}<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></label>
          {profileError && <div className="account-settings-error"><ShieldCheck size={14} />{profileError}</div>}
          <button className="button-primary compact-button account-save-button" type="submit" disabled={savingProfile}>
            {savingProfile ? <LoaderCircle size={14} className="loading-spin" /> : <Save size={14} />}
            {savingProfile ? text.saving : text.saveProfile}
          </button>
        </form>

        <form className="account-settings-form password-settings-form" onSubmit={(event) => void savePassword(event)}>
          <h3><KeyRound size={15} />{text.passwordTitle}</h3>
          <label>{text.currentPassword}<input required type="password" maxLength={72} autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} dir="ltr" /></label>
          <label>{text.newPassword}<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} dir="ltr" /><small>{text.passwordHint}</small></label>
          <label>{text.confirmPassword}<input required type="password" minLength={12} maxLength={72} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} dir="ltr" /></label>
          {passwordError && <div className="account-settings-error"><ShieldCheck size={14} />{passwordError}</div>}
          <button className="button-secondary compact-button account-save-button" type="submit" disabled={savingPassword}>
            {savingPassword ? <LoaderCircle size={14} className="loading-spin" /> : <KeyRound size={14} />}
            {savingPassword ? text.saving : text.savePassword}
          </button>
        </form>
      </section>
    </div>
  )
}
