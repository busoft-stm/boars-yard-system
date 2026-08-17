# Smart Yard — Page Guide

What each page is for, who uses it, and how to open it.

**Product:** Boar’s Head Smart Yard mock (`yard-temp-mock`)  
**Login (demo):** `alex.rivera@boarshead.com` / `yard-demo`

---

## How navigation works

| Location | Pages |
|----------|--------|
| **Left sidebar** | Dashboard, Users*, Yards, Docks, Trailers, Trailer Devices, Infrastructure, Gates, Cold Chain, Integrations*, Analytics |
| **Top header** | Exceptions, Movements, Mobile |
| **Hidden from nav** | Reports, Insights, Architecture (open by URL) |
| **Admin only (*)** | Users, Integrations |

\* Admin-only in the sidebar.

---

## Complete yard flow covered in this app

End-to-end visit: **register → gate in → park → monitor → dock (optional) → stage → gate out**.

Cold chain, exceptions, devices, and infrastructure run **in parallel** while the trailer is on site.

```mermaid
flowchart LR
  R[Register] --> CI[Gate check-in]
  CI --> D[Map trailer device]
  D --> P[Park in yard]
  P --> OP{Dock needed?}
  OP -->|Yes| DK[Ready → At dock]
  DK --> ST[Outbound staged]
  OP -->|No| ST
  ST --> CO[Gate exit]
  CO --> OS[Off site / Departed]

  P -.-> M[Cold Chain + Exceptions]
  DK -.-> M
  ST -.-> M
```

### Visit statuses (primary lifecycle)

| Status | Meaning |
|--------|---------|
| **Departed** | Off site — eligible for check-in |
| **Gate arrived** | Just checked in at the gate |
| **In yard** | Parked in a slot / zone |
| **Ready to dock** | Queued for a dock door |
| **At dock** | At a door (loading / unloading / QA) |
| **Outbound staged** | Ready to leave; waiting for gate exit |
| **QA hold / Yard hold** | Overlay on top of In yard / Ready / At dock (not a separate “place”) |

### Step-by-step flow + pages

| # | Step | What happens | Status | Page(s) | Who |
|---|------|--------------|--------|---------|-----|
| 1 | **Register** | Create trailer master: type, reefer brand, Thermo King / Lynx unit ID, setpoint range, home site | Departed | **Trailers** | Admin / Ops |
| 2 | **OTM sync** | Pull identity / appointment context (demo) | — | **Trailers**, **Integrations** | Admin / Ops |
| 3 | **Gate check-in** | Seal, lane, optional temp; start visit | Gate arrived | **Gates** | Gate clerk |
| 4 | **Map device** | Assign USD trailer device; capabilities turn on RFID / GPS / BLE / temp / fuel | — | **Gates**, **Trailer Devices** | Gate / Ops |
| 5 | **Park** | Assign parking slot (manual or BLE-assisted) | In yard | **Yards**, **Gates**, **Trailers** | Yard ops |
| 6 | **Monitor (parallel)** | Temp / fuel from TracKing or device; dwell; GPS / geofence; infra events | (any on-site) | **Cold Chain**, **Exceptions**, **Dashboard**, **Mobile** | QA / Lead |
| 7 | **OEM sync** | Refresh Thermo King / Carrier feed (demo) | — | **Cold Chain**, **Integrations** | Admin / QA |
| 8a | **Dock path** | Ready to dock → assign door → At dock → load/unload → QA verify | Ready → At dock | **Docks**, **Trailer detail** | Yard / Dock / QA |
| 8b | **Yard-only path** | Skip dock when visit does not need a door | In yard → staged | **Trailer detail**, **Yards** | Yard ops |
| 9 | **Holds (if needed)** | QA or yard hold overlay while issue is open | Hold overlay | **Exceptions**, **Trailers** | QA / Ops |
| 10 | **Stage outbound** | Unlock dock or stage from yard | Outbound staged | **Docks**, **Yards**, **Trailer detail** | Yard ops |
| 11 | **Recover device** | Unmap / recover USD unit at gate; charge or maintenance | — | **Gates**, **Trailer Devices** | Gate / Ops |
| 12 | **Gate exit** | Outbound lane; visit complete | Departed | **Gates** | Gate clerk |
| 13 | **After visit** | Movement history, reports, analytics | Departed | **Movements**, **Reports**, **Analytics** | Lead / Admin |

