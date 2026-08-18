import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  MVP_TRAILER_STATUSES,
  REEFER_BRAND_META,
  TRAILER_LENGTH_PRESETS,
  TRAILER_TYPE_META,
  lengthToPreset,
  mvpYardStatus,
  deriveTelemetrySource,
  defaultOemUnitId,
  defaultSetpointTarget,
  nextSmartYardTrailerNumber,
  type AddTrailerInput,
  type Ownership,
  type ReeferBrand,
  type TelemetrySource,
  type TempStatus,
  type Trailer,
  type TrailerLengthFt,
  type TrailerLengthPreset,
  type TrailerRecordStatus,
  type TrailerStatus,
  type TrailerType,
} from '../data/trailers'
import { ModalCloseBtn } from './ActionIcons'
import { SetpointRangeSlider } from './SetpointRangeSlider'
import { useSnackbar } from './Snackbar'
import { UiSelect } from './UiSelect'
import { useYard } from '../yard/YardContext'
import { useSmartYard } from '../smart/SmartYardContext'
import {
  ALL_SMART_CAPABILITIES,
  CAPABILITY_META,
  LIFECYCLE_META,
  type UnifiedSmartDevice,
} from '../data/smartEnterprise'

const yardStatuses: TrailerStatus[] = MVP_TRAILER_STATUSES
const tempStatuses: TempStatus[] = ['ok', 'warn', 'critical', 'offline', 'na']

function defaultSourceForForm(
  brand: ReeferBrand,
  tel: boolean,
): TelemetrySource {
  if (!tel || brand !== 'thermo_king') return 'manual'
  return 'thermo_king'
}

function canMapSmartDevice(d: UnifiedSmartDevice, trailerNumber: string) {
  if (d.lifecycle === 'lost' || d.lifecycle === 'retired') return false
  if (d.lifecycle === 'maintenance' && d.assignedTrailer !== trailerNumber)
    return false
  if (d.assignedTrailer && d.assignedTrailer !== trailerNumber) return false
  return true
}

