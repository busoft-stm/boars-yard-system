# Smart Yard Management — MVP features by role

**Date:** 17 Aug 2026  
**Source:** `MVP_FEATURES.txt`  
**Pilot:** one yard, temperature first

Roles in the first release: **Platform Admin**, **Yard Ops**, **QA**, **Gate Clerk**. **Site Lead** is optional. Executive / read-only is **not** in this release.

Everyone signs in. Platform Admin can do **every action on the site**. Other roles see only the pages they need.

---

## Who does what

Oracle OTM owns **who and when** (identity, appointments). Thermo King TracKing owns **reefer health** (setpoint, actual, fuel, alarms). Smart Yard owns **where the trailer is**, Cold Chain status, and exceptions.

Each role covers one part of the visit. Work is handed off — Gate Clerk does not park every trailer, QA does not run the gate. **Platform Admin can do all of it.**

| Role | Job on the yard | When they act | Main pages | Owns | Hands off to |
|------|-----------------|---------------|------------|------|--------------|
| **Platform Admin** | Full access. Can do every Gate Clerk, Yard Ops, and QA action, plus users and integrations. Sets up the site and can also run the yard, gate, temperature board, and exception playbook. | Anytime — setup and any live work | All pages: Users, Integrations, Dashboard, Trailers, Devices, Yards, Gates, Cold Chain, Exceptions | The whole site. Users and Integrations are Admin-only. | Anyone — or does the work themselves |
| **Gate Clerk** | Checks trailers in and out at the lane. Matches the arrival to Oracle OTM identity. Assigns / returns the trailer device. Optional slot at check-in; otherwise leaves parking to Yard Ops. | Arrive and Depart | Gates, Trailers, Yards, Trailer Devices | Check-in, device assign / unassign, inbound / outbound queue, gate exit | Yard Ops (park), QA (temperature once on site) |
| **Yard Ops** | Parks and moves trailers. Watches temperature on the lot. Sees excursions and supports the playbook on site. Owns low-fuel work so the unit does not run dry. | After check-in, until staged to leave — including during an excursion | Yards, Trailers, Cold Chain, Dashboard, Exceptions, Gates (handoff) | Slots, moves, occupancy, temperature view, low-fuel exceptions; on-lot support during excursion | QA (close temp / excursion exception, QA hold), Gate Clerk (ready to exit) |
| **QA** | Owns temperature monitoring and the excursion flow. Watches Cold Chain, takes auto-created exceptions, inspects, and can place a QA hold. A person must close the task — the feed going green does not auto-close. | Monitor and Exception, while the trailer is on site | Cold Chain, Exceptions, Trailer detail, Dashboard | Cold Chain status, excursion / warming / reefer / no-signal exceptions, QA hold | Yard Ops (slot / fuel / on-lot help), Gate Clerk (exit after hold is clear) |
| **Site Lead** (optional) | Sees the yard at a glance. Watches counts, open exceptions (including excursions), and who owns them. Escalates if response time is missed. | Anytime — oversight | Dashboard, Cold Chain, Exceptions, Yards, Gates (view) | Dashboard view, escalation | The owner of the open exception (QA or Yard Ops) |

**How the handoff works**

1. Platform Admin maps the trailer, turns the feeds on, and can step into any later step.  
2. Gate Clerk checks the trailer in against Oracle OTM and assigns a device.  
3. Yard Ops puts it on a slot and watches temperature on the lot.  
4. QA owns Cold Chain monitoring. Excursion / warming / reefer alarm → QA playbook (Yard Ops helps on the lot). Low fuel → Yard Ops. No signal → QA / Platform Admin.  
5. Gate unassigns the device and checks the trailer out.

No role changes setpoint or clears the alarm on the Thermo King unit. That stays out of MVP.

---

## Platform Admin

Platform Admin has **full access**. They can do every action Gate, Yard Ops, and QA can do, plus users and integrations. They set up the site and can also run the live yard — including temperature monitoring and the excursion playbook. They do not replace Oracle OTM. They do not command the reefer.

```mermaid
flowchart LR
    A([Sign in]) --> B[Users and roles]
    B --> C[Any site page]
    C --> D[Gate Yard Ops or QA work]
    D --> E[Monitor temperature]
    E --> F{Excursion?}
    F -->|Yes| G[Run exception playbook]
    F -->|No| H([Full site access])
    G --> H
```

![Admin user flow](flow-admin.png)

**Pages:** All — Dashboard, Users, Trailers, Trailer Devices, Yards, Gates, Cold Chain, Exceptions, Integrations.