### Parallel loops (while on site)

These are not separate “steps” — they run continuously:

| Loop | Trigger | Pages |
|------|---------|--------|
| **Cold chain** | Temp out of range, reefer alarm, low fuel (TracKing / Lynx / device) | Cold Chain → Trailer detail → Exceptions |
| **Exceptions** | Rules create a task with SLA + playbook | Exceptions → assign QA/Ops → resolve / clear hold |
| **Infrastructure** | RFID gate read, BLE slot, dock sensor, gateway health | Infrastructure map + alerts |
| **Geofence** | Trailer / device leaves yard | Dashboard / Gates recovery |
| **Field check** | Exception-driven walk | Mobile scan / inspect / alerts |

### Data sources in the flow

| Source | Role in the visit |
|--------|-------------------|
| **OTM** | Trailer identity, carrier, appointments (SoR for shipment) |
| **Thermo King TracKing** | BH reefer setpoint / actual / fuel / alarms |
| **Carrier Lynx** | Carrier reefer telematics (demo may show degraded) |
| **Trailer Devices (USD)** | Gate ID, GPS, BLE slot, optional temp/fuel, LTE |
| **Yard Infrastructure** | Fixed readers, anchors, gateways, dock sensors |
| **Smart Yard** | Status, slots, docks, exceptions, dwell — extends OTM; does not replace it |

### Happy path (happy visit)

1. Register BH reefer on **Trailers** (Thermo King + setpoint range + device mapping ready).  
2. **Gates** → check in → assign device → assign slot → **In yard**.  
3. **Cold Chain** stays green (TracKing OK).  
4. **Docks** → Ready → At dock → complete work → **Outbound staged**.  
5. Recover device → **Gates** exit → **Departed**.  
6. Review on **Movements** / **Dashboard**.

### Exception path (demo: BH-4412)

1. Trailer is **In yard** with temp excursion + reefer alarm (TracKing).  
2. **Cold Chain** shows critical; open trailer → OEM feed.  
3. **Exceptions** creates task · TracKing → assign to QA.  
4. Optional **QA hold** until resolved.  
5. After clear → resume dock / stage / exit as above.

### Roles along the flow

```text
Admin     → Register, Users, Integrations, OTM/TracKing sync
Gate      → Check-in, device assign, gate exit
Yard Ops  → Slots, moves, dock queue, stage outbound
QA        → Cold Chain, Exceptions, holds, dock QA verify
Site Lead → Dashboard, Analytics, escalation
Field     → Mobile scan / inspect on exception list
```

More detail (flowcharts): `USER_FLOWS.md`, `TRAILER_CHECKIN_TO_CHECKOUT.md`, `TRAILER_LIFECYCLE_FLOWCHART.md`.

## Auth

### Login — `/login`

| | |
|--|--|
| **Purpose** | Sign in to Smart Yard with work email and password |
| **Who** | All users |
| **Nav** | Public (before auth) |

**On screen**
- Brand hero + product bullets
- Sign-in card: email, password, “Keep me signed in”
- Forgot password (UI only in demo)
- Footnote: demo password `yard-demo`

**Actions**
- Sign in → lands on **Dashboard** (`/`)
- Already signed in → redirect `/`

**Demo accounts (password `yard-demo`)**

| User | Role |
|------|------|
| Alex Rivera | Platform Admin |
| Morgan Chen | Site Lead |
| Jordan Hale | Yard Ops |
| Sam Okonkwo | QA Inspector |
| Casey Brooks | Gate Clerk |
| Riley Nguyen | Executive Dashboard (read-only) |

---

## Sidebar pages

### Dashboard — `/`

| | |
|--|--|
| **Purpose** | Morning command center — occupancy, cold chain, gate, devices, exceptions |
| **Who** | Site lead, admin, ops supervisors |
| **Nav** | Sidebar |