export function TrailerRegisterModal({
  open,
  trailer,
  extraDeviceId,
  onClose,
}: {
  open: boolean
  trailer?: Trailer | null
  extraDeviceId?: string
  onClose: () => void
}) {
  const {
    trailers,
    addTrailer,
    updateTrailer,
    setTrailerStatus,
    selectedYard,
  } = useYard()
  const {
    devices: smartDevices,
    getDevicesForTrailer,
    assignDeviceToTrailer,
    unassignDevice,
  } = useSmartYard()
  const { success, error: showError } = useSnackbar()

  const editingId = trailer?.id ?? null
  const [error, setError] = useState('')
  const [selectedSmartDeviceIds, setSelectedSmartDeviceIds] = useState<string[]>(
    [],
  )

  const [number, setNumber] = useState('')
  const [ownership, setOwnership] = useState<Ownership>('bh')
  const [carrier, setCarrier] = useState("Boar’s Head")
  const [product, setProduct] = useState('Deli meats · chilled')
  const [seal, setSeal] = useState('')
  const [trailerType, setTrailerType] = useState<TrailerType>('reefer')
  const [lengthPreset, setLengthPreset] = useState<TrailerLengthPreset>(53)
  const [lengthOther, setLengthOther] = useState('')
  const [reeferBrand, setReeferBrand] = useState<ReeferBrand>('thermo_king')
  const [telemetrySource, setTelemetrySource] =
    useState<TelemetrySource>('thermo_king')
  const [oemUnitId, setOemUnitId] = useState('')
  const [defaultSetpointMin, setDefaultSetpointMin] = useState('32')
  const [defaultSetpointMax, setDefaultSetpointMax] = useState('36')
  const [homeSite, setHomeSite] = useState(selectedYard.name)
  const [fleetAssetId, setFleetAssetId] = useState('')
  const [masterNotes, setMasterNotes] = useState('')
  const [recordStatus, setRecordStatus] =
    useState<TrailerRecordStatus>('active')
  const [status, setStatus] = useState<TrailerStatus>('Departed')
  const [setpoint, setSetpoint] = useState('34')
  const [actual, setActual] = useState('34.2')
  const [fuelPct, setFuelPct] = useState('70')
  const [telemetry, setTelemetry] = useState(true)
  const [tempStatus, setTempStatus] = useState<TempStatus>('ok')
  const [reeferAlarm, setReeferAlarm] = useState(false)

  const formTrailerNumber = number.trim().toUpperCase()

  useEffect(() => {
    if (!open) return
    setError('')
    if (trailer) {
      setNumber(trailer.number)
      setOwnership(trailer.ownership)
      setCarrier(trailer.carrier)
      setProduct(trailer.product)
      setSeal(trailer.seal)
      setTrailerType(trailer.trailerType)
      setLengthPreset(lengthToPreset(trailer.lengthFt))
      setLengthOther(
        lengthToPreset(trailer.lengthFt) === 'other'
          ? String(trailer.lengthFt)
          : '',
      )
      setReeferBrand(trailer.reeferBrand)
      const source = deriveTelemetrySource(trailer)
      setTelemetrySource(source)
      setOemUnitId(trailer.oemUnitId ?? '')
      setDefaultSetpointMin(
        trailer.defaultSetpointMin == null
          ? ''
          : String(trailer.defaultSetpointMin),
      )
      setDefaultSetpointMax(
        trailer.defaultSetpointMax == null
          ? ''
          : String(trailer.defaultSetpointMax),
      )
      setHomeSite(trailer.homeSite || selectedYard.name)
      setFleetAssetId(trailer.fleetAssetId ?? '')
      setMasterNotes(trailer.masterNotes ?? '')
      setRecordStatus(trailer.recordStatus ?? 'active')
      setStatus(mvpYardStatus(trailer.status))
      setSetpoint(trailer.setpoint == null ? '' : String(trailer.setpoint))
      setActual(trailer.actual == null ? '' : String(trailer.actual))
      setFuelPct(trailer.fuelPct == null ? '' : String(trailer.fuelPct))
      setTelemetry(source === 'thermo_king' && trailer.telemetry)
      setTempStatus(trailer.tempStatus)
      setReeferAlarm(trailer.reeferAlarm)
      const mapped = getDevicesForTrailer(trailer.number).map((d) => d.id)
      if (extraDeviceId && !mapped.includes(extraDeviceId)) {
        mapped.push(extraDeviceId)
      }
      setSelectedSmartDeviceIds(mapped)
      return
    }

    setNumber(nextSmartYardTrailerNumber(trailers, selectedYard.id))
    setOwnership('bh')
    setCarrier("Boar’s Head")
    setProduct('Deli meats · chilled')
    setSeal('')
    setTrailerType('reefer')
    setLengthPreset(53)
    setLengthOther('')
    setReeferBrand('thermo_king')
    setTelemetrySource('thermo_king')
    setOemUnitId('')
    setDefaultSetpointMin('32')
    setDefaultSetpointMax('36')
    setHomeSite(selectedYard.name)
    setFleetAssetId('')
    setMasterNotes('')
    setRecordStatus('active')
    setStatus('Departed')
    setSetpoint('34')
    setActual('34.2')
    setFuelPct('70')
    setTelemetry(true)
    setTempStatus('ok')
    setReeferAlarm(false)
    setSelectedSmartDeviceIds([])
  }, [open, trailer, extraDeviceId, trailers, getDevicesForTrailer, selectedYard.name])

  const mappableSmartDevices = useMemo(
    () =>
      smartDevices
        .filter((d) => canMapSmartDevice(d, formTrailerNumber))
        .sort((a, b) => a.id.localeCompare(b.id)),
    [smartDevices, formTrailerNumber],
  )

  function handleOwnership(next: Ownership) {
    setOwnership(next)
    if (next === 'bh') {
      setCarrier("Boar’s Head")
      setTelemetry(true)
      setTempStatus('ok')
      setTrailerType('reefer')
      setReeferBrand('thermo_king')
      setTelemetrySource('thermo_king')
      setOemUnitId('')
      setDefaultSetpointMin('32')
      setDefaultSetpointMax('36')
      setSetpoint('34')
    } else {
      setCarrier('Carrier partner')
      setTelemetry(false)
      setTempStatus('na')
      setActual('')
      setSetpoint('')
      setFuelPct('')
      setReeferBrand('none')
      setTelemetrySource('manual')
      setOemUnitId('')
      setDefaultSetpointMin('')
      setDefaultSetpointMax('')
    }
  }

  function handleTrailerType(next: TrailerType) {
    setTrailerType(next)
    if (next === 'dry') {
      setReeferBrand('none')
      setTelemetry(false)
      setTelemetrySource('manual')
      setOemUnitId('')
      setTempStatus('na')
      setDefaultSetpointMin('')
      setDefaultSetpointMax('')
      setSetpoint('')
      setActual('')
      setFuelPct('')
      setReeferAlarm(false)
    } else if (reeferBrand === 'none') {
      const brand = ownership === 'bh' ? 'thermo_king' : 'carrier'
      setReeferBrand(brand)
      setTelemetrySource(defaultSourceForForm(brand, telemetry))
    }
  }

  function handleReeferBrand(next: ReeferBrand) {
    setReeferBrand(next)
    if (next === 'none') {
      setTelemetry(false)
      setTempStatus('na')
      setTelemetrySource('manual')
      setOemUnitId('')
    } else if (next === 'thermo_king') {
      const tel = telemetry || tempStatus === 'na'
      if (!telemetry) {
        setTelemetry(true)
        if (tempStatus === 'na') setTempStatus('ok')
        if (!defaultSetpointMin) setDefaultSetpointMin('32')
        if (!defaultSetpointMax) setDefaultSetpointMax('36')
      }
      const src = defaultSourceForForm(next, tel || true)
      setTelemetrySource(src)
      setOemUnitId(
        defaultOemUnitId({
          number: number.trim() || 'GVP-0000',
          reeferBrand: next,
        }) ?? '',
      )
    } else {
      setTelemetry(false)
      setTempStatus('na')
      setTelemetrySource('manual')
      setOemUnitId('')
    }
  }

  async function syncSmartDeviceMapping(
    trailerNumber: string,
    trailerId: string,
    location: string,
  ) {
    const currentlyMapped = getDevicesForTrailer(trailerNumber)
    const selected = new Set(selectedSmartDeviceIds)

    for (const device of currentlyMapped) {
      if (!selected.has(device.id)) {
        await unassignDevice(device.id)
      }
    }

    for (const deviceId of selectedSmartDeviceIds) {
      if (!currentlyMapped.some((d) => d.id === deviceId)) {
        await assignDeviceToTrailer(
          deviceId,
          trailerNumber,
          trailerId,
          location,
        )
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!number.trim()) {
      setError('Trailer number could not be assigned. Close and try again.')
      return
    }

    const parsedSetpoint = setpoint === '' ? null : Number(setpoint)
    const parsedDefaultMin =
      defaultSetpointMin === '' ? null : Number(defaultSetpointMin)
    const parsedDefaultMax =
      defaultSetpointMax === '' ? null : Number(defaultSetpointMax)
    const parsedActual = actual === '' ? null : Number(actual)
    const parsedFuel = fuelPct === '' ? null : Number(fuelPct)

    if (parsedSetpoint != null && Number.isNaN(parsedSetpoint)) {
      setError('Setpoint must be a number.')
      return
    }
    if (parsedDefaultMin != null && Number.isNaN(parsedDefaultMin)) {
      setError('Default setpoint min must be a number.')
      return
    }
    if (parsedDefaultMax != null && Number.isNaN(parsedDefaultMax)) {
      setError('Default setpoint max must be a number.')
      return
    }
    if (
      parsedDefaultMin != null &&
      parsedDefaultMax != null &&
      parsedDefaultMin > parsedDefaultMax
    ) {
      setError('Default setpoint min cannot be greater than max.')
      return
    }

    let lengthFt: TrailerLengthFt
    if (lengthPreset === 'other') {
      const custom = Number(lengthOther)
      if (!lengthOther.trim() || Number.isNaN(custom) || custom <= 0) {
        setError('Enter a valid trailer length in feet.')
        return
      }
      lengthFt = custom
    } else {
      lengthFt = lengthPreset
    }

    if (parsedActual != null && Number.isNaN(parsedActual)) {
      setError('Actual temp must be a number.')
      return
    }
    if (parsedFuel != null && Number.isNaN(parsedFuel)) {
      setError('Fuel % must be a number.')
      return
    }

    const nextNumber = number.trim().toUpperCase()
    const resolvedSource: TelemetrySource =
      telemetry &&
      reeferBrand === 'thermo_king' &&
      telemetrySource === 'thermo_king'
        ? 'thermo_king'
        : 'manual'
    const resolvedOemUnit =
      resolvedSource === 'thermo_king'
        ? oemUnitId.trim() ||
          defaultOemUnitId({ number: nextNumber, reeferBrand }) ||
          undefined
        : undefined
    const parsedDefaultSetpoint = defaultSetpointTarget({
      defaultSetpointMin: parsedDefaultMin,
      defaultSetpointMax: parsedDefaultMax,
    })
    const masterPatch = {
      trailerType,
      lengthFt,
      reeferBrand,
      telemetrySource: resolvedSource,
      oemUnitId: resolvedOemUnit,
      oemLastSync:
        resolvedSource === 'thermo_king'
          ? telemetry
            ? '48 sec ago'
            : undefined
          : undefined,
      defaultSetpointMin: parsedDefaultMin,
      defaultSetpointMax: parsedDefaultMax,
      homeSite: homeSite.trim() || selectedYard.name,
      fleetAssetId: fleetAssetId.trim() || undefined,
      masterNotes: masterNotes.trim() || undefined,
    }

    try {
      if (editingId) {
        const existing = trailers.find((t) => t.id === editingId)
        if (!existing) return

        if (status !== existing.status) {
          await setTrailerStatus(editingId, status)
        }

        await updateTrailer(editingId, {
          ownership,
          carrier:
            carrier.trim() ||
            (ownership === 'bh' ? "Boar’s Head" : 'Carrier partner'),
          product: product.trim() || 'General · chilled',
          seal: seal.trim() || existing.seal,
          recordStatus,
          ...masterPatch,
          setpoint: telemetry ? parsedSetpoint ?? parsedDefaultSetpoint : null,
          actual: telemetry ? parsedActual : null,
          fuelPct: telemetry ? parsedFuel : null,
          telemetry,
          tempStatus: telemetry ? tempStatus : 'na',
          reeferAlarm: telemetry ? reeferAlarm : false,
        })

        await syncSmartDeviceMapping(
          existing.number,
          existing.id,
          existing.slot ?? existing.status,
        )
        success(`Trailer ${existing.number} updated.`)
      } else {
        const input: AddTrailerInput = {
          number,
          ownership,
          carrier:
            carrier.trim() ||
            (ownership === 'bh' ? "Boar’s Head" : 'Carrier partner'),
          product,
          seal,
          status: 'Departed',
          recordStatus: 'active',
          ...masterPatch,
          slot: null,
          zone: 'Gate',
          setpoint: telemetry ? parsedSetpoint ?? parsedDefaultSetpoint : null,
          actual: telemetry ? parsedActual : null,
          fuelPct: telemetry ? parsedFuel : null,
          telemetry,
          direction: 'inbound',
          tempStatus: telemetry ? tempStatus : 'na',
          reeferAlarm: telemetry ? reeferAlarm : false,
        }
        const created = await addTrailer(input, { asRegister: true })
        await syncSmartDeviceMapping(
          created.number,
          created.id,
          created.slot ?? created.status,
        )
        success(`Trailer ${created.number} registered.`)
      }
      onClose()
    } catch {
      showError(
        editingId
          ? 'Could not save trailer changes.'
          : 'Could not register trailer.',
      )
    }
  }

  function toggleSmartDevice(deviceId: string) {
    setSelectedSmartDeviceIds((prev) =>
      prev.includes(deviceId)
        ? prev.filter((id) => id !== deviceId)
        : [...prev, deviceId],
    )
  }

  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Fleet register</div>
            <h2>{editingId ? 'Edit trailer' : 'Register trailer'}</h2>
          </div>
          <ModalCloseBtn onClick={onClose} />
        </div>
        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="modal-body">
            {error ? <div className="form-error">{error}</div> : null}

            {!editingId ? (
              <p className="role-info-lead" style={{ marginTop: 0 }}>
                New trailers are registered as Active / off site (Departed).
                Check them in at the Gate when they arrive.
              </p>
            ) : null}

            <div className="form-section">
              <div className="eyebrow">Trailer details</div>
              <div className="form-grid">
                <label className="field">
                  <span>Trailer number</span>
                  <strong className="field-readonly mono">{number}</strong>
                </label>
                <label className="field">
                  <span>Fleet / asset ID</span>
                  <input
                    className="search"
                    value={fleetAssetId}
                    onChange={(e) => setFleetAssetId(e.target.value)}
                    placeholder="ASSET-GVP-5501 (optional)"
                    autoFocus
                  />
                </label>
                <div className="field">
                  <span>Ownership</span>
                  <UiSelect
                    value={ownership}
                    searchable={false}
                    options={[
                      { value: 'bh', label: 'BH-owned' },
                      { value: 'carrier', label: 'Carrier' },
                    ]}
                    onChange={(v) => handleOwnership(v as Ownership)}
                  />
                </div>
                <label className="field">
                  <span>Carrier</span>
                  <input
                    className="search"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                  />
                </label>
                <div className="field">
                  <span>Trailer type</span>
                  <UiSelect
                    value={trailerType}
                    searchable={false}
                    options={(Object.keys(TRAILER_TYPE_META) as TrailerType[]).map(
                      (k) => ({
                        value: k,
                        label: TRAILER_TYPE_META[k],
                      }),
                    )}
                    onChange={(v) => handleTrailerType(v as TrailerType)}
                  />
                </div>
                <div className="field">
                  <span>Length</span>
                  <UiSelect
                    value={String(lengthPreset)}
                    searchable={false}
                    options={[
                      ...TRAILER_LENGTH_PRESETS.map((ft) => ({
                        value: String(ft),
                        label: `${ft}′`,
                      })),
                      { value: 'other', label: 'Other' },
                    ]}
                    onChange={(next) => {
                      if (next === 'other') {
                        setLengthPreset('other')
                        if (!lengthOther) setLengthOther('')
                      } else {
                        setLengthPreset(Number(next) as TrailerLengthPreset)
                        setLengthOther('')
                      }
                    }}
                  />
                </div>
                {lengthPreset === 'other' ? (
                  <label className="field">
                    <span>Custom length (ft)</span>
                    <input
                      className="search"
                      inputMode="decimal"
                      value={lengthOther}
                      onChange={(e) => setLengthOther(e.target.value)}
                      placeholder="e.g. 57"
                    />
                  </label>
                ) : null}
                <div className="field">
                  <span>Reefer brand</span>
                  <UiSelect
                    value={reeferBrand}
                    searchable={false}
                    disabled={trailerType === 'dry'}
                    options={(Object.keys(REEFER_BRAND_META) as ReeferBrand[]).map(
                      (k) => ({
                        value: k,
                        label: REEFER_BRAND_META[k],
                      }),
                    )}
                    onChange={(v) => handleReeferBrand(v as ReeferBrand)}
                  />
                </div>
                {reeferBrand === 'thermo_king' ? (
                  <label className="field">
                    <span>Thermo King unit ID</span>
                    <input
                      className="search"
                      value={oemUnitId}
                      onChange={(e) => setOemUnitId(e.target.value)}
                      placeholder={
                        defaultOemUnitId({
                          number: number.trim() || 'GVP-0000',
                          reeferBrand,
                        }) ?? 'TK-00000'
                      }
                      disabled={trailerType === 'dry'}
                    />
                  </label>
                ) : null}
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <SetpointRangeSlider
                    minValue={
                      defaultSetpointMin === ''
                        ? null
                        : Number(defaultSetpointMin)
                    }
                    maxValue={
                      defaultSetpointMax === ''
                        ? null
                        : Number(defaultSetpointMax)
                    }
                    disabled={trailerType === 'dry' || reeferBrand === 'none'}
                    onChange={(min, max) => {
                      setDefaultSetpointMin(String(min))
                      setDefaultSetpointMax(String(max))
                    }}
                  />
                </div>
                <div className="field">
                  <span>Home site</span>
                  <UiSelect
                    value={homeSite}
                    searchable={false}
                    options={[
                      {
                        value: selectedYard.name,
                        label: selectedYard.name,
                      },
                    ]}
                    onChange={setHomeSite}
                  />
                </div>
                <label className="field">
                  <span>Product profile</span>
                  <input
                    className="search"
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Seal</span>
                  <input
                    className="search"
                    value={seal}
                    onChange={(e) => setSeal(e.target.value)}
                    placeholder="Optional until gate check-in"
                  />
                </label>
                {editingId ? (
                  <>
                    <div className="field">
                      <span>Record status</span>
                      <UiSelect
                        value={recordStatus}
                        searchable={false}
                        options={[
                          { value: 'active', label: 'Active' },
                          { value: 'disabled', label: 'Disabled' },
                        ]}
                        onChange={(v) =>
                          setRecordStatus(v as TrailerRecordStatus)
                        }
                      />
                    </div>
                    <div className="field">
                      <span>Yard status</span>
                      <UiSelect
                        value={status}
                        searchable={false}
                        options={yardStatuses.map((s) => ({
                          value: s,
                          label: s,
                        }))}
                        onChange={(v) => setStatus(v as TrailerStatus)}
                      />
                    </div>
                  </>
                ) : null}
              </div>
              <label className="field" style={{ marginTop: '0.75rem' }}>
                <span>Master notes</span>
                <textarea
                  className="search"
                  value={masterNotes}
                  onChange={(e) => setMasterNotes(e.target.value)}
                  placeholder="Fleet notes for this asset…"
                  rows={3}
                  style={{ resize: 'vertical', minHeight: '4.5rem' }}
                />
              </label>
            </div>

            <div className="form-section">
              <div className="eyebrow">Cold chain</div>
              <div className="field">
                <span>Telemetry source</span>
                <UiSelect
                  value={
                    telemetrySource === 'thermo_king' &&
                    reeferBrand === 'thermo_king'
                      ? 'thermo_king'
                      : 'manual'
                  }
                  searchable={false}
                  disabled={trailerType === 'dry' || reeferBrand === 'none'}
                  options={[
                    ...(reeferBrand === 'thermo_king'
                      ? [
                          {
                            value: 'thermo_king',
                            label: 'Thermo King TracKing',
                          },
                        ]
                      : []),
                    { value: 'manual', label: 'Manual only' },
                  ]}
                  onChange={(v) => {
                    const next = v as TelemetrySource
                    setTelemetrySource(next)
                    setTelemetry(next !== 'manual')
                    if (next === 'manual') {
                      setTempStatus('na')
                      setReeferAlarm(false)
                    } else if (tempStatus === 'na') {
                      setTempStatus('ok')
                    }
                  }}
                />
              </div>
              {reeferBrand === 'thermo_king' ? (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={telemetry}
                    onChange={(e) => {
                      const on = e.target.checked
                      setTelemetry(on)
                      setTelemetrySource(
                        on
                          ? defaultSourceForForm(reeferBrand, true)
                          : 'manual',
                      )
                      if (!on) {
                        setTempStatus('na')
                        setReeferAlarm(false)
                      } else if (tempStatus === 'na') {
                        setTempStatus('ok')
                      }
                    }}
                    disabled={trailerType === 'dry'}
                  />
                  <span>Connected to Thermo King TracKing</span>
                </label>
              ) : null}
              {editingId ? (
                <>
                  <div className="form-grid">
                    <label className="field">
                      <span>Current setpoint °F</span>
                      <input
                        className="search"
                        value={setpoint}
                        onChange={(e) => setSetpoint(e.target.value)}
                        disabled={!telemetry}
                      />
                    </label>
                    <label className="field">
                      <span>Actual °F</span>
                      <input
                        className="search"
                        value={actual}
                        onChange={(e) => setActual(e.target.value)}
                        disabled={!telemetry}
                      />
                    </label>
                    <label className="field">
                      <span>Fuel %</span>
                      <input
                        className="search"
                        value={fuelPct}
                        onChange={(e) => setFuelPct(e.target.value)}
                        disabled={!telemetry}
                      />
                    </label>
                    <div className="field">
                      <span>Temp status</span>
                      <UiSelect
                        value={tempStatus}
                        searchable={false}
                        disabled={!telemetry}
                        options={tempStatuses.map((s) => ({
                          value: s,
                          label: s,
                        }))}
                        onChange={(v) => setTempStatus(v as TempStatus)}
                      />
                    </div>
                  </div>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={reeferAlarm}
                      onChange={(e) => setReeferAlarm(e.target.checked)}
                      disabled={!telemetry}
                    />
                    <span>Reefer alarm active</span>
                  </label>
                </>
              ) : (
                <p className="trailer-meta" style={{ margin: '0.5rem 0 0' }}>
                  Visit temps and alarms are set at gate check-in / while on
                  site. Default setpoint range is saved on the master record
                  above.
                </p>
              )}
            </div>

            <div className="form-section">
              <div className="eyebrow">Device mapping</div>
              <p className="role-info-lead" style={{ marginTop: 0 }}>
                Map one or more Trailer Devices from inventory. Features on
                this trailer enable for the combined capabilities of selected
                devices. Only unassigned (or currently mapped) units are
                listed.
              </p>
              <div className="device-map-list">
                {mappableSmartDevices.map((d) => (
                  <label key={d.id} className="check-row device-map-row">
                    <input
                      type="checkbox"
                      checked={selectedSmartDeviceIds.includes(d.id)}
                      onChange={() => toggleSmartDevice(d.id)}
                    />
                    <span>
                      <strong>{d.id}</strong>
                      <span className="trailer-meta">
                        {d.deviceType}
                        {d.hardwareModel ? ` · ${d.hardwareModel}` : ''} ·{' '}
                        {LIFECYCLE_META[d.lifecycle]} · {d.connectivity}
                        {d.batteryPct != null ? ` · ${d.batteryPct}%` : ''}
                        {d.assignedTrailer === formTrailerNumber
                          ? ' · currently mapped'
                          : ' · available'}
                      </span>
                      <ul className="capability-checklist device-map-caps">
                        {ALL_SMART_CAPABILITIES.map((cap) => {
                          const on = d.capabilities.includes(cap)
                          return (
                            <li
                              key={cap}
                              className={on ? 'cap-on' : 'cap-off'}
                            >
                              <span aria-hidden="true">
                                {on ? '✔' : '✖'}
                              </span>
                              {CAPABILITY_META[cap].label}
                            </li>
                          )
                        })}
                      </ul>
                    </span>
                  </label>
                ))}
                {selectedSmartDeviceIds.length ? (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => setSelectedSmartDeviceIds([])}
                  >
                    Clear selected devices
                  </button>
                ) : null}
                {!mappableSmartDevices.length ? (
                  <div className="empty">
                    No available trailer devices — register units in Trailer
                    Devices first.
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editingId ? 'Save trailer' : 'Register trailer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