| Feature | What Platform Admin does |
|---------|--------------------------|
| Users | Add, edit, disable. Assign Platform Admin, Yard Ops, QA, Gate Clerk (Site Lead optional) |
| All site actions | Check-in, park, move, gate exit, Cold Chain, exceptions, QA hold — same as the role that owns the step |
| Trailer register | Create / edit trailer: number, ownership, carrier, type, length, product, seal, reefer brand |
| Thermo King map | Set Thermo King unit ID. Exact name match to TracKing |
| Setpoint | Default min–max °F (Chilled / Frozen / Cool) |
| Telemetry source | TracKing / trailer device / manual |
| Oracle OTM sync | Pull identity and appointments. Sync now + logs |
| TracKing connection | Connection, last sync, logs, Sync now, connected trailers |
| Devices | Inventory plus assign / unassign |
| Temperature monitoring | Cold Chain board: actual vs range, fuel, alarms |
| Excursion flow | Assign, inspect, QA hold, resolve — or cover for QA |
| Stale feed | Own no-signal exceptions with QA (45 min) |
| Dashboard | On site, excursions, open exceptions, low fuel |

**Admin-only:** Users, Integrations (credentials and Sync now).

**Not in MVP (any role):** remote setpoint, clear alarms on the unit, replace Oracle OTM appointment screens.

---

## Gate Clerk

Runs inbound and outbound at the lane. Uses Oracle OTM identity — no second shipment list.

```mermaid
flowchart LR
    A([Sign in]) --> B[Inbound queue]
    B --> C[Match Oracle OTM]
    C --> D[Check-in and device]
    D --> E{Park now?}
    E -->|Yes| F[Assign slot]
    E -->|No| G[Handoff Yard Ops]
    F --> H[On site]
    G --> H
    H --> I[Outbound queue]
    I --> J([Gate exit Departed])
```

![Gate user flow](flow-gate.png)

**Pages:** Gates, Trailers, Yards, Trailer Devices.

| Feature | What Gate does |
|---------|----------------|
| Inbound queue | See expected arrivals from Oracle OTM |
| Check-in | Seal, lane, assign device, optional slot. Appointment / shipment refs visible |
| Device | Assign at check-in. Unassign at exit |
| Slot | Optional park at check-in, or leave for Yard Ops |
| Outbound queue | See trailers ready to leave |
| Gate exit | Process departure. Trailer status becomes Departed |
| Trailer lookup | Confirm number, carrier, Oracle OTM refs, device |

**Not for Gate in MVP:** Integrations setup, user admin, QA hold, full dock workflow.

---

## Yard Ops

Parks and moves trailers. **Watches temperature on the lot.** When Cold Chain shows Warming or Excursion, Yard Ops goes to the trailer and supports the playbook. Owns **low fuel** exceptions. QA still closes the temperature exception and sets QA hold.

```mermaid
flowchart LR
    A([Sign in]) --> B[Park and move]
    B --> C[Watch temperature]
    C --> D{In range?}
    D -->|Yes| E[Keep map current]
    D -->|No| F[Excursion on the lot]
    F --> G[Support QA inspect]
    E --> H{Low fuel?}
    G --> H
    H -->|Yes| I[Fuel exception]
    H -->|No| J([Ready for Gate])
    I --> J
```

![Yard Ops user flow](flow-yard-ops.png)

**Pages:** Yards, Trailers, Cold Chain, Dashboard, Exceptions, Gates (handoff).

| Feature | What Yard Ops does |
|---------|-------------------|
| Yard map | Zone / slot map, occupancy |
| Park | Assign / move trailer on a slot after gate-in |
| Trailer status | Update yard status (In yard, move slot) |
| Temperature monitoring | See actual temp vs setpoint range on Cold Chain, Dashboard, and trailer detail |
| Excursion flow | Notified on Warming / Excursion. Go to the trailer. Help inspect. QA owns hold and close |
| Low fuel | Exception when fuel is under 25% (60 min). Assign, inspect, resolve |
| Dashboard | On site, excursions, low fuel, jump to Yards / Cold Chain / Gates |
| Handoff | See Gate arrived trailers that still need a slot |

**Not for Yard Ops in MVP:** user admin, TracKing credentials, remote setpoint, full dock queue / load-unload. Yard Ops does not close a temperature exception or set QA hold — that is QA (or Platform Admin).

---

## QA

Owns **temperature monitoring** and the **excursion flow**. Closes product-risk work. A person must close the task — the feed going green does **not** auto-close.

**Temperature monitoring:** Cold Chain board shows actual temp, setpoint range, fuel, alarms, source, last update. Status is In range / Warming / Excursion / No signal. Sync TracKing if the board looks stale.

**Excursion flow (QA playbook):**

