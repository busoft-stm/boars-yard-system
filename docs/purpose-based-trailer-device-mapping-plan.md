# Plan: Purpose-Based Trailer Device Mapping

**Status:** Planned — implement later  
**Product:** Boar’s Head Smart Yard mock (`yard-temp-mock`)  
**Related:** Trailer Register / Edit — Device mapping (multi-select already shipped)

---

## 1. Goal

Map trailer devices by **operational purpose**, not only by free-form multi-select.

Example:

| Purpose | Typical capability | Where it is used |
|---|---|---|
| Gate entry / exit ID | RFID | Gate check-in / exit |
| Slot presence | BLE (and/or RFID) | Yard map / slot association |
| Cold-chain temperature | Temperature | Temperature board, exceptions |
| Fuel monitoring | Fuel | Fuel visibility, low-fuel alerts |
| Location / geofence | GPS | Movements, geofencing |
| Telemetry backhaul | LTE/5G | Real-time device communication |

Operators should be able to answer: *“Which device is for gate? Which is for temperature?”*

---

## 2. Why

- Aligns with client priority: **temperature first**, then walks, visibility, alerts, slots, fuel.
- Supports mixed fleet where some trailers have **no IoT** — leave Temp/Fuel purposes empty → “manual verify.”
- Makes multi-device mapping meaningful (RFID + temp modem on same trailer).
- Clearer demo narrative for Ops / QA / Gate.
- Matches existing capability model in `smartEnterprise.ts` (`CAPABILITY_META` already describes purpose/features).

---

## 3. Current state

- Device features are driven by **`capabilities`** (`rfid`, `gps`, `ble`, `temperature`, `fuel`, `lte`), not by hardware class alone.
- Register/Edit trailer supports **multi-select** of Trailer Devices.
- Sync assigns/unassigns selected devices to the trailer number.
- Trailer list shows mapped device IDs.
- Yard **infrastructure** (gate readers, BLE anchors, gateways) is separate from on-trailer devices.
- `getDevicesForTrailer()` returns all devices assigned to a trailer.

**Gap:** Selection is free-form. There is no explicit purpose/role binding in the UI or data model.

---

## 4. Proposed model

### 4.1 Device purposes (roles)

Introduce explicit purposes for on-trailer mapping:

| Purpose ID | Label | Required capability | Notes |
|---|---|---|---|
| `gate_id` | Gate entry / exit | `rfid` | Trailer-side ID tag; gate **readers** remain infrastructure |
| `slot_presence` | Slot presence | `ble` (preferred) or `rfid` | Complements yard anchors |
| `temperature` | Cold chain | `temperature` | Foundation priority |
| `fuel` | Fuel | `fuel` | Secondary to temp |
| `location` | Location / GPS | `gps` | Optional |
| `backhaul` | Connectivity | `lte` | Often bundled on same physical unit |

Rules:

- A purpose may be **empty** (manual / not instrumented).
- A device may fulfill **one or more** purposes if it has the capabilities (e.g. unified unit → temp + fuel + GPS + RFID).
- Prefer: only allow assigning a device to a purpose if it includes the required capability.
- Optional: one primary device per purpose; or allow multiple for redundancy (decide at implementation).

### 4.2 Trailer ↔ purpose ↔ device

Conceptual mapping on trailer:

```text
Trailer BH-4412
  gate_id        → RFID-001
  temperature    → MODEM-014
  fuel           → MODEM-014   (same physical device OK)
  slot_presence  → (none)
  location       → GPS-003
```

Persistence options (choose one at implementation):

1. **Lightweight:** derive purposes from assigned devices’ capabilities (no new fields; UI groups by purpose).
2. **Explicit:** store `purposeAssignments: { gate_id?: deviceId[], temperature?: deviceId[], ... }` on trailer or in smart context meta.
3. **Hybrid:** auto-suggest from capabilities; allow operator override/explicit primary per purpose.

