import { useMemo, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import {
  ROLE_META,
  ASSIGNABLE_ROLES,
  DEFAULT_USER_SITE,
  type UserRole,
  type UserStatus,
} from '../data/users'
import { useUsers } from '../users/UsersContext'
import {
  ActionIconBtn,
  IconDelete,
  IconDisable,
  IconEdit,
  IconEnable,
  IconInfo,
  IconKey,
  ModalCloseBtn,
} from '../components/ActionIcons'

import {
  ColumnFilterHeader,
  PlainHeader,
  uniqueOptions,
  filtersAreActive,
  TableResetFilters,
} from '../components/ColumnFilterHeader'
import { useConfirmDialog } from '../components/ConfirmDialog'
import { Pagination, usePagination } from '../components/Pagination'
import { useSnackbar } from '../components/Snackbar'

const roles = ASSIGNABLE_ROLES

const STATUS_LABELS: Record<string, string> = {
  active: 'active',
  invited: 'invited',
  disabled: 'disabled',
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type UserFieldKey =
  | 'name'
  | 'email'
  | 'role'
  | 'status'
  | 'phone'
  | 'password'
  | 'confirmPassword'

type UserFieldErrors = Partial<Record<UserFieldKey, string>>

function isValidUsPhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  return digits.length === 10 || (digits.length === 11 && digits.startsWith('1'))
}

function validateUserForm(input: {
  creating: boolean
  name: string
  email: string
  role: UserRole | ''
  status: UserStatus | ''
  phone: string
  password: string
  confirmPassword: string
  emailTaken: boolean
}): UserFieldErrors {
  const errors: UserFieldErrors = {}
  if (!input.name.trim()) errors.name = 'Full name is required.'
  if (!input.email.trim()) errors.email = 'Email is required.'
  else if (!EMAIL_RE.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.'
  } else if (input.creating && input.emailTaken) {
    errors.email = 'A user with this email already exists.'
  }
  if (input.creating && !input.role) errors.role = 'Role is required.'
  if (!input.status) errors.status = 'Status is required.'
  if (!input.phone.trim()) errors.phone = 'Phone is required.'
  else if (!isValidUsPhone(input.phone)) {
    errors.phone = 'Enter a 10-digit US phone number.'
  }
  if (input.creating) {
    if (!input.password) errors.password = 'Password is required.'
    else if (input.password.trim().length < 6) {
      errors.password = 'Password must be at least 6 characters.'
    }
    if (!input.confirmPassword) {
      errors.confirmPassword = 'Confirm password is required.'
    } else if (input.password !== input.confirmPassword) {
      errors.confirmPassword = 'Password and confirmation do not match.'
    }
  }
  return errors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <span id={id} className="field-error" role="alert">
      {message}
    </span>
  )
}

