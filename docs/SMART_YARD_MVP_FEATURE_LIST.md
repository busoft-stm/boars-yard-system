# Smart Yard MVP Feature List (from mock)

**Initial release:** pilot yard  
**Integrates:** Oracle OTM (already in use) · Thermo King TracKing (**proposed** — BH has TK units, not TracKing today)  
**Source:** Current mock — [`../yard-temp-mock/CURRENT_FEATURES.txt`](../yard-temp-mock/CURRENT_FEATURES.txt)  
**Text copy:** [`../yard-temp-mock/MVP_FEATURES.txt`](../yard-temp-mock/MVP_FEATURES.txt)

**Principle:** Do not replace OTM. Add TracKing because cold chain is the main requirement and BH already has Thermo King reefers on some trailers.  
**Demo today:** TK and OTM sync are simulated. MVP = same screens, real feeds.

| System | Owns |
|--------|------|
| **Oracle OTM** | Who / when — identity, carrier, appointments |
| **Thermo King TracKing** | Reefer health — setpoint, actual, fuel, alarms |
| **Smart Yard** | Where — slot, visit, Cold Chain status, exceptions |

---

## In scope — initial release

### Auth & users
- Login
- Roles: Admin, Yard Ops, QA, Gate Clerk (Site Lead optional)
- Users admin: add, edit, disable

### Trailers
- Fleet register (on site and off site)
- Register / edit: number, ownership, carrier, type, length, product, seal, reefer brand
- Thermo King unit ID
- Default setpoint range (min–max °F; Chilled / Frozen / Cool)
- Telemetry source: TracKing / trailer device / manual
- Connected to TracKing
- Sync from OTM (identity / appointment)
- Check-in, assign slot, update yard status
- Trailer detail: temp vs range, OEM feed, mapped device

### Trailer devices
- Device inventory
- Assign / unassign at gate
- Capabilities as available (RFID / GPS / temp / fuel)
- Capability-gated alerts (no temp alert unless TracKing **or** device has temp)

### Yards
- Zone / slot map
- Assign / move trailer on a slot
- Occupancy

### Gates
- Check-in: seal, lane, assign device, optional slot
- Gate exit
- Live inbound / outbound queue

### Cold Chain
- Board: actual, setpoint range, fuel, alarms, source, last update
- Status: In range / Warming / Excursion / No signal
- KPIs: TracKing connected, in range, excursions, low fuel
- Filters: source (TracKing), status, fuel, freshness
- Sync TracKing

### Integrations
- **Thermo King TracKing:** connection, last sync, logs, Sync now, connected trailers
- **Oracle OTM:** connection, last sync, logs, Sync now
- OTM appointment / shipment refs on Gate and Trailer

### Exceptions
- Auto-create: excursion, warming, reefer alarm (TracKing), low fuel, stale / no signal
- Queue: assign, inspect, resolve (SLA)
- QA hold when product is at risk

### Dashboard
- On site, occupancy, excursions, open exceptions, low fuel
- Cold Chain status: In range / Warming / Excursion / No signal
- TracKing connected, reefer alarms, QA holds
- Exception ownership and SLA (unassigned, overdue / missed response)
- Jump to Cold Chain, Exceptions, Gates, Yards
- Not a Priority walk KPI — QA assignment on Exceptions is the work queue

---

## What each integration must do

### Thermo King Reefer (proposed — not in BH today)

BH has Thermo King units on some trailers. TracKing is new: onboard, enroll those boxes, then:

- Map TK unit ID to trailer
- Ingest setpoint, actual temp, fuel, alarms for BH reefers
- Scheduled poll + manual Sync TracKing
- OEM block on trailer detail
- Stale-feed warning
- Tag exceptions as TracKing

### Oracle OTM
- Sync expected arrivals / appointments for the yard location
- Sync trailer identity and carrier
- Display refs on Gate and Trailer
- Check-in against OTM identity (no second shipment master)
- Optional: push gate-in / gate-out if IT agrees

Shipment planning stays in OTM.

---

## End-to-end MVP process

```mermaid
flowchart LR
  subgraph P1["1. Prepare"]
    A[OTM sync / Register]
    B[Map TK unit + setpoint range]
    A --> B
  end
  subgraph P2["2. Arrive"]
    C[Gate check-in]
    D[Assign device]
    E[Park in slot]
    C --> D --> E
  end
  subgraph P3["3. Monitor"]
    F[TracKing sync<br/>scheduled + manual]
    G[Cold Chain<br/>actual vs range, fuel, alarms]
    F --> G
  end
  subgraph P4["4. Exception"]
    I[Auto-create Exception · TracKing]
    J[Assign → Inspect]
    K[QA hold if product at risk]
    L[Resolve]
    I --> J --> K --> L
  end
  subgraph P5["5. Depart"]
    M[Unassign device]
    N[Gate exit]
    O[Optional gate-out to OTM]
    M --> N --> O
  end
  B --> C
  E --> F
  G --> H{In range?}
  H -->|Yes| M
  H -->|No| I
  L --> F
```

E2E path: Register or OTM sync → map Thermo King + setpoint → gate in and device → park → TracKing sync feeds Cold Chain → exception playbook if out of range (sync repeats on site) → gate out → optional OTM.

---

## Out of initial release (in the mock — defer)

- Carrier Lynx production feed
- Full dock workflow (door queue, load/unload phases)
- BLE parking recommendation / GPS–BLE overlay as required
- Device recovery / geofence as required
- Full device lifecycle beyond assign/unassign
- Infrastructure install map and infra alerts
- Movements log
- Analytics, Reports, Insights, Architecture
- Mobile app
- Executive role as a must
- Remote setpoint / pre-cool from Smart Yard
- Multi-yard / multi-DC
- Replace OTM appointment UI

---

## Acceptance

- BH reefers mapped to Thermo King unit IDs + setpoint range
- OTM identity and appointments visible at Gate / Trailer
- Gate check-in uses OTM identity
- Cold Chain shows actual, range, fuel, alarms from TracKing (target 5–15 min)
- Excursion / reefer alarm / low fuel / stale feed creates an Exception
- QA can assign, inspect, resolve, and apply QA hold
- Trailer has a slot after park; gate exit sets Departed
- OTM remains SoR for planning; TracKing remains SoR for reefer

**From mock to MVP:** keep the screens. Replace demo Sync TracKing and Sync from OTM with real ingest. Do not build Lynx, Insights, Reports, Infrastructure, Mobile, or full Docks for the first release.