**Sections**
1. Optional geofence / device-recovery banner  
2. Ops KPI cards (on site, occupancy, docks, holds/dwell, priority walk, temp excursions, offline devices, low fuel, exceptions, geofence)  
3. Device capability coverage (GPS, BLE, temp, fuel, RFID, connected %)  
4. Charts — zone occupancy, cold-chain mix, gate volume, dwell buckets, avg fuel, BH vs carrier  
5. Smart alerts list  
6. Feeds — needs attention, gate activity, recent movements  
7. Footer CTAs — Yards / Exceptions / Cold Chain  

**Actions**
- Open hot trailer → `/trailer/:id`
- Recover at Gate (geofence)
- Jump to Yards, Exceptions, Cold Chain, Analytics, Devices

**Why it matters:** See what needs attention before walking the yard.

---

### Users — `/users` *(admin only)*

| | |
|--|--|
| **Purpose** | Create and manage accounts and roles |
| **Who** | Platform Admin |
| **Nav** | Sidebar (admin) |

**Sections**
- Stats: total users, invited, counts by role  
- Search + users table  
- Modals: Add/Edit user, Change password, User types help  

**Table columns:** User (name/email), Role, Status, Site, Last active  

**Actions:** Add user · Edit · Change password · Disable/Enable · Delete  

**Roles:** Platform Admin, Site Lead, Yard Ops, QA Inspector, Gate Clerk, Executive Dashboard  

**Statuses:** active · invited · disabled  

**Why it matters:** Each role only sees the modules they need.

---

### Yards — `/yards`

| | |
|--|--|
| **Purpose** | Parking zones, slots, and occupancy map |
| **Who** | Yard operations |
| **Nav** | Sidebar · also `/map` → here |

**Sections**
- Occupancy chip + zone chips (All / A–D / Docks)  
- Slot grid by zone (occupied/empty + temp tone)  
- Dock door tiles + gate staging list  
- Slot / trailer inspector  
- GPS & BLE visibility  
- Modals: New/Edit zone, Add parking slots  

**Actions**
- Add parking slots · New zone · Edit / enable / disable zone  
- Assign or move trailer on a slot  
- Confirm BLE parking recommendation  
- Open trailer · link to Movements / Gate  

**Why it matters:** Know where every trailer sits without radio calls.

---

### Docks — `/dock`

| | |
|--|--|
| **Purpose** | Dock door queue and load/unload workflow |
| **Who** | Dock / yard ops |
| **Nav** | Sidebar |

**Sections**
- Stats: Open doors, At dock, Ready to dock, Outbound staged  
- Door grid  
- Ready-to-dock list  
- Selected-door inspector  
- Add docks modal  

**Dock phases (At dock):** idle → loading → unloading → qa_verify → complete → Unlock  

**Actions**
- Add docks · Assign door from ready queue  
- Advance dock phase · Unlock after QA complete  
- Open trailer  

**Inspector shows:** Temp, status, dock activity, seal, fuel  

**Why it matters:** Optional dock path separate from yard parking.

---

### Trailers — `/trailers`

| | |
|--|--|
| **Purpose** | Fleet master register — on site and off site |
| **Who** | Gate, yard ops, admin |
| **Nav** | Sidebar |

**Sections**
- Search toolbar  
- Fleet table  
- **Register / Edit** modal: Trailer details · Cold chain · Device mapping  
- Modals: Assign slot · Gate check-in · Update status  

**Table columns:** Trailer (type, carrier, Thermo King/TracKing badges), Record, Yard status (+ hold / dock-required), Location, Devices, Temp, Dwell  

**Register / Edit fields (detail)**
- Number, ownership, carrier, type, length, product, seal  
- Reefer brand (Thermo King / Carrier / None)  
- Thermo King or Lynx **unit ID**  
- **Default setpoint range** (dual slider + presets: Chilled / Frozen / Cool)  
- Telemetry source: TracKing / Lynx / Trailer device / Manual  
- Connected to TracKing checkbox  
- Current setpoint / actual / fuel / alarm (edit on-site)  
- Multi-select **device mapping**  

**Actions**
- **Sync from OTM** (demo)  
- Register trailer · Edit · Update yard status  
- Check in at gate · Assign/Change parking slot  
- Disable / Enable record  

**Links:** Row → `/trailer/:id`  

**Why it matters:** One asset record. OTM = who/when; TracKing = reefer health; devices = gate/slot/GPS.

---

### Trailer Devices — `/devices`

