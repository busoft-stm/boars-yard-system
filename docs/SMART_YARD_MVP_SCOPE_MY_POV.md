# Smart Yard MVP Scope — My POV

**Pilot:** single yard  
**Product:** Smart Yard  
**Integrations:** Oracle OTM (already in use) · Thermo King TracKing (**proposed** — BH does not have this today)  
**Cut from:** the current yard mock (`yard-temp-mock`)

This is my view of what we ship first — not a full YMS, and not a replacement for OTM.

---

## How I see the problem

The site already has:

- **Oracle OTM** for who is coming and what shipment it is
- **Thermo King reefers on some BH trailers** — the unit is on the box; the telematics are not in the current stack

What they do **not** have today:

- **Thermo King TracKing** (or any OEM reefer feed) in the current system
- One place that says: the trailer is here, it is in this slot, and the box is out of range — with someone assigned to fix it

**Main requirement is cold chain / temperature monitoring.** That is why I am proposing we **add TracKing**, not because BH already runs it. The hardware is already on the fleet. TracKing is how we get setpoint, actual temp, fuel, and alarms into Smart Yard without putting a sensor on every reefer as the first answer.

Yard devices can still be a fallback. They are not the primary cold-chain source if we can enroll the existing Thermo King units.

That is the MVP. Smart Yard sits in the middle. It does not take over OTM planning. It does not become the reefer controller. TracKing, once onboarded, is the reefer system of record.

---

## My rules for this release

1. **Do not replace OTM. Do introduce TracKing for temperature.**  
   OTM stays system of record for identity, carrier, and appointments. TracKing becomes system of record for BH reefer health once we enable it. Smart Yard owns on-yard location, cold-chain status, and exceptions.

2. **Temperature is why we are here — that is why TracKing is in scope.**  
   If Cold Chain and exceptions are not live on BH Thermo King units, it is not an MVP. Gate and parking exist so we know *which reefer is on site* and *where QA walks*.

3. **One yard. Existing Thermo King boxes first.**  
   One yard. Enroll BH trailers that already have Thermo King installed. Carrier Lynx is in the mock for the story — it is not a production feed in v1. Trailer devices are backup, not the main temp feed.

4. **Keep the mock screens. Wire real feeds — including standing up TracKing.**  
   We already showed the product. MVP is not a redesign. It is OTM sync plus a **new** TracKing onboarding (subscription / API access / unit enrollment) behind the same UI. Demo “Sync TracKing” / “Sync from OTM” become live.

5. **Cut anything that does not serve that path.**  
   The mock is a full presales tour. The release is not. Docks, infrastructure map, mobile, analytics, reports, Insights, and Architecture stay out until this path works.

6. **OTM may live in another IT org.**  
   Scope assumes we *consume* appointments and identity. We do not rebuild the appointment desk. Gate-in / gate-out push back to OTM only if that team agrees — nice, not a blocker for watching temperature.

---

## What I am signing up to ship

### Smart Yard (the yard)

Enough operations to run a visit:

- Login and roles: **Admin, Gate, Yard Ops, QA** (Site Lead if we have time)
- Trailer register — including Thermo King unit ID, setpoint **range**, telemetry source
- Trailer devices — assign / unassign at gate; alerts only if TracKing or the device actually has temp
- Gate check-in / check-out
- Yard slots — park and see occupancy
- Dashboard — on site, excursions, open exceptions, low fuel

I am **not** signing up to replace dock management or install the whole infrastructure layer in v1.

### Thermo King Reefer (proposed — not in BH today)

BH already runs Thermo King **units** on some trailers. They do **not** have TracKing in the current system. I am recommending we add it because cold chain is the #1 requirement and those boxes can already report if we enroll them.

MVP includes:

- Confirm which BH trailers have Thermo King installed and can be enrolled
- Onboard TracKing (account, API, unit list) — this is new work, not “connect to an existing BH feed”
- Map TK unit ID to the trailer
- Pull setpoint, actual temp, fuel, alarms for mapped BH units
- Scheduled poll plus manual **Sync TracKing**
- OEM block on trailer detail (unit ID, last sync, alarms, actual vs range)
- Stale-feed warning if the unit goes silent
- Exceptions tagged **TracKing** so QA knows the source

No remote setpoint. No pre-cool from Smart Yard. That is a policy and safety call for later.

### Oracle OTM

