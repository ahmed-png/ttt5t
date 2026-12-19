import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  ChevronDown,
  CirclePlus,
  Edit3,
  FilePenLine,
  KeyRound,
  LoaderCircle,
  Plus,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { apiRequest } from '../../lib/api'
import { useBodyScrollLock } from '../../lib/useBodyScrollLock'
import './StaffManagement.css'

type Language = 'ar' | 'en'

type Permission = {
  key: string
  group: string
  labelAr: string
  labelEn: string
}

type StaffRecord = {
  id: string
  fullName: string
  email: string
  jobTitle: string
  status: 'active' | 'suspended'
  roleId: string
  roleName: string
  createdAt: string
}

type RoleRecord = {
  id: string
  name: string
  description: string
  isSystem: boolean
  permissions: string[]
  staffCount: number
  createdAt: string
}

type StaffManagementProps = {
  language: Language
  canManageStaff: boolean
  canManageRoles: boolean
  onMessage: (message: string) => void
}

type StaffDraft = {
  fullName: string
  email: string
  jobTitle: string
  roleId: string
  password: string
}

type RoleDraft = {
  id?: string
  name: string
  description: string
  permissions: string[]
}

const groupNames: Record<string, { ar: string; en: string }> = {
  dashboard: { ar: 'لوحة التحكم', en: 'Dashboard' },
  orders: { ar: 'الطلبات', en: 'Orders' },
  traders: { ar: 'التجار', en: 'Traders' },
  products: { ar: 'المنتجات', en: 'Products' },
  inventory: { ar: 'المخزون', en: 'Inventory' },
  manufacturing: { ar: 'التصنيع الخاص', en: 'Private label' },
  delivery: { ar: 'التوصيل والتسليم', en: 'Delivery' },
  finance: { ar: 'المالية والفواتير', en: 'Finance' },
  staff: { ar: 'الموظفون', en: 'Staff' },
  roles: { ar: 'الأدوار والصلاحيات', en: 'Roles & permissions' },
  reports: { ar: 'التقارير', en: 'Reports' },
  catalog: { ar: 'كتالوج المنتجات', en: 'Product catalog' },
}

const roleNames: Record<string, { ar: string; en: string }> = {
  'general-manager': { ar: 'المدير العام', en: 'General manager' },
  accountant: { ar: 'محاسب', en: 'Accountant' },
  'delivery-coordinator': { ar: 'مسؤول التسليم', en: 'Delivery coordinator' },
  'technical-support': { ar: 'الدعم الفني', en: 'Technical support' },
  promoter: { ar: 'مروج', en: 'Promoter' },
  'catalog-editor': { ar: 'موظف إدخال المنتجات', en: 'Product catalog editor' },
}

