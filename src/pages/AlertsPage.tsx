import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { OwnBadge, StatusBadge, formatTemp } from '../components/Badges'
import { ModalCloseBtn } from '../components/ActionIcons'
import {
  ColumnFilterHeader,
  PlainHeader,
  filtersAreActive,
  TableResetFilters,
} from '../components/ColumnFilterHeader'
import { Pagination, usePagination } from '../components/Pagination'
import { useYard } from '../yard/YardContext'
import { useAuth } from '../auth/AuthContext'
import { useSnackbar } from '../components/Snackbar'
import {
  useExceptions,
  type ExceptionStatus,
} from '../exceptions/ExceptionsContext'
import {
  PLAYBOOK_STEPS,
  PLAYBOOK_STEP_META,
  type PlaybookStep,
} from '../exceptions/playbooks'
import { ROLE_META } from '../data/users'
import type { Trailer } from '../data/trailers'
import { deriveTelemetrySource, trailerLocationLabel } from '../data/trailers'
import { TelemetrySourceBadge } from '../components/OemBadges'
import { UiSelect } from '../components/UiSelect'
import { MaterialIcon } from '../components/MaterialIcon'

function statusBadgeClass(status: ExceptionStatus) {
  if (status === 'resolved') return 'ok'
  if (status === 'inspecting') return 'warn'
  if (status === 'assigned') return 'warn'
  return 'critical'
}

function statusLabel(status: ExceptionStatus) {
  if (status === 'resolved') return 'Resolved'
  if (status === 'inspecting') return 'Inspecting'
  if (status === 'assigned') return 'Assigned'
  return 'Open'
}

function ownershipLabel(ownership: Trailer['ownership']) {
  return ownership === 'bh' ? 'BH-owned' : 'Carrier'
}

function formatFileSize(size: number) {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
  if (size >= 1024) return `${Math.round(size / 1024)} KB`
  return `${size} B`
}

function formatFileDate(ts: number) {
  return new Date(ts).toLocaleDateString('en-US')
}

function resolveHeadline(reason: string) {
  if (reason.toLowerCase().includes('offline')) return 'Device offline'
  return reason
}

type ResolveUploadItem = {
  id: string
  file: File
  category: string
}

function PlaybookStepper({ current }: { current: PlaybookStep }) {
  const order = PLAYBOOK_STEP_META[current].order
  return (
    <div className="playbook-steps" aria-label={`Playbook at ${PLAYBOOK_STEP_META[current].label}`}>
      {PLAYBOOK_STEPS.map((step) => {
        const stepOrder = PLAYBOOK_STEP_META[step].order
        const state =
          stepOrder < order ? 'done' : stepOrder === order ? 'current' : 'todo'
        return (
          <span key={step} className={`playbook-step ${state}`}>
            {PLAYBOOK_STEP_META[step].label}
          </span>
        )
      })}
    </div>
  )
}

