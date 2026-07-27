# Smart Yard — 10-Minute Demo Script (Platform Admin)

**Persona:** Alex Rivera · Platform Admin  
**Login:** `alex.rivera@boarshead.com` / `yard-demo`  
**Site:** Boar's Head Distribution Center (Groveport pilot narrative)  
**Audience:** Ops leadership, QA, IT  
**Goal:** Show one platform for yard visibility, cold chain, and integrations — without replacing OTM.

---

## Before you start (30 sec prep)

- Run `npm run dev` or open the hosted demo URL.
- Sign in as **Alex Rivera** (full admin).
- Optional: open a second tab logged in as **Sam Okonkwo** (QA) to mention role-based views later.
- **Anchor trailer:** **BH-4412** — critical temp + reefer alarm + yard hold (your “story” trailer).

**Opening line (say once):**

> “This is a Groveport pilot mock — no production integrations yet. We’re showing how Smart Yard would sit *on top of* OTM and Thermo King, with temperature as the first priority.”

---

## 0:00–0:30 · Login & platform framing

**Do:** Sign in → land on **Dashboard**.

**Say:**

> “I’m logged in as Platform Admin — full access to users, integrations, yard ops, and cold chain. Other roles see a subset: gate clerks get Gates; QA gets Cold Chain and Exceptions; executives get read-only dashboards.”

**Point at:** Sidebar — Users, Integrations (admin-only), full nav.

---

## 0:30–2:00 · Dashboard — command view

**Do:** Stay on **Dashboard** (`/`). Scroll KPIs and “needs attention” panels.

**Say:**

> “This is the morning command view: what’s on site, what’s hot on temperature, open exceptions, and recent gate activity — one place instead of radio, spreadsheets, and reefer portals.”

**Click / highlight:**

- Temp distribution / critical count
- **BH-4412** in hot trailers (if shown) — “excursion on a BH reefer in Zone A”
- Open exceptions count → *don’t drill yet* (“we’ll resolve this in Exceptions”)
- Gate flow / dwell charts — “OTM tells us *who* arrived; we add *where* they are and *how the reefer is running*”

**Transition:**

> “Temperature is job one — let’s go to Cold Chain.”

---

## 2:00–4:00 · Cold Chain + Thermo King TracKing

**Do:** **Cold Chain** (`/temperature`).

**Say:**

> “BH-owned reefers feed Thermo King TracKing — setpoint, actual, fuel, alarms. Carrier units may be Lynx or manual until connected. Everything here rolls into Exceptions and the QA walk.”

**Do:**

1. Point at **Thermo King connected** stat.
2. Filter **Source → TracKing**.
3. Find **BH-4412** — excursion, reefer alarm, OEM unit ID.
4. Click **Sync TracKing** (top right) — toast + refreshed timestamps.

**Say:**

> “Sync is demo-simulated, but in production this polls TracKing on a schedule. Ops doesn’t log into a separate reefer UI — they work here.”

**Do:** Click **BH-4412** → trailer detail.

**Say (on detail):**

> “OEM block is TracKing: unit ID, last sync, alarm codes. Trailer *devices* — RFID, BLE, GPS — are separate; we’ll see those next. Same trailer can have OEM temp *and* yard devices for slot and gate.”

**Back out** to Cold Chain or sidebar.

---

## 4:00–5:30 · Exceptions — close the loop

**Do:** **Exceptions** (`/exceptions`).

**Say:**

> “Alerts aren’t just notifications — they’re work items with SLA, assignee, and playbook steps.”

**Do:**

1. Find **BH-4412** — temperature excursion / reefer alarm · **TracKing** in reason.
2. Assign to **Sam Okonkwo** (QA) — “role-appropriate routing.”
3. Open playbook stepper — mention inspect → resolve.
4. *Optional 15 sec:* note QA hold on trailer ties to exception.

**Say:**

> “QA works exceptions; yard ops works moves; gate works check-in — same data, different slices. Admin sees and configures all of it.”

---

## 5:30–7:00 · Trailers — master data + OTM + devices

**Do:** **Trailers** (`/trailers`).

**Say:**

> “Trailer register is the on-site asset list. OTM remains system of record for identity and appointments — we *sync*, we don’t replace.”

**Do:**