| | |
|--|--|
| **Purpose** | Rechargeable on-trailer units (USD-*) — inventory & lifecycle |
| **Who** | Gate, yard ops, admin |
| **Nav** | Sidebar |

**Sections**
- Assignment workflow helper  
- Lifecycle stats  
- Device table + detail inspector  
- Assignment & maintenance history  
- Modals: Register/Edit, Assign, Capabilities info  

**Capabilities:** RFID · GPS · BLE · Temperature · Fuel · LTE/5G  

**Lifecycle:** available · assigned · in use · charging · maintenance · lost · retired  

**Table:** Device ID, Trailer, Lifecycle, Connectivity, Battery  

**Inspector:** Model, serial, RFID/IMEI, health score, firmware, sensor status, history  

**Actions:** Register · Edit · Assign / Unassign · Set lifecycle · Open trailer  

**Why it matters:** Capabilities drive which alerts and features apply.

---

### Infrastructure — `/infrastructure`

| | |
|--|--|
| **Purpose** | Fixed yard assets — readers, anchors, gateways, dock sensors |
| **Who** | Ops, site lead, admin |
| **Nav** | Sidebar |

**Tabs**
1. **Device inventory** — table of all infra assets  
2. **Infrastructure map** — Mapbox + Boar’s Yard boundary + markers  
3. **Trailer movements** — automation-related moves  
4. **Infrastructure alerts** — offline / health issues  

**Map features**
- Markers by type (RFID, gate reader, BLE, IoT/edge gateway, dock sensor, GPS coverage)  
- Click marker → device details (name, type, GPS, health, uptime)  
- Click empty map → install with lat/lng  
- In-map **fullscreen** icon · zoom · legend  

**KPIs:** Total / Online / Offline / Maintenance · health % · auto events today  

**Actions:** Install · Edit · Enable/Disable · Acknowledge / Resolve alerts · Open trailer (from movements)  

**Legacy:** `/infrastructure-old` = previous UI  

**Why it matters:** Site gear powers gate ID, slot presence, and telemetry backhaul.

---

### Gates — `/gate`

| | |
|--|--|
| **Purpose** | Inbound check-in and outbound exit |
| **Who** | Gate clerk |
| **Nav** | Sidebar |

**Tabs**
1. **Gate lanes** — lane config (in / out / both)  
2. **Live gate queue** — processing / cleared / held events  

**Stats:** Active lanes, Inbound ready, In/Out today, Awaiting slot, Held  

**Check-in flow**
- Select trailer (Departed / check-in eligible)  
- Seal, lane, direction  
- Optional initial temp  
- Assign Trailer Device (required in full flow)  
- Optional parking slot  

**Also**
- Gate exit / departure  
- Device recovery when unit left geofence  
- Add / edit / deactivate lanes  

**Links:** Trailer detail, Yards, Trailers  

**Why it matters:** Official start and end of the yard visit.

---

### Cold Chain — `/temperature`

| | |
|--|--|
| **Purpose** | Live temperature, fuel, and reefer health |
| **Who** | QA, site lead, ops |
| **Nav** | Sidebar |

**KPIs**
- Thermo King connected  
- Temp / fuel monitoring counts  
- Reefer health, low fuel, excursions  
- Trends: elevated/stable, no signal, in range  

**Actions**
- **Sync TracKing** (demo OEM poll)  
- Link to **Integrations**  
- Row → trailer detail  

**Table columns:** Trailer, **Source** (TracKing / Lynx / Device / Manual), Location, Temperature + **setpoint range**, Status (+ alarm codes), Fuel, Dwell, Updated  

**Filters:** Trailer (incl. ownership), Source, Location, Status, Fuel bucket, Updated  

**Why it matters:** Temperature-first monitoring; BH reefers via Thermo King TracKing.

---

### Integrations — `/integrations` *(admin)*

| | |
|--|--|
| **Purpose** | OEM & ERP feed health |
| **Who** | Platform Admin / IT |
| **Nav** | Sidebar (admin) |

**Feeds**
- Thermo King TracKing  
- Carrier Transicold Lynx Fleet  
- Oracle Transportation Management (OTM)  

