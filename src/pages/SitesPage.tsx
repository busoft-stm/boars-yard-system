import { useMemo, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useSites } from '../sites/SitesContext'
import {
  ActionIconBtn,
  IconDisable,
  IconEdit,
  IconEnable,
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
import { UiSelect } from '../components/UiSelect'
import {
  US_TIMEZONES,
  normalizeUsTimezone,
  usTimezoneLabel,
  type SiteStatus,
  type YardSite,
} from '../data/yards'

const STATUS_LABELS: Record<SiteStatus, string> = {
  active: 'Enabled',
  disabled: 'Disabled',
}

export function SitesPage() {
  const { canManageUsers } = useAuth()
  const { sites, updateSite, setSiteStatus } = useSites()
  const { confirm, dialog: confirmDialog } = useConfirmDialog()
  const { success, error: showError } = useSnackbar()

  const [q, setQ] = useState('')
  const [siteFilter, setSiteFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [timezone, setTimezone] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const editing = editId ? sites.find((s) => s.id === editId) : undefined

  const siteOptions = useMemo(
    () => uniqueOptions(sites.map((s) => s.name)),
    [sites],
  )
  const statusOptions = useMemo(
    () =>
      uniqueOptions(
        sites.map((s) => s.status),
        (v) => STATUS_LABELS[v as SiteStatus] ?? v,
      ),
    [sites],
  )

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase()
    return sites.filter((s) => {
      if (query) {
        const hay = `${s.name} ${s.code} ${s.city} ${s.region} ${s.timezone}`.toLowerCase()
        if (!hay.includes(query)) return false
      }
      if (siteFilter !== 'all' && s.name !== siteFilter) return false
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      return true
    })
  }, [sites, q, siteFilter, statusFilter])

  const pagination = usePagination(
    rows,
    10,
    `${q}|${siteFilter}|${statusFilter}`,
  )

  const enabledCount = sites.filter((s) => s.status === 'active').length
  const disabledCount = sites.length - enabledCount

  function openEdit(s: YardSite) {
    setEditId(s.id)
    setName(s.name)
    setCode(s.code)
    setCity(s.city)
    setRegion(s.region)
    setTimezone(normalizeUsTimezone(s.timezone))
    setFormError('')
    setBusy(false)
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!editId) return
    setBusy(true)
    setFormError('')
    try {
      const next = await updateSite(editId, {
        name,
        code,
        city,
        region,
        timezone,
      })
      success(`${next.name} updated.`)
      setEditId(null)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save site.')
      setBusy(false)
    }
  }

  if (!canManageUsers) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <h1>Site Management</h1>
          <p>
            View and manage Smart Yard sites. Enable or disable a site to
            control whether it appears in the Select Yard dropdown.
          </p>
        </div>
      </div>

      <div className="note page-note">
        New sites are added and configured through the backend.
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Sites</div>
          <div className="stat-value">{sites.length}</div>
          <div className="stat-note">Configured for this environment</div>
        </div>
        <div className="stat frost">
          <div className="stat-label">Enabled</div>
          <div className="stat-value">{enabledCount}</div>
          <div className="stat-note">Available in Select Yard</div>
        </div>
        <div className="stat">
          <div className="stat-label">Disabled</div>
          <div className="stat-value">{disabledCount}</div>
          <div className="stat-note">Hidden from the yard dropdown</div>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search site, code, city…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([q, siteFilter, statusFilter])}
          onReset={() => {
            setQ('')
            setSiteFilter('all')
            setStatusFilter('all')
          }}
        />
        <table>
          <thead>
            <tr>
              <th>
                <ColumnFilterHeader
                  label="Site"
                  value={siteFilter}
                  options={siteOptions}
                  onChange={setSiteFilter}
                  searchable
                  searchPlaceholder="Search site…"
                />
              </th>
              <th>
                <PlainHeader>Code</PlainHeader>
              </th>
              <th>
                <PlainHeader>Location</PlainHeader>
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
                <PlainHeader>Actions</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="trailer-cell">
                    <span className="trailer-id">{s.name}</span>
                    <span className="trailer-meta">{usTimezoneLabel(s.timezone)}</span>
                  </div>
                </td>
                <td className="mono">{s.code}</td>
                <td>
                  {s.city}
                  {s.region ? `, ${s.region}` : ''}
                </td>
                <td>
                  <span
                    className={`badge ${s.status === 'active' ? 'ok' : 'offline'}`}
                  >
                    {STATUS_LABELS[s.status]}
                  </span>
                </td>
                <td>
                  <div className="action-icon-row">
                    <ActionIconBtn
                      label="Edit site"
                      onClick={() => openEdit(s)}
                    >
                      <IconEdit />
                    </ActionIconBtn>
                    {s.status !== 'disabled' ? (
                      <ActionIconBtn
                        label="Disable site"
                        tone="danger"
                        onClick={() => {
                          void (async () => {
                            const ok = await confirm({
                              title: 'Disable site',
                              message: `Disable ${s.name}? It will no longer appear in the Select Yard dropdown until re-enabled.`,
                              confirmLabel: 'Disable',
                              tone: 'danger',
                            })
                            if (!ok) return
                            try {
                              await setSiteStatus(s.id, 'disabled')
                              success(`${s.name} disabled.`)
                            } catch (err) {
                              showError(
                                err instanceof Error
                                  ? err.message
                                  : `Could not disable ${s.name}.`,
                              )
                            }
                          })()
                        }}
                      >
                        <IconDisable />
                      </ActionIconBtn>
                    ) : (
                      <ActionIconBtn
                        label="Enable site"
                        tone="ok"
                        onClick={() => {
                          void (async () => {
                            try {
                              await setSiteStatus(s.id, 'active')
                              success(`${s.name} enabled.`)
                            } catch (err) {
                              showError(
                                err instanceof Error
                                  ? err.message
                                  : `Could not enable ${s.name}.`,
                              )
                            }
                          })()
                        }}
                      >
                        <IconEnable />
                      </ActionIconBtn>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="empty">
                  No sites match the filters.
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
          filtersActive={filtersAreActive([q, siteFilter, statusFilter])}
        />
      </div>

      {editing ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setEditId(null)}
        >
          <div
            className="modal-panel modal-panel-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-site-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h2 id="edit-site-title">Edit site</h2>
              </div>
              <ModalCloseBtn onClick={() => setEditId(null)} />
            </div>
            <form className="modal-form" onSubmit={(e) => void handleSave(e)}>
              <div className="modal-body">
                {formError ? <div className="form-error">{formError}</div> : null}
                <div className="form-grid">
                  <label className="field">
                    <span>Site ID</span>
                    <input
                      className="search"
                      value={editing.id.toUpperCase()}
                      readOnly
                      aria-readonly="true"
                    />
                  </label>
                  <label className="field">
                    <span>
                      Code <em className="req" aria-hidden>*</em>
                    </span>
                    <input
                      className="search"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <label className="field field-span">
                    <span>
                      Name <em className="req" aria-hidden>*</em>
                    </span>
                    <input
                      className="search"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoFocus
                    />
                  </label>
                  <label className="field">
                    <span>City</span>
                    <input
                      className="search"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Region</span>
                    <input
                      className="search"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                    />
                  </label>
                  <div className="field field-span">
                    <span>Timezone</span>
                    <UiSelect
                      value={normalizeUsTimezone(timezone)}
                      searchable={false}
                      options={US_TIMEZONES.map((z) => ({
                        value: z.id,
                        label: z.label,
                      }))}
                      onChange={setTimezone}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditId(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy}
                >
                  {busy ? 'Saving…' : 'Save site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
      {confirmDialog}
    </div>
  )
}