1. Click **Sync from OTM** — spinner + success toast.
2. Open **BH-4412** row or **Edit** another BH reefer.
3. In form, show:
   - **Reefer brand:** Thermo King
   - **Thermo King unit ID**
   - **Telemetry source:** TracKing
   - **Device mapping** (multi-select USD devices)

**Say:**

> “Register captures asset master: type, setpoint, OEM link. Device mapping attaches rechargeable yard units — RFID for gate, BLE for slot, temp modem if we need supplemental sensing. Capabilities drive what features light up.”

**Do:** Click trailer number → detail if not already there, then back.

---

## 7:00–8:30 · Yard visibility — Infrastructure + Devices

**Do:** **Infrastructure** (`/infrastructure`) → **Infrastructure map** tab.

**Say:**

> “Fixed site assets — gate readers, BLE anchors, gateways — not trailer-mounted inventory. Map is Mapbox with our yard boundary; click empty map to stage an install, click a marker for coverage.”

**Do (quick):**

- Fullscreen map icon (on map)
- Select a gate reader or BLE anchor — device details panel
- *Optional:* mention click-to-install on map

**Do:** **Trailer Devices** (`/devices`) — 45 sec.

**Say:**

> “USD units are pooled inventory: assign to trailer at gate, track lifecycle — available, in use, charging, maintenance. Hardware type is classification; *capabilities* drive RFID, GPS, BLE, temperature, fuel.”

**Skip if short on time:** Yards map, Docks, Gate console (mention in one line: “Gate check-in, slot assign, dock queue all use the same trailer record”).

---

## 8:30–9:30 · Integrations (admin)

**Do:** **Integrations** (`/integrations`).

**Say:**

> “Admin view of OEM and ERP feeds. TracKing for BH reefers, Lynx for Carrier, OTM for shipment identity — Smart Yard extends visibility; OTM stays SoR for movements and appointments.”

**Do:**

1. Select **Thermo King TracKing** — connected, last sync, logs.
2. **Sync now** — log entry appears.
3. Scroll **Connected trailers** — BH-4412, etc. → click one.

**Say:**

> “In production: credentials, polling interval, and mapping trailer number ↔ OEM unit ID live here. Degraded Carrier feed is intentional in the demo — shows ops when a feed is stale.”

---

## 9:30–10:00 · Users & close

**Do:** **Users** (`/users`) — 30 sec.

**Say:**

> “Admins provision users by role — gate, yard ops, QA, site lead, executive read-only. Invited and disabled states for onboarding/offboarding.”

**Closing (memorize):**

> “Three takeaways: **One** — temperature and exceptions first, tied to Thermo King where we have it. **Two** — yard devices and infrastructure give slot, gate, and map context OTM doesn’t. **Three** — we enhance OTM and OEM feeds, not rip them out. Next step for a real pilot is TracKing API scope, OTM interface with your IT group, and which trailers get yard devices at gate.”

**Q&A buffer:** If time runs over, cut **Infrastructure map fullscreen** and **Devices** detail; never cut **Cold Chain + BH-4412 + Exceptions**.

---

## Timing cheat sheet

| Minute | Screen | Must-show |
|--------|--------|-----------|
| 0–0.5 | Login | Admin persona |
| 0.5–2 | Dashboard | KPIs + BH-4412 tease |
| 2–4 | Cold Chain | TracKing filter + Sync + BH-4412 |
| 4–5.5 | Exceptions | Assign QA + TracKing attribution |
| 5.5–7 | Trailers | OTM sync + register/OEM fields |
| 7–8.5 | Infra / Devices | Map + capability model (abbrev OK) |
| 8.5–9.5 | Integrations | Sync + connected trailers |
| 9.5–10 | Users | Roles + close |

---

## Demo users (reference)

| Name | Role | Use in demo |
|------|------|-------------|
| Alex Rivera | Platform Admin | Presenter |
| Sam Okonkwo | QA Inspector | Assign exception |
| Casey Brooks | Gate Clerk | “Gate-only view” mention |
| Riley Nguyen | Executive Dashboard | Read-only mention |

**Password (all):** `yard-demo`

---

## Path map (quick nav)

| Screen | Path |
|--------|------|
| Dashboard | `/` |
| Cold Chain | `/temperature` |
| Exceptions | `/exceptions` |
| Trailers | `/trailers` |
| Trailer detail | `/trailer/bh-4412` |
| Infrastructure | `/infrastructure` |
| Trailer Devices | `/devices` |
| Integrations | `/integrations` |
| Users | `/users` |