export function AlertsPage() {
  const RESOLVE_FILE_ACCEPT =
    '.pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt'
  const resolveFileInputId = useId()
  const resolveFileCategoryOptions = [
    { value: '', label: 'Choose category' },
    { value: 'photo', label: 'Photo evidence' },
    { value: 'temperature', label: 'Temperature log' },
    { value: 'document', label: 'Supporting document' },
    { value: 'invoice', label: 'Invoice / receipt' },
  ]
  const resolveFileInputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { success, error: showError } = useSnackbar()
  const { trailers } = useYard()
  const {
    rows,
    assignableUsers,
    assignException,
    startInspect,
    resolveException,
    getPlaybook,
  } = useExceptions()
  const [trailerFilter, setTrailerFilter] = useState('all')
  const [exceptionFilter, setExceptionFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [resolveId, setResolveId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [resolveFiles, setResolveFiles] = useState<ResolveUploadItem[]>([])
  const [resolveDragActive, setResolveDragActive] = useState(false)
  const [inspectBusy, setInspectBusy] = useState<string | null>(null)
  const [resolveBusy, setResolveBusy] = useState(false)
  const [resolveSessionKey, setResolveSessionKey] = useState(0)

  const resetResolveForm = useCallback(() => {
    setNote('')
    setResolveFiles([])
    setResolveDragActive(false)
    if (resolveFileInputRef.current) {
      resolveFileInputRef.current.value = ''
    }
  }, [])

  const closeResolveModal = useCallback(() => {
    if (resolveBusy) return
    setResolveId(null)
    setResolveSessionKey((prev) => prev + 1)
    resetResolveForm()
  }, [resolveBusy, resetResolveForm])

  const openResolveModal = useCallback((exceptionId: string) => {
    setResolveSessionKey((prev) => prev + 1)
    setResolveId(exceptionId)
    resetResolveForm()
  }, [resetResolveForm])

  const openResolveFilePicker = useCallback(() => {
    if (resolveBusy) return
    resolveFileInputRef.current?.click()
  }, [resolveBusy])

  useEffect(() => {
    if (!resolveId) resetResolveForm()
  }, [resolveId, resetResolveForm])

  const enriched = useMemo(() => {
    return rows
      .map((r) => {
        const trailer = trailers.find((t) => t.id === r.trailerId)
        if (!trailer) return null
        return { row: r, trailer }
      })
      .filter((x): x is NonNullable<typeof x> => x != null)
  }, [rows, trailers])

  const trailerOptions = useMemo(() => {
    const ownerships = Array.from(
      new Set(enriched.map((r) => r.trailer.ownership)),
    )
    return [
      ...ownerships.map((o) => ({
        value: `own:${o}`,
        label: ownershipLabel(o),
      })),
      ...enriched
        .map((r) => r.trailer.number)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .sort()
        .map((n) => ({ value: `num:${n}`, label: n })),
    ]
  }, [enriched])

  const exceptionOptions = useMemo(() => {
    const set = new Set(enriched.map((r) => r.row.reason))
    return Array.from(set)
      .sort()
      .map((reason) => ({ value: reason, label: reason }))
  }, [enriched])

  const assigneeOptions = useMemo(() => {
    const opts = [
      { value: 'unassigned', label: 'Unassigned' },
      ...(user?.id ? [{ value: 'me', label: 'Assigned to me' }] : []),
    ]
    const seen = new Set<string>()
    for (const r of enriched) {
      if (r.row.assigneeId && r.row.assignee && !seen.has(r.row.assigneeId)) {
        seen.add(r.row.assigneeId)
        opts.push({ value: r.row.assigneeId, label: r.row.assignee })
      }
    }
    for (const u of assignableUsers) {
      if (!seen.has(u.id)) {
        seen.add(u.id)
        opts.push({ value: u.id, label: u.name })
      }
    }
    return opts
  }, [enriched, user?.id, assignableUsers])

  const statusOptions = useMemo(
    () => [
      { value: 'open', label: 'Open' },
      { value: 'assigned', label: 'Assigned' },
      { value: 'inspecting', label: 'Inspecting' },
      { value: 'resolved', label: 'Resolved' },
    ],
    [],
  )

  const tableRows = useMemo(() => {
    return enriched.filter(({ row, trailer }) => {
      if (trailerFilter !== 'all') {
        if (trailerFilter.startsWith('own:')) {
          if (trailer.ownership !== trailerFilter.slice(4)) return false
        } else if (trailerFilter.startsWith('num:')) {
          if (trailer.number !== trailerFilter.slice(4)) return false
        }
      }
      if (exceptionFilter !== 'all' && row.reason !== exceptionFilter) {
        return false
      }
      if (assigneeFilter === 'unassigned') {
        if (row.assigneeId) return false
      } else if (assigneeFilter === 'me') {
        if (!user?.id || row.assigneeId !== user.id) return false
      } else if (assigneeFilter !== 'all') {
        if (row.assigneeId !== assigneeFilter) return false
      }
      if (statusFilter !== 'all' && row.status !== statusFilter) return false
      return true
    })
  }, [
    enriched,
    trailerFilter,
    exceptionFilter,
    assigneeFilter,
    statusFilter,
    user?.id,
  ])

  const filterKey = `${trailerFilter}|${exceptionFilter}|${assigneeFilter}|${statusFilter}`
  const pagination = usePagination(tableRows, 10, filterKey)

  const openCount = rows.filter((r) => r.status !== 'resolved').length
  const resolveTrailer = trailers.find((t) => {
    const row = rows.find((r) => r.id === resolveId)
    return row ? t.id === row.trailerId : false
  })
  const resolveRow = rows.find((r) => r.id === resolveId)
  const resolvePlaybook = resolveRow
    ? getPlaybook(resolveRow.playbook)
    : null

  function onAssign(exceptionId: string, userId: string) {
    if (!userId) {
      showError('Select a user to assign.')
      return
    }
    try {
      assignException(exceptionId, userId)
      const assignee = assignableUsers.find((u) => u.id === userId)
      const row = rows.find((r) => r.id === exceptionId)
      const t = trailers.find((x) => x.id === row?.trailerId)
      success(
        t && assignee
          ? `${t.number} assigned to ${assignee.name}.`
          : 'Exception assigned.',
      )
    } catch (err) {
      showError(
        err instanceof Error ? err.message : 'Could not assign exception.',
      )
    }
  }

  async function onInspect(exceptionId: string) {
    setInspectBusy(exceptionId)
    try {
      await startInspect(exceptionId)
      const row = rows.find((r) => r.id === exceptionId)
      const t = trailers.find((x) => x.id === row?.trailerId)
      const pb = row ? getPlaybook(row.playbook) : null
      success(
        t
          ? `${t.number} · inspecting${pb?.setQaHoldOnInspect ? ' · QA hold set' : ''}`
          : 'Inspection started.',
      )
    } catch (err) {
      showError(
        err instanceof Error ? err.message : 'Could not start inspection.',
      )
    } finally {
      setInspectBusy(null)
    }
  }

  async function confirmResolve() {
    if (!resolveId) return
    setResolveBusy(true)
    try {
      await resolveException(
        resolveId,
        note,
        resolveFiles.map((item) =>
          item.category ? `${item.file.name} (${item.category})` : item.file.name,
        ),
      )
      const row = rows.find((r) => r.id === resolveId)
      const t = trailers.find((x) => x.id === row?.trailerId)
      success(
        t
          ? `${t.number} resolved · resume operations`
          : 'Exception resolved · resume operations',
      )
      setResolveId(null)
      setResolveSessionKey((prev) => prev + 1)
      resetResolveForm()
    } catch {
      showError('Could not resolve exception.')
    } finally {
      setResolveBusy(false)
    }
  }

  function handleResolveFiles(nextFiles: File[] | FileList | null) {
    const files = nextFiles ? Array.from(nextFiles) : []
    if (!files.length) return
    setResolveFiles((prev) => {
      const merged = [...prev]
      for (const file of files) {
        const exists = merged.some(
          (item) =>
            item.file.name === file.name &&
            item.file.size === file.size &&
            item.file.lastModified === file.lastModified,
        )
        if (!exists) {
          merged.push({
            id: `${file.name}-${file.size}-${file.lastModified}`,
            file,
            category: '',
          })
        }
      }
      return merged
    })
  }

  function removeResolveFile(index: number) {
    setResolveFiles((prev) => prev.filter((_, i) => i !== index))
  }

  function setResolveFileCategory(index: number, category: string) {
    setResolveFiles((prev) =>
      prev.map((item, i) => (i === index ? { ...item, category } : item)),
    )
  }

  return (
    <div className="page-enter">
      <div className="page-head">
        <div>
          <h1>Exceptions</h1>
          <p>
            Assign, inspect, and resolve exceptions from TracKing (excursion,
            warming, reefer alarm, low fuel, no signal). Apply a QA hold when
            product is at risk.
          </p>
        </div>
        <div className="meta-chip">
          {tableRows.length} showing · {openCount} open
        </div>
      </div>

      <div className="panel table-wrap table-wrap-filters">
        <TableResetFilters
          active={filtersAreActive([
            trailerFilter,
            exceptionFilter,
            assigneeFilter,
            statusFilter,
          ])}
          onReset={() => {
            setTrailerFilter('all')
            setExceptionFilter('all')
            setAssigneeFilter('all')
            setStatusFilter('all')
          }}
        />
        <table>
          <thead>
            <tr>
              <th>
                <ColumnFilterHeader
                  label="Trailer"
                  value={trailerFilter}
                  options={trailerOptions}
                  onChange={setTrailerFilter}
                  searchable
                  searchPlaceholder="Search trailer…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Exception"
                  value={exceptionFilter}
                  options={exceptionOptions}
                  onChange={setExceptionFilter}
                  allLabel="All reasons"
                  searchable
                  searchPlaceholder="Search reason…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Assigned"
                  value={assigneeFilter}
                  options={assigneeOptions}
                  onChange={setAssigneeFilter}
                  allLabel="All users"
                  searchable
                  searchPlaceholder="Search user…"
                />
              </th>
              <th>
                <ColumnFilterHeader
                  label="Status"
                  value={statusFilter}
                  options={statusOptions}
                  onChange={setStatusFilter}
                  allLabel="All statuses"
                />
              </th>
              <th>
                <PlainHeader>Actions</PlainHeader>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedItems.map(({ row, trailer }) => {
              const resolved = row.status === 'resolved'
              const pb = getPlaybook(row.playbook)
              const canInspect =
                !resolved &&
                (row.status === 'assigned' || row.status === 'open')
              const canResolve = !resolved
              return (
                <tr key={row.id}>
                  <td>
                    <button
                      type="button"
                      className="linkish"
                      onClick={() => navigate(`/trailer/${trailer.id}`)}
                    >
                      <div className="trailer-cell">
                        <span className="trailer-id">{trailer.number}</span>
                        <span className="trailer-meta">
                          <OwnBadge ownership={trailer.ownership} /> ·{' '}
                          {trailer.carrier} ·{' '}
                          {trailerLocationLabel(trailer)} ·{' '}
                          {formatTemp(trailer.actual)}
                          {row.reason.startsWith('Low fuel') &&
                          trailer.fuelPct != null
                            ? ` · Fuel ${trailer.fuelPct}%`
                            : ''}
                        </span>
                      </div>
                    </button>
                  </td>
                  <td>
                    <div className="trailer-cell">
                      <span>
                        <span className={`priority ${row.severity}`} />{' '}
                        {row.reason}
                        {trailer.reeferAlarm && !row.reason.includes('Reefer')
                          ? ' · Reefer alarm'
                          : ''}
                      </span>
                      <span className="trailer-meta">
                        {pb.title} · SLA {row.slaMin}m ·{' '}
                        <StatusBadge status={trailer.tempStatus} />
                        {deriveTelemetrySource(trailer) === 'thermo_king' ? (
                          <>
                            {' '}
                            <TelemetrySourceBadge
                              source={deriveTelemetrySource(trailer)}
                              compact
                            />
                          </>
                        ) : null}
                      </span>
                      <PlaybookStepper current={row.playbookStep} />
                    </div>
                  </td>
                  <td>
                    {resolved ? (
                      <span className="trailer-meta">
                        {row.assignee ?? '—'}
                      </span>
                    ) : (
                      <UiSelect
                        variant="compact"
                        value={row.assigneeId ?? ''}
                        placeholder="Unassigned"
                        aria-label={`Assign ${trailer.number}`}
                        options={[
                          { value: '', label: 'Unassigned' },
                          ...assignableUsers.map((u) => ({
                            value: u.id,
                            label: `${u.name} · ${ROLE_META[u.role].label}${
                              user?.id === u.id ? ' (you)' : ''
                            }`,
                          })),
                        ]}
                        onChange={(v) => onAssign(row.id, v)}
                      />
                    )}
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(row.status)}`}>
                      {statusLabel(row.status)}
                    </span>
                    {resolved && row.note ? (
                      <div className="trailer-meta" style={{ marginTop: 4 }}>
                        {row.note}
                      </div>
                    ) : null}
                    {resolved && row.attachments.length ? (
                      <div className="trailer-meta" style={{ marginTop: 4 }}>
                        Attachments: {row.attachments.join(', ')}
                      </div>
                    ) : null}
                  </td>
                  <td>
                    <div className="btn-row">
                      {canInspect ? (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={inspectBusy === row.id}
                          onClick={() => void onInspect(row.id)}
                        >
                          {inspectBusy === row.id ? '…' : 'Inspect'}
                        </button>
                      ) : null}
                      {canResolve ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            openResolveModal(row.id)
                          }}
                        >
                          Resolve
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => navigate(`/trailer/${trailer.id}`)}
                      >
                        Details
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!tableRows.length ? (
              <tr>
                <td colSpan={5} className="empty">
                  No exceptions match the column filters.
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
            trailerFilter,
            exceptionFilter,
            assigneeFilter,
            statusFilter,
          ])}
        />
      </div>

      {resolveId && resolveTrailer && resolveRow && resolvePlaybook ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeResolveModal}
        >
          <div
            key={`${resolveId}-${resolveSessionKey}`}
            className="modal-panel modal-panel-sm resolve-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resolve-exception-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head resolve-modal-head">
              <div className="resolve-modal-head-main">
                <div className="resolve-modal-head-icon" aria-hidden>
                  <MaterialIcon name="sensors_off" size={24} />
                </div>
                <div>
                  <div className="eyebrow">{resolveHeadline(resolveRow.reason)}</div>
                  <h2 id="resolve-exception-title">{resolveTrailer.number}</h2>
                  <p className="resolve-modal-subtitle">
                    {resolveRow.reason}
                    {resolveRow.assignee ? ` · ${resolveRow.assignee}` : ''}
                  </p>
                </div>
              </div>
              <ModalCloseBtn onClick={closeResolveModal} />
            </div>
            <div className="modal-body">
              <PlaybookStepper current={resolveRow.playbookStep} />
              <div className="resolve-playbook-banner">
                <div className="resolve-playbook-copy">
                  <span className="resolve-playbook-icon" aria-hidden>
                    <MaterialIcon name="info" size={18} />
                  </span>
                  <span>{resolvePlaybook.resumeHint}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost resolve-playbook-action"
                  onClick={() => navigate(`/trailer/${resolveTrailer.id}`)}
                >
                  View device details
                  <MaterialIcon name="chevron_right" size={18} />
                </button>
              </div>
              <label className="field">
                <span>Resolution notes</span>
                <div className="resolve-notes-wrap">
                  <textarea
                    className="search resolve-notes-input"
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 500))}
                    placeholder="Add notes about the action taken..."
                    autoFocus
                    disabled={resolveBusy}
                    rows={4}
                    maxLength={500}
                  />
                  <span className="resolve-notes-count">{note.length}/500</span>
                </div>
              </label>
              <div className="field">
                <span>Attachments</span>
                <input
                  id={resolveFileInputId}
                  ref={resolveFileInputRef}
                  type="file"
                  className="resolve-upload-input"
                  accept={RESOLVE_FILE_ACCEPT}
                  multiple
                  disabled={resolveBusy}
                  onChange={(e) => {
                    handleResolveFiles(
                      e.currentTarget.files ? Array.from(e.currentTarget.files) : [],
                    )
                    e.currentTarget.value = ''
                  }}
                />
                <div
                  className={`resolve-upload-box${
                    resolveDragActive ? ' is-drag-active' : ''
                  }`}
                  role="button"
                  tabIndex={resolveBusy ? -1 : 0}
                  aria-disabled={resolveBusy}
                  onClick={openResolveFilePicker}
                  onKeyDown={(e) => {
                    if (resolveBusy) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      openResolveFilePicker()
                    }
                  }}
                  onDragEnter={(e) => {
                    e.preventDefault()
                    setResolveDragActive(true)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setResolveDragActive(true)
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault()
                    setResolveDragActive(false)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setResolveDragActive(false)
                    handleResolveFiles(e.dataTransfer.files)
                  }}
                >
                  <span className="resolve-upload-icon" aria-hidden>
                    <MaterialIcon name="cloud_upload" size={22} />
                  </span>
                  <strong>
                    Drag and drop files here or{' '}
                    <button
                      type="button"
                      className="resolve-upload-browse"
                      disabled={resolveBusy}
                      onClick={(e) => {
                        e.stopPropagation()
                        openResolveFilePicker()
                      }}
                    >
                      Browse
                    </button>
                  </strong>
                  <span className="field-hint">
                    Supported formats: PDF, images, Word, Excel, CSV, TXT
                  </span>
                  <span className="resolve-upload-count">
                    {resolveFiles.length
                      ? `${resolveFiles.length} file${
                          resolveFiles.length === 1 ? '' : 's'
                        } selected`
                      : 'Max file size: 25 MB'}
                  </span>
                </div>
              </div>
              {resolveFiles.length ? (
                <div className="resolve-upload-list">
                  <div className="resolve-upload-list-title">
                    Selected files ({resolveFiles.length})
                  </div>
                  {resolveFiles.map((item, index) => (
                    <div key={item.id} className="resolve-upload-item">
                      <div className="resolve-upload-file">
                        <span className="resolve-upload-file-icon" aria-hidden>
                          <MaterialIcon name="description" size={22} />
                        </span>
                        <div className="resolve-upload-file-copy">
                          <strong>{item.file.name}</strong>
                          <span>
                            {formatFileDate(item.file.lastModified)} ·{' '}
                            {formatFileSize(item.file.size)}
                          </span>
                          <em>
                            <MaterialIcon name="check_circle" size={16} />
                            Ready
                          </em>
                        </div>
                      </div>
                      <div className="resolve-upload-file-category">
                        <UiSelect
                          variant="compact"
                          value={item.category}
                          placeholder="Choose category"
                          options={resolveFileCategoryOptions}
                          onChange={(value) =>
                            setResolveFileCategory(index, value)
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="resolve-upload-remove"
                        disabled={resolveBusy}
                        onClick={() => removeResolveFile(index)}
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <MaterialIcon name="close" size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="modal-actions resolve-modal-actions">
              <div className="resolve-tip">
                <span className="resolve-tip-icon" aria-hidden>
                  <MaterialIcon name="lightbulb" size={18} />
                </span>
                <div>
                  <strong>Tip</strong>
                  <span>Adding notes and attachments helps your team resolve faster.</span>
                </div>
              </div>
              <div className="resolve-modal-buttons">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={resolveBusy}
                  onClick={closeResolveModal}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={resolveBusy}
                  onClick={() => void confirmResolve()}
                >
                  {resolveBusy ? 'Saving…' : 'Resolve & resume'}
                  {!resolveBusy ? (
                    <MaterialIcon name="chevron_right" size={18} />
                  ) : null}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