1. TracKing poll sets status Warming or Excursion (or reefer alarm / no signal).  
2. Smart Yard auto-creates an Exception tagged TracKing.  
3. Notify Dashboard + Cold Chain + Exceptions.  
4. QA assigns the task (Yard Ops can help on the lot).  
5. Inspect. If product is at risk → **QA hold**.  
6. Resolve. Resume.  
7. Person closes it in Smart Yard.

```mermaid
flowchart LR
    A([Sign in]) --> B[Monitor temperature]
    B --> C{Status?}
    C -->|In range| D[Keep watching]
    D --> B
    C -->|Warming or Excursion| E[Auto-exception]
    E --> F[Assign and inspect]
    F --> G{Product at risk?}
    G -->|Yes| H[QA hold]
    G -->|No| I[Person resolves]
    H --> I
    I --> D
```

![QA user flow](flow-qa.png)

**Pages:** Cold Chain, Exceptions, Trailer detail, Dashboard.

| Feature | What QA does |
|---------|----------------|
| Temperature monitoring | Cold Chain: actual vs range, fuel, alarms, source, last update |
| Status | In range / Warming / Excursion / No signal |
| KPIs / filters | TracKing connected, in range, excursions, low fuel; filter by source, status, fuel, freshness |
| Sync TracKing | Manual refresh (scheduled poll also runs) |
| Trailer detail | Temp vs range, Thermo King feed, mapped device |
| Excursion flow | Auto-exception → assign → inspect → QA hold if needed → person resolves |
| Warming | Temp exception, 45 min |
| Reefer alarm | Reefer exception, 15 min |
| Stale feed | No signal, 45 min (with Platform Admin) |
| QA hold | Set hold when product is at risk. Clear when safe |

Playbook: Notified → Assign → Inspect → Resolve → Resume.

**Not for QA in MVP:** change setpoint or clear the alarm on the Thermo King unit, Integrations credentials, user admin.

---

## Site Lead (optional)

Oversight only. Analytics, Reports, and Insights are **out** of the first release.

```mermaid
flowchart LR
    A([Sign in]) --> B[Dashboard]
    B --> C{Exception open?}
    C -->|No| D[Jump to a page]
    D --> B
    C -->|Yes| E[See QA or Yard Ops]
    E --> F{Time missed?}
    F -->|Yes| G[Escalate]
    F -->|No| H[Watch until clear]
    G --> H
    H --> B
```

![Site Lead user flow](flow-site-lead.png)

**Pages:** Dashboard, Cold Chain, Exceptions, Yards, Gates (view).

| Feature | What Site Lead does |
|---------|---------------------|
| Dashboard | On site, occupancy, excursions, open exceptions, low fuel; Cold Chain status (In range / Warming / Excursion / No signal); TracKing connected; reefer alarms; QA holds |
| Jump | Open Cold Chain, Exceptions, Gates, Yards |
| Escalate | See open exceptions, who owns them, unassigned vs overdue / missed SLA |

**Not for Site Lead in MVP:** user admin, Integrations setup, Executive read-only role, Analytics / Reports.

---

## Shared across roles

| Feature | Who |
|---------|-----|
| Login | All |
| Dashboard counts | Platform Admin, Yard Ops, QA, Site Lead |
| Trailer list / detail (view) | All who can open Trailers |
| Oracle OTM appointment / shipment refs | Gate and Trailer screens |
| Auto-exception from TracKing | Created by the system; owned by QA (excursion / warming) or Yard Ops (fuel) as tagged |

---

## Exception owners (from TracKing poll)

| Condition | Exception | Response time | Owner |
|-----------|-----------|---------------|-------|
| Excursion | Temp | 15 min | QA (Yard Ops on the lot) |
| Warming | Temp | 45 min | QA (Yard Ops on the lot) |
| Reefer alarm | Reefer | 15 min | QA |
| Fuel under 25% | Low fuel | 60 min | Yard Ops |
| Stale feed | No signal | 45 min | QA / Platform Admin |

Automation creates, tags, and notifies. It does not command the unit.

---

## Visit by role

1. **Prepare** — Platform Admin: Oracle OTM sync / register, map Thermo King unit ID, setpoint range  
2. **Arrive** — Gate: check-in, assign device; Yard Ops: park in slot  
3. **Monitor** — QA and Yard Ops: Cold Chain temperature; QA owns the board  
4. **Exception** — Excursion / warming: QA playbook, Yard Ops on the lot. Low fuel: Yard Ops. No signal: QA / Platform Admin. QA hold if product at risk.  
5. **Depart** — Gate: unassign device, gate exit (optional gate-out to Oracle OTM)

---

## Not a role in this release

- **Executive / read-only** — deferred  
- **Field / mobile** — deferred  
- **Dock operator** as a separate role — full docks deferred  

Related: [`MVP_FEATURES.txt`](./MVP_FEATURES.txt) · [`PAGES.md`](./PAGES.md)