export function UsersPage() {
  const { canManageUsers, user: me } = useAuth()
  const { users, addUser, updateUser, setUserPassword, deleteUser, setUserStatus } =
    useUsers()
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const { success, error: showError } = useSnackbar()
  const [q, setQ] = useState('')
  const [userFilter, setUserFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [lastActiveFilter, setLastActiveFilter] = useState('all')
  const [open, setOpen] = useState(false)
  const [passwordModalId, setPasswordModalId] = useState<string | null>(null)
  const [showRoleInfo, setShowRoleInfo] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<UserFieldErrors>({})
  const [passwordError, setPasswordError] = useState('')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState<UserStatus | ''>('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const counts = useMemo(() => {
    const byRole = roles.map((r) => ({
      role: r,
      count: users.filter((u) => u.role === r && u.status !== 'disabled').length,
    }))
    return {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      invited: users.filter((u) => u.status === 'invited').length,
      byRole,
    }
  }, [users])

  const userOptions = useMemo(
    () => uniqueOptions(users.map((u) => u.name)),
    [users],
  )
  const roleOptions = useMemo(
    () =>
      uniqueOptions(users.map((u) => u.role), (v) => ROLE_META[v as UserRole]?.label ?? v),
    [users],
  )
  const statusOptions = useMemo(
    () =>
      uniqueOptions(
        users.map((u) => u.status),
        (v) => STATUS_LABELS[v] ?? v,
      ),
    [users],
  )
  const lastActiveOptions = useMemo(
    () => uniqueOptions(users.map((u) => u.lastActive)),
    [users],
  )

  const rows = useMemo(() => {
    return users
      .filter((u) => {
        const hay = `${u.name} ${u.email} ${ROLE_META[u.role].label}`.toLowerCase()
        if (q && !hay.includes(q.toLowerCase())) return false
        if (userFilter !== 'all' && u.name !== userFilter) return false
        if (roleFilter !== 'all' && u.role !== roleFilter) return false
        if (statusFilter !== 'all' && u.status !== statusFilter) return false
        if (lastActiveFilter !== 'all' && u.lastActive !== lastActiveFilter)
          return false
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [
    users,
    q,
    userFilter,
    roleFilter,
    statusFilter,
    lastActiveFilter,
  ])

  const filterKey = `${q}|${userFilter}|${roleFilter}|${statusFilter}|${lastActiveFilter}`
  const pagination = usePagination(rows, 10, filterKey)

  if (!canManageUsers) {
    return <Navigate to="/" replace />
  }

  function clearFieldError(key: UserFieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function openCreate() {
    setEditingId(null)
    setName('')
    setEmail('')
    setRole('')
    setPhone('')
    setStatus('')
    setPassword('')
    setConfirmPassword('')
    setError('')
    setFieldErrors({})
    setOpen(true)
  }

  function openEdit(id: string) {
    const u = users.find((x) => x.id === id)
    if (!u) return
    setEditingId(id)
    setName(u.name)
    setEmail(u.email)
    setRole(u.role)
    setPhone(u.phone ?? '')
    setStatus(u.status)
    setPassword('')
    setConfirmPassword('')
    setError('')
    setFieldErrors({})
    setOpen(true)
  }

  function openChangePassword(id: string) {
    setPasswordModalId(id)
    setNewPassword('')
    setConfirmNewPassword('')
    setPasswordError('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const creating = !editingId
    const nextErrors = validateUserForm({
      creating,
      name,
      email,
      role,
      status,
      phone,
      password,
      confirmPassword,
      emailTaken: users.some(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
      ),
    })
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      setError('')
      return
    }
    try {
      if (editingId) {
        if (!status) return
        await updateUser(editingId, {
          name: name.trim(),
          phone: phone.trim(),
          status,
        })
        success(`User ${name.trim()} updated.`)
      } else {
        if (!role || !status) return
        await addUser({
          name,
          email,
          role,
          site: DEFAULT_USER_SITE,
          phone,
          status,
          password,
        })
        success(`User ${name.trim()} added.`)
      }
      setOpen(false)
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : editingId
            ? 'Could not save user changes.'
            : 'Could not add user.',
      )
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    if (!passwordModalId) return
    if (newPassword.trim().length < 6) {
      setPasswordError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Password and confirmation do not match.')
      return
    }
    const target = users.find((u) => u.id === passwordModalId)
    try {
      await setUserPassword(passwordModalId, newPassword)
      success(`Password updated for ${target?.name ?? 'user'}.`)
      setPasswordModalId(null)
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : 'Could not update password.',
      )
    }
  }

  const passwordTarget = passwordModalId
    ? users.find((u) => u.id === passwordModalId)
    : null

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <div className="eyebrow">Access control</div>
          <div className="title-with-info">
            <h1>Users</h1>
            <button
              type="button"
              className="info-icon-btn"
              aria-label="About user types"
              title="About user types"
              onClick={() => setShowRoleInfo(true)}
            >
              <IconInfo size={18} />
            </button>
          </div>
          <p>
            Add, edit, enable, or disable users. Set role and password when
            creating an account. Email and role stay fixed after create.
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowRoleInfo(true)}
          >
            User types
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            Add user
          </button>
        </div>
      </div>

      <div className="stats stats-6">
        <div className="stat">
          <div className="stat-label">Users</div>
          <div className="stat-value">{counts.total}</div>
          <div className="stat-note">{counts.active} active</div>
        </div>
        <div className="stat frost">
          <div className="stat-label">Invited</div>
          <div className="stat-value">{counts.invited}</div>
          <div className="stat-note">Pending activation</div>
        </div>
        {counts.byRole.slice(0, 4).map((r) => (
          <div key={r.role} className="stat">
            <div className="stat-label">{ROLE_META[r.role].label}</div>
            <div className="stat-value">{r.count}</div>
            <div className="stat-note">Active / invited</div>
          </div>
        ))}
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search name, email…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([
            q,
            userFilter,
            roleFilter,
            statusFilter,
            lastActiveFilter,
          ])}
          onReset={() => {
            setQ('')
            setUserFilter('all')
            setRoleFilter('all')
            setStatusFilter('all')
            setLastActiveFilter('all')
          }}
        />
        <table>
          <thead>
            <tr>
              <th>
                <ColumnFilterHeader
                  label="User"
                  value={userFilter}
                  options={userOptions}
                  onChange={setUserFilter}
                  searchable
                  searchPlaceholder="Search user…"
                />
              </th>
              <th>
                <span className="th-with-info">
                  <ColumnFilterHeader
                    label="Role"
                    value={roleFilter}
                    options={roleOptions}
                    onChange={setRoleFilter}
                  />
                  <button
                    type="button"
                    className="info-icon-btn info-icon-btn-sm"
                    aria-label="About user types"
                    title="About user types"
                    onClick={() => setShowRoleInfo(true)}
                  >
                    <IconInfo size={14} />
                  </button>
                </span>
              </th>
              <th>
                <ColumnFilterHeader
                  label="Status"
                  value={statusFilter}
                  options={statusOptions}
                  onChange={setStatusFilter}
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Last active"
                  value={lastActiveFilter}
                  options={lastActiveOptions}
                  onChange={setLastActiveFilter}
                  searchable
                  searchPlaceholder="Search…"
                />
              </th>
              <th>
                <PlainHeader>Actions</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="trailer-cell">
                    <span className="trailer-id">{u.name}</span>
                    <span className="trailer-meta">{u.email}</span>
                  </div>
                </td>
                <td>
                  <span className={`role-badge role-${u.role}`}>
                    {ROLE_META[u.role].label}
                  </span>
                </td>
                <td>
                  <span
                    className={`badge ${
                      u.status === 'active'
                        ? 'ok'
                        : u.status === 'invited'
                          ? 'warn'
                          : 'offline'
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="trailer-meta">{u.lastActive}</td>
                <td>
                  <div className="action-icon-row">
                    <ActionIconBtn
                      label="Edit user"
                      onClick={() => openEdit(u.id)}
                    >
                      <IconEdit />
                    </ActionIconBtn>
                    <ActionIconBtn
                      label="Change password"
                      onClick={() => openChangePassword(u.id)}
                    >
                      <IconKey />
                    </ActionIconBtn>
                    {u.status !== 'disabled' ? (
                      <ActionIconBtn
                        label="Disable user"
                        tone="danger"
                        onClick={() => {
                          void (async () => {
                            const ok = await confirm({
                              title: 'Disable user',
                              message: `Disable ${u.name}? They will not be able to sign in until re-enabled.`,
                              confirmLabel: 'Disable',
                              tone: 'danger',
                            })
                            if (ok) {
                              try {
                                await setUserStatus(u.id, 'disabled')
                                success(`${u.name} disabled.`)
                              } catch {
                                showError(`Could not disable ${u.name}.`)
                              }
                            }
                          })()
                        }}
                      >
                        <IconDisable />
                      </ActionIconBtn>
                    ) : (
                      <ActionIconBtn
                        label="Enable user"
                        tone="ok"
                        onClick={() => {
                          void (async () => {
                            const ok = await confirm({
                              title: 'Enable user',
                              message: `Enable ${u.name}? They will be able to sign in again.`,
                              confirmLabel: 'Enable',
                            })
                            if (ok) {
                              try {
                                await setUserStatus(u.id, 'active')
                                success(`${u.name} enabled.`)
                              } catch {
                                showError(`Could not enable ${u.name}.`)
                              }
                            }
                          })()
                        }}
                      >
                        <IconEnable />
                      </ActionIconBtn>
                    )}
                    <ActionIconBtn
                      label="Delete user"
                      tone="danger"
                      disabled={u.id === me?.id}
                      onClick={() => {
                        if (u.id === me?.id) return
                        void (async () => {
                          const ok = await confirm({
                            title: 'Delete user',
                            message: `Delete ${u.name}? They will no longer be able to sign in.`,
                            confirmLabel: 'Delete',
                            tone: 'danger',
                          })
                          if (ok) {
                            try {
                              await deleteUser(u.id)
                              success(`${u.name} deleted.`)
                            } catch {
                              showError(`Could not delete ${u.name}.`)
                            }
                          }
                        })()
                      }}
                    >
                      <IconDelete />
                    </ActionIconBtn>
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="empty">
                  No users match the filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <Pagination
          page={pagination.page}
          setPage={pagination.setPage}
          pageSize={pagination.pageSize}
          setPageSize={pagination.setPageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          rangeStart={pagination.rangeStart}
          rangeEnd={pagination.rangeEnd}
          filtersActive={filtersAreActive([
            q,
            userFilter,
            roleFilter,
            statusFilter,
            lastActiveFilter,
          ])}
        />
      </div>

      {open ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Directory</div>
                <h2>{editingId ? 'Edit user' : 'Add user'}</h2>
              </div>
              <ModalCloseBtn onClick={() => setOpen(false)} />
            </div>
            <form className="modal-form" onSubmit={handleSubmit} noValidate>
              <div className="modal-body">
              {error ? <div className="form-error">{error}</div> : null}
              <div className="form-grid">
                <label className={`field${fieldErrors.name ? ' is-invalid' : ''}`}>
                  <span>
                    Full name <em className="req" aria-hidden>*</em>
                  </span>
                  <input
                    className="search"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      clearFieldError('name')
                    }}
                    autoFocus
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? 'user-name-error' : undefined}
                  />
                  <FieldError id="user-name-error" message={fieldErrors.name} />
                </label>
                <label className={`field${fieldErrors.email ? ' is-invalid' : ''}`}>
                  <span>
                    Email <em className="req" aria-hidden>*</em>
                  </span>
                  <input
                    className="search"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      clearFieldError('email')
                    }}
                    readOnly={Boolean(editingId)}
                    aria-readonly={Boolean(editingId)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'user-email-error' : undefined}
                  />
                  <FieldError id="user-email-error" message={fieldErrors.email} />
                </label>
                <label className={`field${fieldErrors.role ? ' is-invalid' : ''}`}>
                  <span>
                    Role <em className="req" aria-hidden>*</em>
                  </span>
                  <select
                    className="select"
                    value={role}
                    onChange={(e) => {
                      setRole(e.target.value as UserRole | '')
                      clearFieldError('role')
                    }}
                    disabled={Boolean(editingId)}
                    aria-readonly={Boolean(editingId)}
                    aria-invalid={Boolean(fieldErrors.role)}
                    aria-describedby={fieldErrors.role ? 'user-role-error' : undefined}
                  >
                    {!editingId ? (
                      <option value="">Select role</option>
                    ) : null}
                    {(role && !ASSIGNABLE_ROLES.includes(role)
                      ? [...ASSIGNABLE_ROLES, role]
                      : ASSIGNABLE_ROLES
                    ).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                  <FieldError id="user-role-error" message={fieldErrors.role} />
                </label>
                <label className={`field${fieldErrors.status ? ' is-invalid' : ''}`}>
                  <span>
                    Status <em className="req" aria-hidden>*</em>
                  </span>
                  <select
                    className="select"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as UserStatus | '')
                      clearFieldError('status')
                    }}
                    aria-invalid={Boolean(fieldErrors.status)}
                    aria-describedby={fieldErrors.status ? 'user-status-error' : undefined}
                  >
                    {!editingId ? (
                      <option value="">Select status</option>
                    ) : null}
                    <option value="active">Active</option>
                    <option value="invited">Invited</option>
                    <option value="disabled">Disabled</option>
                  </select>
                  <FieldError id="user-status-error" message={fieldErrors.status} />
                </label>
                <label className={`field${fieldErrors.phone ? ' is-invalid' : ''}`}>
                  <span>
                    Phone <em className="req" aria-hidden>*</em>
                  </span>
                  <input
                    className="search"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value)
                      clearFieldError('phone')
                    }}
                    placeholder="(614) 555-0100"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? 'user-phone-error' : undefined}
                  />
                  <FieldError id="user-phone-error" message={fieldErrors.phone} />
                </label>
                {!editingId ? (
                  <>
                    <label className={`field${fieldErrors.password ? ' is-invalid' : ''}`}>
                      <span>
                        Password <em className="req" aria-hidden>*</em>
                      </span>
                      <input
                        className="search"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          clearFieldError('password')
                          if (confirmPassword) clearFieldError('confirmPassword')
                        }}
                        placeholder="At least 6 characters"
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={
                          fieldErrors.password ? 'user-password-error' : undefined
                        }
                      />
                      <FieldError id="user-password-error" message={fieldErrors.password} />
                    </label>
                    <label
                      className={`field${fieldErrors.confirmPassword ? ' is-invalid' : ''}`}
                    >
                      <span>
                        Confirm password <em className="req" aria-hidden>*</em>
                      </span>
                      <input
                        className="search"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value)
                          clearFieldError('confirmPassword')
                        }}
                        placeholder="Re-enter password"
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby={
                          fieldErrors.confirmPassword
                            ? 'user-confirm-password-error'
                            : undefined
                        }
                      />
                      <FieldError
                        id="user-confirm-password-error"
                        message={fieldErrors.confirmPassword}
                      />
                    </label>
                  </>
                ) : null}
              </div>

              {!editingId ? (
                <p className="trailer-meta" style={{ margin: '0.75rem 0 0' }}>
                  The user signs in with this email and password. Admins can
                  change the password later from the user list.
                </p>
              ) : (
                <p className="trailer-meta" style={{ margin: '0.75rem 0 0' }}>
                  Email and role cannot be changed after the account is created.
                  To change this user’s password, use Change password on the
                  list row.
                </p>
              )}

              <div className="form-section">
                <div className="eyebrow">Role permissions</div>
                {role ? (
                  <ul className="perm-list">
                    {ROLE_META[role].permissions.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="trailer-meta" style={{ margin: 0 }}>
                    Select a role to see its permissions.
                  </p>
                )}
              </div>
                </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'Save changes' : 'Create user'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {passwordModalId && passwordTarget ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setPasswordModalId(null)}
        >
          <div
            className="modal-panel modal-panel-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Access</div>
                <h2 id="change-password-title">Change password</h2>
              </div>
              <ModalCloseBtn onClick={() => setPasswordModalId(null)} />
            </div>
            <form className="modal-form" onSubmit={handleChangePassword}>
              <div className="modal-body">
                <p className="trailer-meta" style={{ marginTop: 0 }}>
                  Set a new sign-in password for{' '}
                  <strong>{passwordTarget.name}</strong> (
                  {passwordTarget.email}).
                </p>
                {passwordError ? (
                  <div className="form-error">{passwordError}</div>
                ) : null}
                <div className="form-grid">
                  <label className="field">
                    <span>New password</span>
                    <input
                      className="search"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      autoFocus
                    />
                  </label>
                  <label className="field">
                    <span>Confirm new password</span>
                    <input
                      className="search"
                      type="password"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </label>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setPasswordModalId(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Update password
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {showRoleInfo ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setShowRoleInfo(false)}
        >
          <div
            className="modal-panel role-info-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-info-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">Reference</div>
                <h2 id="role-info-title">User types</h2>
              </div>
              <ModalCloseBtn onClick={() => setShowRoleInfo(false)} />
            </div>
            <div className="modal-body">
            <p className="role-info-lead">
              Roles control what each person can see and do in Smart Yard. Assign
              a type when you create a user — it is applied at sign-in.
            </p>
            <div className="role-info-list">
              {roles.map((r) => (
                <article key={r} className="role-info-item">
                  <div className="role-info-item-head">
                    <span className={`role-badge role-${r}`}>
                      {ROLE_META[r].label}
                    </span>
                  </div>
                  <p>{ROLE_META[r].description}</p>
                  <ul className="perm-list">
                    {ROLE_META[r].permissions.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            </div>
            <div className="modal-actions">
                <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowRoleInfo(false)}
              >
                Got it
              </button>
              </div>
          </div>
        </div>
      ) : null}
      {confirmDialog}
    </div>
  )
}