const copy = {
  ar: {
    staff: 'الموظفون',
    roles: 'الأدوار والصلاحيات',
    subtitle: 'إدارة حسابات فريقك ومسمياته الوظيفية وصلاحياته من مكان واحد.',
    members: 'حسابات الموظفين',
    rolesCount: 'الأدوار الوظيفية',
    permissions: 'صلاحية معرفة',
    addStaff: 'إضافة موظف',
    createRole: 'إنشاء دور',
    staffTab: 'الفريق',
    rolesTab: 'الأدوار والصلاحيات',
    fullName: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    jobTitle: 'المسمى الوظيفي',
    role: 'الدور الوظيفي',
    rolePermissions: 'الصلاحيات الحالية لهذا الدور',
    editRolePermissions: 'تعديل صلاحيات الدور',
    roleMembersWarning: 'التعديل يطبق على جميع الموظفين المرتبطين بهذا الدور.',
    noRolePermissions: 'لا توجد صلاحيات مضافة لهذا الدور.',
    password: 'كلمة مرور أولية',
    passwordHint: '١٢ حرفًا على الأقل. شاركها مع الموظف خارج المنصة.',
    saveStaff: 'إنشاء حساب الموظف',
    newStaffTitle: 'إضافة عضو للفريق',
    editStaffTitle: 'تعديل بيانات الموظف',
    newStaffDescription: 'سيتم إنشاء حساب نشط مرتبط بالدور الذي تختاره.',
    saveStaffChanges: 'حفظ التعديلات',
    newRoleTitle: 'إنشاء دور وظيفي',
    editRoleTitle: 'تعديل الدور الوظيفي',
    roleName: 'اسم الدور',
    description: 'وصف الدور',
    choosePermissions: 'حدد الصلاحيات؛ سيطبق التغيير على جميع الموظفين المرتبطين بهذا الدور.',
    saveRole: 'حفظ الصلاحيات',
    cancel: 'إلغاء',
    active: 'نشط',
    suspended: 'موقوف',
    suspend: 'إيقاف',
    activate: 'تفعيل',
    systemRole: 'دور افتراضي',
    customRole: 'دور مخصص',
    people: 'موظفين',
    noStaff: 'لا توجد حسابات موظفين بعد.',
    noRoles: 'لا توجد أدوار وظيفية.',
    loading: 'جارٍ تحميل بيانات الفريق...',
    name: 'الموظف',
    position: 'المسمى والدور',
    status: 'الحالة',
    joined: 'تاريخ الإنشاء',
    action: 'الإجراء',
    accessNote: 'مبدأ أقل صلاحية',
    accessDescription: 'امنح كل شخص الصلاحيات اللازمة لمهمته فقط. الصلاحيات تطبق على الخادم ولا تعتمد على إخفاء الأزرار.',
    systemLock: 'صلاحيات المدير العام محمية، ويمكن تخصيص بقية الأدوار.',
    noPermission: 'حسابك لا يملك صلاحية إدارة الموظفين والأدوار.',
    search: 'البحث بالاسم أو البريد...',
    saving: 'جارٍ الحفظ...',
    statusChanged: 'تم تحديث حالة الحساب.',
    staffCreated: 'تم إنشاء حساب الموظف.',
    staffUpdated: 'تم تحديث بيانات الموظف.',
    editStaff: 'تعديل الموظف',
    roleCreated: 'تم إنشاء الدور.',
    roleUpdated: 'تم تحديث الصلاحيات.',
    retry: 'إعادة المحاولة',
    allPermissions: 'صلاحيات النظام',
  },
  en: {
    staff: 'Staff',
    roles: 'Roles & permissions',
    subtitle: 'Manage team accounts, job titles, and access from one place.',
    members: 'Staff accounts',
    rolesCount: 'Job roles',
    permissions: 'Available permissions',
    addStaff: 'Add staff',
    createRole: 'Create role',
    staffTab: 'Team',
    rolesTab: 'Roles & permissions',
    fullName: 'Full name',
    email: 'Email address',
    jobTitle: 'Job title',
    role: 'Assigned role',
    rolePermissions: 'Current permissions for this role',
    editRolePermissions: 'Edit role permissions',
    roleMembersWarning: 'Changes apply to every staff member assigned to this role.',
    noRolePermissions: 'No permissions are assigned to this role.',
    password: 'Initial password',
    passwordHint: 'At least 12 characters. Share it with the employee outside the platform.',
    saveStaff: 'Create staff account',
    newStaffTitle: 'Add a team member',
    editStaffTitle: 'Edit staff member',
    newStaffDescription: 'Creates an active account with the selected role.',
    saveStaffChanges: 'Save changes',
    newRoleTitle: 'Create a job role',
    editRoleTitle: 'Edit job role',
    roleName: 'Role name',
    description: 'Role description',
    choosePermissions: 'Choose permissions; changes apply to every staff member assigned to this role.',
    saveRole: 'Save permissions',
    cancel: 'Cancel',
    active: 'Active',
    suspended: 'Suspended',
    suspend: 'Suspend',
    activate: 'Activate',
    systemRole: 'Default role',
    customRole: 'Custom role',
    people: 'staff',
    noStaff: 'No staff accounts yet.',
    noRoles: 'No job roles available.',
    loading: 'Loading team data...',
    name: 'Employee',
    position: 'Job title & role',
    status: 'Status',
    joined: 'Created',
    action: 'Action',
    accessNote: 'Least-privilege access',
    accessDescription: 'Give each person only the access needed for their role. Permissions are enforced by the API, not just hidden in the interface.',
    systemLock: 'The general manager role is protected; other roles can be customized.',
    noPermission: 'Your account does not have permission to manage staff and roles.',
    search: 'Search name or email...',
    saving: 'Saving...',
    statusChanged: 'Account status updated.',
    staffCreated: 'Staff account created.',
    staffUpdated: 'Staff account updated.',
    editStaff: 'Edit staff member',
    roleCreated: 'Role created.',
    roleUpdated: 'Permissions updated.',
    retry: 'Retry',
    allPermissions: 'System permissions',
  },
}

const emptyStaffDraft: StaffDraft = {
  fullName: '',
  email: '',
  jobTitle: '',
  roleId: '',
  password: '',
}