- Sync appointments / expected arrivals for the yard location
- Sync trailer identity and carrier
- Show appointment / shipment refs on Gate and Trailer
- Check-in against OTM — we do not invent a second shipment master
- Integrations health (connection, last sync, logs)
- Optional: push gate-in / gate-out if IT says yes

Shipment planning and appointment booking stay in OTM.

### Cold Chain

This is the product the yard will feel:

- Board: actual vs setpoint range, fuel, alarms, source, last update
- Status: **In range / Warming / Excursion / No signal**
- Auto exceptions: excursion, warming, reefer alarm, low fuel, stale feed
- Assign → inspect → resolve, with SLA
- **QA hold** when product is at risk

If this loop is not automatic, we failed the release.

**TracKing → exception (automation):** Poll TracKing → compare actual vs range / fuel / alarms / freshness → set Cold Chain status → auto-create an Exception tagged TracKing → notify → QA or ops assign / inspect / resolve. Temperature and reefer inspect can set **QA hold**. The feed going back in range does not auto-close the task — someone signs off. Smart Yard does **not** change setpoint or clear the alarm on the unit.

---

## The visit I care about

```text
OTM says who is coming
        ↓
BH trailer with Thermo King installed  →  enroll in TracKing (new) + setpoint range
        ↓
Gate in  →  device (fallback only)  →  park
        ↓
TracKing feeds Cold Chain
        ↓
Out of range / alarm / low fuel / silent  →  Exception  →  QA hold
        ↓
Resolve  →  gate out  →  (optional status back to OTM)
```

That is the whole MVP story. BH-4412 in the mock is this story.

---

## What I am explicitly deferring

These are in the mock. They are **not** initial release:

| In the mock | Why it waits |
|-------------|--------------|
| Carrier Lynx | BH Thermo King + TracKing first |
| Full docks (queue, load/unload phases) | Optional later; not required to watch temp |
| Infrastructure map / install / infra alerts | Presales; not the pilot job |
| BLE recommend / geofence recovery as required | Nice; not the temperature path |
| Full device lifecycle (charge, lost, retired) | Assign at gate is enough |
| Movements log | Audit later |
| Analytics, Reports | After we have real data |
| Mobile | Desktop QA path first |
| Insights (AI) | Demo narrative only |
| Architecture page | Sales / IT slide, not a product |
| Executive-only role | Not required to run the pilot |
| Remote setpoint | Safety / policy |
| Multi-yard | Single yard only |
| New OTM appointment UI | OTM already does this |

---

## How I will call it done

I will call MVP done when the site can do all of this without the demo simulator:

- BH trailers that already have Thermo King installed are enrolled in **TracKing** (new for BH) and mapped in Smart Yard with a setpoint range
- Gate sees OTM identity / appointment and checks in against it
- Cold Chain shows actual, range, fuel, and alarms from TracKing (minutes, not hours — target 5–15 min, confirm with TK after onboarding)
- Excursion, reefer alarm, low fuel, or stale feed creates an exception by itself
- QA can assign, inspect, resolve, and put a QA hold on the trailer
- After park, the trailer has a slot; after exit, it is Departed
- We did not start planning shipments in Smart Yard, and we did not start commanding the reefer from Smart Yard

---

## How I would sequence the work

1. **TracKing onboarding (new for BH)** — Thermo King commercial + API access; list trailers that already have TK units; enroll them  
2. **OTM access** — credentials (expect another IT org)  
3. **Foundations** — trailer register, TK + OTM mapping, roles  
4. **Thermo King ingest** — real feed, OEM block, Sync TracKing
5. **OTM** — appointments and identity (OIC or direct REST — their call)
6. **Cold Chain + exceptions** — status, board, auto tasks, QA hold
7. **Gate + yard** — check-in/out, slots, dashboard
8. **Harden** — freshness SLA, runbooks, train Gate and QA

Lynx, docks, mobile, and analytics come after this is live and trusted.

---

## Bottom line

My POV: cold chain is the main requirement. BH already has Thermo King **on the trailer**, but not TracKing **in the system**. I am proposing we add TracKing so those units feed Smart Yard. OTM we already integrate with, not replace.

The mock is the product vision. The MVP is a thin, real slice — **new TracKing** + existing OTM, Cold Chain and exceptions on BH reefers, plus just enough gate and parking to make that useful.

Everything else in the mock is a later conversation.

Feature cut used for this scope: [`../yard-temp-mock/MVP_FEATURES.txt`](../yard-temp-mock/MVP_FEATURES.txt)