**Sections**
- KPIs: connected, degraded, connected trailers, sync freshness  
- Integrations table  
- Integration logs + **Sync now** (aligned with system name)  
- Connected trailers list (TracKing / Lynx)  

**Table:** System, Connection status, Last sync, API health, Connected trailers, Note  

**Design intent strip:** Enhance OTM — do not replace it  

**Why it matters:** See which trailers are on which feed and when last synced.

---

### Analytics — `/analytics`

| | |
|--|--|
| **Purpose** | Shift/week trends and performance mix |
| **Who** | Site lead, admin, executives |
| **Nav** | Sidebar |

**Sections**
- Hero meters: utilization, compliance, telemetry, dock use  
- Stat bands: dwell, excursions, gate in/out, device health, GPS/BLE/fuel coverage  
- Panels: dwell bars, cold-chain pie, BH vs carrier, zone fill  
- Carrier performance table  
- Suggested focus CTAs  

**Exports:** CSV · PDF  

**Links:** Temperature, Exceptions, Yards  

**Why it matters:** Patterns beyond the live “right now” board.

---

## Top header pages

### Exceptions — `/exceptions`

| | |
|--|--|
| **Purpose** | Work queue for cold-chain and yard risks |
| **Who** | QA, yard ops, site lead |
| **Nav** | Top header · redirects from `/alerts`, `/walk` |

**Playbook:** Notify → Assign → Inspect → Resolve → Resume  

**Issue types (examples):** Temperature excursion · Warming · Reefer alarm (· TracKing) · Low fuel · Long dwell · Telemetry offline · GPS/BLE/device offline · Holds  

**Table:** Trailer (+ location, temp, fuel), Exception (+ SLA, stepper), Assigned, Status  

**Actions:** Assign user · Inspect · Resolve (notes) · Open trailer  

**Filters:** Trailer, Exception reason, Assigned, Status  

**Why it matters:** Alerts become owned tasks with SLA — not just notifications.

---

### Movements — `/movements`

| | |
|--|--|
| **Purpose** | Chronological yard event log |
| **Who** | Yard ops, site lead |
| **Nav** | Top header |

**Columns:** Time, Trailer, Event type, From, To, By, Note  

**Event types (examples):** gate in/out, slot assign/move, dock assign/unlock, hold apply/clear  

**Actions:** Filter columns · Row → trailer  

**Why it matters:** Audit trail for every move on site.

---

## Hidden from sidebar (open by URL)

### Reports — `/reports`

| | |
|--|--|
| **Purpose** | Generate and export operational reports |
| **Who** | Site lead, admin, analysts |
| **Nav** | Hidden — `/reports` |

**Templates**
- Yard utilization  
- Cold-chain compliance  
- Gate activity  
- Trailer dwell  
- Carrier performance  
- Device & telemetry health  
- Infrastructure operations  
- Exception summary  

**Selectors:** Period (Today / 7d / 30d / Custom) · Export CSV / Excel / PDF  

**Flow:** Pick template → Generate → Preview KPIs + table → Export  

---

### Insights — `/insights`

| | |
|--|--|
| **Purpose** | AI-style recommendations and predicted risk (demo / roadmap) |
| **Who** | Site lead, admin |
| **Nav** | Hidden — `/insights` |

**Sections**
- KPI stats (predicted excursions, priority attention, long dwell, model confidence)  
- Shift playbook steps  
- Live AI recommendation cards  
- Grids: predictive temp, prioritization, carrier reliability, zone hotspots, dwell, fuel  
- Future AI cards (Planned / Research / Roadmap)  
- Product risk + recent yard signal  

**Actions:** Jump to Analytics, Exceptions, Temperature, Yards, Dock, Movements, trailer  

**Why it matters:** Presales narrative for smarter decisions; not all items are production features.

---

### Architecture — `/architecture`

| | |
|--|--|
| **Purpose** | Reference architecture for demos and IT |
| **Who** | Stakeholders, IT |
| **Nav** | Hidden — `/architecture` |

**Telemetry & control tiers**
1. Trailer  
2. Unified Smart Device  
3. RFID · GPS · BLE · Temperature · Fuel  
4. LTE / 5G  
5. Cloud Platform  
6. Smart Yard Management (rules)  
7. Dashboard · Mobile  