export default function StaffManagement({
  language,
  canManageStaff,
  canManageRoles,
  onMessage,
}: StaffManagementProps) {
  const english = language === 'en'
  const text = copy[language]
  const [staff, setStaff] = useState<StaffRecord[]>([])
  const [roles, setRoles] = useState<RoleRecord[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [activeTab, setActiveTab] = useState<'staff' | 'roles'>('staff')
  const [search, setSearch] = useState('')
  const [staffDialog, setStaffDialog] = useState(false)
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null)
  const [roleDraft, setRoleDraft] = useState<RoleDraft | null>(null)
  const [returnToStaffDialog, setReturnToStaffDialog] = useState(false)
  const [staffDraft, setStaffDraft] = useState<StaffDraft>(emptyStaffDraft)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useBodyScrollLock(staffDialog || roleDraft !== null)

  const loadData = useCallback(async () => {
    try {
      const [staffResponse, rolesResponse, permissionResponse] = await Promise.all([
        apiRequest<{ staff: StaffRecord[] }>('/api/staff'),
        apiRequest<{ roles: RoleRecord[] }>('/api/roles'),
        apiRequest<{ permissions: Permission[] }>('/api/permissions'),
      ])
      setStaff(staffResponse.staff)
      setRoles(rolesResponse.roles)
      setPermissions(permissionResponse.permissions)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'تعذر تحميل بيانات الفريق.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // The API request completes asynchronously before staff state is updated.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadData()
  }, [loadData])

  const filteredStaff = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return staff
    return staff.filter(({ fullName, email, jobTitle, roleName }) =>
      `${fullName} ${email} ${jobTitle} ${roleName}`.toLocaleLowerCase().includes(term),
    )
  }, [search, staff])

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, Permission[]>()
    for (const permission of permissions) {
      const group = groups.get(permission.group) ?? []
      group.push(permission)
      groups.set(permission.group, group)
    }
    return [...groups.entries()]
  }, [permissions])
  const selectedStaffRole = roles.find(({ id }) => id === staffDraft.roleId)
  const selectedRolePermissionLabels = selectedStaffRole?.permissions
    .map((key) => permissions.find((permission) => permission.key === key))
    .filter((permission): permission is Permission => Boolean(permission))

  const openSelectedRolePermissions = () => {
    if (!selectedStaffRole || !canManageRoles) return
    setError('')
    setReturnToStaffDialog(true)
    setStaffDialog(false)
    setRoleDraft({
      id: selectedStaffRole.id,
      name: selectedStaffRole.name,
      description: selectedStaffRole.description,
      permissions: [...selectedStaffRole.permissions],
    })
  }

  const closeRoleEditor = () => {
    setRoleDraft(null)
    setError('')
    if (returnToStaffDialog) {
      setReturnToStaffDialog(false)
      setStaffDialog(true)
    }
  }

  const openNewStaff = () => {
    const defaultRole = roles.find((role) => role.id === 'accountant') ?? roles.find((role) => role.id !== 'general-manager')
    setEditingStaffId(null)
    setStaffDraft({ ...emptyStaffDraft, roleId: defaultRole?.id ?? '' })
    setStaffDialog(true)
  }

  const openEditStaff = (member: StaffRecord) => {
    setEditingStaffId(member.id)
    setStaffDraft({
      ...emptyStaffDraft,
      fullName: member.fullName,
      email: member.email,
      jobTitle: member.jobTitle,
      roleId: member.roleId,
    })
    setStaffDialog(true)
  }

  const saveStaff = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const isEditing = Boolean(editingStaffId)
      await apiRequest(
        isEditing ? `/api/staff/${editingStaffId}` : '/api/staff',
        {
          method: isEditing ? 'PATCH' : 'POST',
          body: JSON.stringify(isEditing
            ? { jobTitle: staffDraft.jobTitle, roleId: staffDraft.roleId }
            : staffDraft),
        },
      )
      setStaffDialog(false)
      setStaffDraft(emptyStaffDraft)
      setEditingStaffId(null)
      await loadData()
      onMessage(isEditing ? text.staffUpdated : text.staffCreated)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'تعذر إنشاء حساب الموظف.')
    } finally {
      setSaving(false)
    }
  }

  const saveRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!roleDraft) return
    setSaving(true)
    setError('')
    try {
      const isEditing = Boolean(roleDraft.id)
      await apiRequest(isEditing ? `/api/roles/${roleDraft.id}` : '/api/roles', {
        method: isEditing ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: roleDraft.name,
          description: roleDraft.description,
          permissions: roleDraft.permissions,
        }),
      })
      const shouldReturnToStaff = returnToStaffDialog
      setRoleDraft(null)
      setReturnToStaffDialog(false)
      await loadData()
      if (shouldReturnToStaff) setStaffDialog(true)
      onMessage(isEditing ? text.roleUpdated : text.roleCreated)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'تعذر حفظ الدور.')
    } finally {
      setSaving(false)
    }
  }

  const updateStaffStatus = async (member: StaffRecord) => {
    const nextStatus = member.status === 'active' ? 'suspended' : 'active'
    setError('')
    try {
      await apiRequest(`/api/staff/${member.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      })
      await loadData()
      onMessage(text.statusChanged)
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'تعذر تحديث حالة الموظف.')
    }
  }

  if (loading) {
    return <div className="staff-loading glass-card"><LoaderCircle size={19} className="loading-spin" />{text.loading}</div>
  }

  if (error && !staff.length && !roles.length) {
    return (
      <section className="staff-error-panel glass-card">
        <Shield size={22} />
        <strong>{text.noPermission}</strong>
        <span>{error}</span>
        <button className="button-secondary compact-button" onClick={() => void loadData()}>{text.retry}</button>
      </section>
    )
  }

  const eligibleRoles = roles.filter((role) => role.id !== 'general-manager')

  return (
    <section className="staff-module">
      <div className="staff-stat-row">
        <article className="staff-stat glass-card"><span className="staff-stat-icon mint"><Users size={17} /></span><div><span>{text.members}</span><strong>{staff.length}</strong></div></article>
        <article className="staff-stat glass-card"><span className="staff-stat-icon violet"><ShieldCheck size={17} /></span><div><span>{text.rolesCount}</span><strong>{roles.length}</strong></div></article>
        <article className="staff-stat glass-card"><span className="staff-stat-icon amber"><KeyRound size={17} /></span><div><span>{text.permissions}</span><strong>{permissions.length}</strong></div></article>
      </div>

      <div className="staff-access-note glass-card">
        <span><ShieldCheck size={16} /></span>
        <div><strong>{text.accessNote}</strong><p>{text.accessDescription}</p></div>
        <i>RBAC</i>
      </div>

      <section className="staff-panel glass-card">
        <div className="staff-panel-heading">
          <div className="staff-tabs" role="tablist">
            <button type="button" className={activeTab === 'staff' ? 'selected' : ''} onClick={() => setActiveTab('staff')} role="tab" aria-selected={activeTab === 'staff'}>
              <Users size={15} />{text.staffTab}<span>{staff.length}</span>
            </button>
            <button type="button" className={activeTab === 'roles' ? 'selected' : ''} onClick={() => setActiveTab('roles')} role="tab" aria-selected={activeTab === 'roles'}>
              <ShieldCheck size={15} />{text.rolesTab}<span>{roles.length}</span>
            </button>
          </div>
          <div className="staff-panel-actions">
            {activeTab === 'staff' ? (
              <>
                <label className="staff-search"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.search} /><span>⌕</span></label>
                {canManageStaff && <button className="button-primary compact-button" onClick={openNewStaff}><UserPlus size={14} />{text.addStaff}</button>}
              </>
            ) : canManageRoles ? (
              <button className="button-primary compact-button" onClick={() => setRoleDraft({ name: '', description: '', permissions: [] })}><CirclePlus size={14} />{text.createRole}</button>
            ) : null}
          </div>
        </div>

        {error && <div className="staff-inline-error">{error}</div>}

        {activeTab === 'staff' ? (
          filteredStaff.length ? (
            <div className="staff-table-scroll">
              <table className="staff-table">
                <thead><tr><th>{text.name}</th><th>{text.position}</th><th>{text.status}</th><th>{text.joined}</th>{canManageStaff && <th>{text.action}</th>}</tr></thead>
                <tbody>
                  {filteredStaff.map((member) => (
                    <tr key={member.id}>
                      <td><div className="staff-person"><span>{member.fullName.trim().slice(0, 1)}</span><div><strong>{member.fullName}</strong><small>{member.email}</small></div></div></td>
                      <td><div className="staff-role-cell"><strong>{member.jobTitle}</strong><small>{roleNames[member.roleId]?.[language] ?? member.roleName}</small></div></td>
                      <td><span className={`staff-status ${member.status}`}><i />{member.status === 'active' ? text.active : text.suspended}</span></td>
                      <td className="staff-date">{new Intl.DateTimeFormat(language === 'ar' ? 'ar-IQ' : 'en-IQ', { dateStyle: 'medium' }).format(new Date(member.createdAt))}</td>
                      {canManageStaff && <td><div className="staff-row-actions"><button className="staff-edit-action" onClick={() => openEditStaff(member)} aria-label={text.editStaff}><FilePenLine size={14} /></button><button className={`staff-status-action ${member.status === 'active' ? 'is-suspend' : 'is-activate'}`} onClick={() => void updateStaffStatus(member)}>{member.status === 'active' ? text.suspend : text.activate}</button></div></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="staff-empty"><Users size={22} /><strong>{text.noStaff}</strong>{canManageStaff && <button className="text-button" onClick={openNewStaff}><Plus size={14} />{text.addStaff}</button>}</div>
          )
        ) : (
          <div className="role-card-grid">
            {roles.map((role) => (
              <article className={`role-card ${role.isSystem ? 'system-role' : ''}`} key={role.id}>
                <div className="role-card-top">
                  <span className={`role-card-icon ${role.isSystem ? 'owner' : ''}`}><ShieldCheck size={17} /></span>
                  <span className={role.isSystem ? 'role-default' : 'role-custom'}>{role.isSystem ? text.systemRole : text.customRole}</span>
                  {role.id !== 'general-manager' && canManageRoles && <button className="role-edit-button" onClick={() => setRoleDraft({ id: role.id, name: role.name, description: role.description, permissions: [...role.permissions] })} aria-label={english ? `Edit ${role.name}` : `تعديل ${role.name}`}><Edit3 size={14} /></button>}
                </div>
                <h3>{roleNames[role.id]?.[language] ?? role.name}</h3>
                <p>{role.description}</p>
                <div className="role-card-footer"><span><Users size={13} />{role.staffCount} {text.people}</span><span><KeyRound size={13} />{role.permissions.length} / {permissions.length}</span></div>
                <div className="role-permission-preview">
                  {role.permissions.slice(0, 4).map((key) => {
                    const permission = permissions.find((item) => item.key === key)
                    return permission ? <span key={key}>{english ? permission.labelEn : permission.labelAr}</span> : null
                  })}
                  {role.permissions.length > 4 && <b>+{role.permissions.length - 4}</b>}
                  {!role.permissions.length && <span>{english ? 'No permissions assigned' : 'لا توجد صلاحيات مضافة'}</span>}
                </div>
              </article>
            ))}
            {canManageRoles && <button className="role-add-card" onClick={() => setRoleDraft({ name: '', description: '', permissions: [] })}><span><Plus size={18} /></span><strong>{text.createRole}</strong><small>{english ? 'Configure a tailored access profile' : 'أنشئ مجموعة صلاحيات تناسب طبيعة العمل'}</small></button>}
          </div>
        )}

        <footer className="staff-panel-footer"><span><i />{text.systemLock}</span><span>{text.allPermissions}: {permissions.length}</span></footer>
      </section>

      {staffDialog && (
        <div className="staff-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setStaffDialog(false)
        }}>
          <form className="staff-modal glass-card" role="dialog" aria-modal="true" aria-labelledby="staff-dialog-title" onSubmit={(event) => void saveStaff(event)}>
            <div className="staff-modal-heading"><div><span className="staff-modal-icon"><UserPlus size={17} /></span><div><h2 id="staff-dialog-title">{editingStaffId ? text.editStaffTitle : text.newStaffTitle}</h2><p>{text.newStaffDescription}</p></div></div><button type="button" className="role-edit-button" onClick={() => setStaffDialog(false)} aria-label={text.cancel}><X size={17} /></button></div>
            <label>{text.fullName}<input required minLength={2} maxLength={100} value={staffDraft.fullName} onChange={(event) => setStaffDraft((current) => ({ ...current, fullName: event.target.value }))} autoComplete="name" readOnly={Boolean(editingStaffId)} /></label>
            <label>{text.email}<input required type="email" maxLength={254} value={staffDraft.email} onChange={(event) => setStaffDraft((current) => ({ ...current, email: event.target.value }))} autoComplete="email" dir="ltr" readOnly={Boolean(editingStaffId)} /></label>
            <label>{text.jobTitle}<input required minLength={2} maxLength={80} value={staffDraft.jobTitle} onChange={(event) => setStaffDraft((current) => ({ ...current, jobTitle: event.target.value }))} placeholder={english ? 'e.g. Delivery coordinator' : 'مثال: مسؤول التسليم'} /></label>
            <label>{text.role}<span className="staff-select-wrap"><select required value={staffDraft.roleId} onChange={(event) => setStaffDraft((current) => ({ ...current, roleId: event.target.value }))}><option value="" disabled>{english ? 'Choose a role' : 'اختر الدور'}</option>{eligibleRoles.map((role) => <option key={role.id} value={role.id}>{roleNames[role.id]?.[language] ?? role.name}</option>)}</select><ChevronDown size={15} /></span></label>
            {selectedStaffRole && (
              <section className="staff-role-permission-summary" aria-label={text.rolePermissions}>
                <div className="staff-role-permission-heading">
                  <strong>{text.rolePermissions}</strong>
                  {canManageRoles && <button type="button" className="text-button" onClick={openSelectedRolePermissions}><Edit3 size={13} />{text.editRolePermissions}</button>}
                </div>
                <div className="staff-role-permission-list">
                  {selectedRolePermissionLabels?.length
                    ? selectedRolePermissionLabels.map((permission) => (
                      <span key={permission.key}>{english ? permission.labelEn : permission.labelAr}</span>
                    ))
                    : <small>{text.noRolePermissions}</small>}
                </div>
                <small className="staff-role-permission-warning">{text.roleMembersWarning}</small>
              </section>
            )}
            {!editingStaffId && <label>{text.password}<input required type="password" minLength={12} maxLength={72} value={staffDraft.password} onChange={(event) => setStaffDraft((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" dir="ltr" /><small>{text.passwordHint}</small></label>}
            {error && <div className="staff-inline-error">{error}</div>}
            <div className="staff-modal-actions"><button type="button" className="button-secondary compact-button" onClick={() => setStaffDialog(false)}>{text.cancel}</button><button type="submit" className="button-primary compact-button" disabled={saving}>{saving ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{saving ? text.saving : editingStaffId ? text.saveStaffChanges : text.saveStaff}</button></div>
          </form>
        </div>
      )}

      {roleDraft && (
        <div className="staff-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeRoleEditor()
        }}>
          <form className="staff-modal role-modal glass-card" role="dialog" aria-modal="true" aria-labelledby="role-dialog-title" onSubmit={(event) => void saveRole(event)}>
            <div className="staff-modal-heading"><div><span className="staff-modal-icon"><ShieldCheck size={17} /></span><div><h2 id="role-dialog-title">{roleDraft.id ? text.editRoleTitle : text.newRoleTitle}</h2><p>{text.choosePermissions}</p></div></div><button type="button" className="role-edit-button" onClick={closeRoleEditor} aria-label={text.cancel}><X size={17} /></button></div>
            <label>{text.roleName}<input required minLength={2} maxLength={60} value={roleDraft.name} onChange={(event) => setRoleDraft((current) => current && ({ ...current, name: event.target.value }))} /></label>
            <label>{text.description}<input maxLength={240} value={roleDraft.description} onChange={(event) => setRoleDraft((current) => current && ({ ...current, description: event.target.value }))} /></label>
            <div className="permission-groups">
              {groupedPermissions.map(([group, groupPermissions]) => (
                <fieldset className="permission-group" key={group}>
                  <legend>{groupNames[group]?.[language] ?? group}</legend>
                  {groupPermissions.map((permission) => {
                    const checked = roleDraft.permissions.includes(permission.key)
                    return (
                      <label className="permission-option" key={permission.key}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setRoleDraft((current) => {
                            if (!current) return current
                            const nextPermissions = checked
                              ? current.permissions.filter((key) => key !== permission.key)
                              : [...current.permissions, permission.key]
                            return { ...current, permissions: nextPermissions }
                          })}
                        />
                        <span className="permission-checkbox"><Check size={11} /></span>
                        <span>{english ? permission.labelEn : permission.labelAr}</span>
                      </label>
                    )
                  })}
                </fieldset>
              ))}
            </div>
            {error && <div className="staff-inline-error">{error}</div>}
            <div className="staff-modal-actions"><button type="button" className="button-secondary compact-button" onClick={closeRoleEditor}>{text.cancel}</button><button type="submit" className="button-primary compact-button" disabled={saving}>{saving ? <LoaderCircle size={14} className="loading-spin" /> : <Check size={14} />}{saving ? text.saving : text.saveRole}</button></div>
          </form>
        </div>
      )}
    </section>
  )
}