Recommendation for mock: **Hybrid** — auto-fill purposes from capabilities when mapping devices; allow clear/override in UI.

---

## 5. UX changes (Register / Edit trailer)

### 5.1 Device mapping section

Replace or enhance flat checkbox list with **purpose groups**:

1. Purpose header (e.g. “Gate entry / exit”)
2. Short description (from `CAPABILITY_META.feature`)
3. Device picker filtered to devices with required capability (available or currently mapped)
4. Status: Mapped / Not instrumented (manual)
5. Keep multi-select within a purpose if needed, or single-select per purpose (TBD)

### 5.2 Trailer list / detail

- Show purpose chips: `Gate · Temp · Fuel` with device IDs or “Manual”
- Trailer detail: purpose table (Purpose | Device | Capability | Last update)

### 5.3 Empty / no-IoT story

If temperature purpose empty:

- Temp board: “No telemetry — manual verify”
- Priority walk includes trailer for manual check
- Aligns with client reality (no telematics installed today)

---

## 6. Infrastructure vs trailer devices

Do **not** conflate:

| Layer | Examples | Mapping |
|---|---|---|
| On-trailer | RFID tag, reefer modem, GPS tracker | Mapped to trailer + purpose |
| Yard infrastructure | Gate RFID reader, BLE anchor, IoT gateway | Mapped to gate lane / zone / slot |

Gate entry purpose on a trailer = trailer RFID identity.  
Actual gate scan still needs site **gate_reader** infrastructure (already in infra model).

Document this split in UI helper text.

---

## 7. Workflow impact (later wiring)

| Workflow | Purpose used |
|---|---|
| Gate check-in | `gate_id` (RFID) |
| Assign parking / map | `slot_presence` (BLE) |
| Temperature board / exceptions | `temperature` |
| Fuel alerts | `fuel` |
| Geofence / movements | `location` |
| Live sync freshness | `backhaul` |

Phase 1 implementation can be **UI + mapping storage only**.  
Phase 2 can enforce purpose checks in gate/temp/exception logic.

---

## 8. Implementation phases

### Phase A — Plan / data (this doc)

- Agree purpose list and required capabilities
- Agree single vs multi device per purpose
- Agree persistence approach (derived vs explicit)

### Phase B — UI (Register / Edit)

- Purpose-grouped device mapping
- Filter devices by required capability
- Show “Manual / not instrumented” when empty
- Update trailer table/detail display

### Phase C — Behavior

- Gate prefers `gate_id` device
- Cold chain prefers `temperature` device
- Walk/exceptions treat missing temp purpose as manual
- Optional validation messages on save

### Phase D — Demo polish

- Seed trailers with purpose examples (BH with temp+RFID; carrier with none)
- Demo script update: purpose-based mapping walkthrough

---

## 9. Out of scope (for this plan)

- Live OEM Thermo King / Carrier APIs
- Real OTM sync of device catalog
- Physical hardware install guides
- Changing base hosting / deploy docs

---

## 10. Open decisions

1. One device per purpose, or multiple?
2. Can one physical device fill multiple purposes? (**Recommend yes**)
3. Persist explicit purpose map, or derive from capabilities only?
4. Should Gate Check-In also show purpose-based device pickers?
5. Rename sidebar “Trailer Devices” inventory columns to show primary purpose?

---

## 11. Success criteria

- Operator can map devices by purpose in Register/Edit trailer
- Trailer without temp device clearly shows manual cold-chain path
- RFID/gate purpose is distinct from temperature purpose in UI
- Demo can explain Groveport pilot: instrument purposes selectively, not “all or nothing IoT”

---

## 12. References

- `src/data/smartEnterprise.ts` — `SmartCapability`, `CAPABILITY_META`
- `src/pages/TrailersPage.tsx` — Register/Edit device mapping (multi-select)
- `src/smart/SmartYardContext.tsx` — `getDevicesForTrailer`, assign/unassign
- Client feedback: no telematics today; temperature is foundation; Groveport pilot