**Also:** Upstream OEM feed list (TracKing, Lynx, OTM) with connection status  

**Read-only** — no edit actions  

---

## Detail page

### Trailer detail — `/trailer/:id`

| | |
|--|--|
| **Purpose** | Full record for one trailer (e.g. `/trailer/bh-4412`) |
| **Who** | Anyone with trailer access |
| **Nav** | Via Trailers / Cold Chain / Exceptions / Dashboard |

**Sections**
1. **Header** — number, product, location, arrived, seal, ownership  
2. **Temperature hero** — actual °F + **setpoint range**  
3. **OEM reefer feed** (if TracKing or Lynx) — system, unit ID, connection, last sync, temp, **setpoint range**, fuel, status, alarms, runtime  
4. **Trailer device / reefer telematics** — mapped USD unit, capabilities  
5. **TelemetryExplorer** — history chart (when telemetry on)  
6. **Notes**  
7. **Recent movements** (last events)  
8. **Smart device** panel — health, GPS/BLE/RFID, firmware  
9. **Trailer intelligence** scores (temp/fuel/device risk)  
10. **Trailer record** — carrier, type, length, reefer brand, default setpoint range, home site, dock required, zone, status  

**Actions**
- Stage for departure (when yard→outbound allowed)  
- Links: Exceptions, Yards, Devices, Integrations, Movements, Trailers back  

**Why it matters:** Cold chain + yard context on one asset.

---

## Mobile — `/mobile`

| | |
|--|--|
| **Purpose** | Field app for exception-driven checks |
| **Who** | Yard jockeys, QA on floor, gate helpers |
| **Nav** | Top header “Mobile” · shell tabs: Home / Yard / Scan / Alerts / Inspect |

`/m/*` redirects to `/mobile`.

### Home — `/mobile`

- Greeting + “Field work”  
- Actions: Scan trailer · Inspect  
- Today stats: walk queue, critical, alerts  
- Offline sync summary (demo)  
- Priority walk list (top trailers by risk) → Inspect  

### Scan — `/mobile/scan`

- Modes: **QR · RFID · Lookup**  
- Search by number / seal / slot  
- Match → Inspect  

### Inspect — `/mobile/inspect`

- Trailer picker (queue: critical / warn / no telemetry / hold)  
- Deep link `?trailer=`  
- Form: Temp °F, Fuel %, Seal intact, Notes  
- Save inspection · View alerts · Add photo (UI)  

### Alerts — `/mobile/alerts`

- Smart alerts list  
- Cold-chain risk trailers  
- Open Inspect · Escalate (UI)  

### Yard map — `/mobile/map`

- Occupancy %  
- Zone chips + slot grid  
- Occupied slot → Inspect  
- Search trailer/slot  

**Shell extras:** Back to Desktop · Sign out · Offline status bar  

---

## Quick reference by job

| Role | Start here | Main pages |
|------|------------|------------|
| **Gate clerk** | Gates | Gates, Trailers, Yards, Trailer Devices |
| **Yard ops** | Yards / Dashboard | Yards, Docks, Trailers, Movements, Exceptions |
| **QA** | Cold Chain | Cold Chain, Exceptions, Trailer detail, Mobile Inspect |
| **Site lead** | Dashboard | Dashboard, Analytics, Exceptions, Reports* |
| **Admin** | Dashboard | Users, Integrations, all pages |
| **Executive** | Dashboard | Dashboard, Trailers, Cold Chain, Analytics (read-only) |
| **Field** | Mobile | Mobile Home, Scan, Inspect, Alerts, Map |

\* Reports / Insights / Architecture via URL.

---

## Demo story trailer

**BH-4412** — high temperature + reefer alarm + yard hold.

**Suggested path**
1. **Dashboard** — spot in hot / exceptions  
2. **Cold Chain** — filter TracKing → Sync → open BH-4412  
3. **Trailer detail** — OEM feed + setpoint range  
4. **Exceptions** — assign to Sam (QA)  
5. **Trailers** Edit — Thermo King unit ID + setpoint range  
6. **Integrations** — Sync TracKing + connected trailers  

See also: **Complete yard flow** section above · `USER_FLOWS.md` · `TRAILER_CHECKIN_TO_CHECKOUT.md`
