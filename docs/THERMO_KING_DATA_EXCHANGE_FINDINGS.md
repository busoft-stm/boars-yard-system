# Thermo King reefer data exchange — findings

**Date:** 13 Aug 2026  
**For:** Smart Yard MVP (cold chain first)  
**Sources:**

- [TracKing Telematics (North America)](https://www.thermoking.com/na/en/connectedsuite-telematics/tracking-telematics.html)
- [TracKing data integration](https://europe.thermoking.com/applications/connected-solutions/tracking/data-integration)
- [TracKing portal](https://tracking.thermoking.com/)
- [TracKing telematics as standard — Oct 2023](https://www.thermoking.com/na/en/newsroom/2023/10-oct/thermo-king-offers-tracking-telematics-as-standard.html)
- [TracKing February 2025 release notes](https://www.thermoking.com/content/dam/thermoking/documents/products/february-2025-tracking-release-notes-2.0-SB977.pdf)
- Support: [tracking@thermoking.com](mailto:tracking@thermoking.com)

---

## Executive summary

Smart Yard will pull reefer data **directly from Thermo King TracKing**. No other vendor is required.

Boar’s Head already has Thermo King cooling units. That does **not** mean TracKing is on. Data only appears when the trailer has a **modem** and a **live TracKing subscription**. List the fleet by year, modem, and subscription before promising live temperature on the yard.

**First release (MVP):** read only — temperature, setpoint, fuel, alarms. Map each trailer by exact TracKing name. Raise Cold Chain status and exceptions in Smart Yard. Do **not** change setpoint or clear alarms.

**Next step:** Thermo King / the dealer confirms which trailers are on TracKing and issues a read-only login. Until then, the mock is the demo.

---

## 1. What “data exchange” actually is

TracKing is **not** a public developer interface. It is a **web service** on the TracKing cloud. Thermo King issues credentials so Smart Yard can poll it.

```text
Thermo King Transport Refrigeration Unit
  →  TracKing Telematics / Modem
  →  Cellular Network
  →  Thermo King TracKing Cloud
  →  TracKing Web Service
  →  Smart Yard Integration Service
  →  Smart Yard
  →  Cold Chain + Alerts + Exceptions
```

![Data exchange flow](thermo-king-data-exchange-flow.png)

- **Direction for MVP:** one-way. Thermo King → Smart Yard. We poll (or they push — confirm). We do **not** write setpoint or clear alarms.
- **Who issues access:** Thermo King / TracKing support — not self-serve. Smart Yard receives **External Customer ID + username + password**.
- **Two-way control** (change setpoint, clear alarm) is a **separate credential set**. Out of MVP.

Request web-service credentials from Thermo King support: **[tracking@thermoking.com](mailto:tracking@thermoking.com)**.

---

## 2. Hardware vs subscription (important for Boar’s Head)

Having a Thermo King **cooling unit on the trailer is not enough**. Smart Yard can only see data that already sits in Thermo King’s **TracKing cloud**.

Think of it as two switches. **Both** must be on:

1. **Modem** — a small radio built into the unit. This sends temperature, setpoint, fuel, alarms, and location.
2. **TracKing subscription** — Thermo King’s paid cloud service. Without it, the modem has nowhere to send the data.

If either switch is off, Smart Yard sees nothing. Clicking **Sync TracKing** will not turn them on.

**What Thermo King built into new units** (North America) — [Thermo King, Oct 2023](https://www.thermoking.com/na/en/newsroom/2023/10-oct/thermo-king-offers-tracking-telematics-as-standard.html):

- **Trailer units from 2018** (Precedent): modem is already inside. Subscription was extra — someone still had to buy it.
- **Truck units from 2020** (T-90): same idea, for trucks. Smart Yard is trailer-first; do not mix these into the trailer list.
- **New units from 1 Jan 2024**: modem **and** two years of TracKing are included. After two years, Boar’s Head must **renew** or the feed stops.

**What Boar’s Head should do:** list each trailer and mark three things — year, modem yes/no, subscription on/off. Do not assume “we have Thermo King units, so we have TracKing.”

| Trailer situation | What to do |
|-------------------|------------|
| Year 2018 or newer, modem yes, subscription **on** | Ready for MVP. Ask Thermo King for login, map the trailer, pull data. No extra box on the unit. |
| Older than 2018, or no modem | Data cannot reach the cloud. Dealer can add a modem later, or use a yard device / manual entry. Adding a modem is a buying decision, not software work. |
| Modem yes, but subscription **off** or never started | Unit is silent. Thermo King must turn the subscription on. Then Smart Yard can pull data. |

**Best case for MVP:** a North America trailer, year 2018 or newer, modem inside, TracKing subscription on. Smart Yard then talks to Thermo King directly.

---

## 3. Credentials and mapping

What Smart Yard stores:

| Credential | Used for |
|------------|----------|
| External Customer ID | Fleet account in TracKing |
| Username / password | Data-monitoring web service |
| (Optional) second user | Two-way control — **not MVP** |

**Asset mapping (same pattern we already have in the mock):**

- TracKing trailer / asset name **must match** Smart Yard `oemUnitId` (exact spelling / case)
- Mapping is **per trailer**
- If the name does not match, location and temp never appear — this is the usual mapping failure

---

## 4. Payload we can expect

Treat as the **MVP ingest contract** until Thermo King gives the official web-service specification.

| Field | Typical source | Smart Yard use |
|-------|----------------|----------------|
| Asset / trailer ID | TracKing name | Map to trailer |
| Location (latitude / longitude) | TracKing | Optional on yard (we already have slot) |
| Setpoint (°F/°C), up to 3 zones | Controller via TracKing | Compare to our min–max range |
| Ambient, probe, supply air, return air | Up to 3 zones | Cold Chain “actual”; primary zone for MVP |
| Fuel % | Unit | Low-fuel exception (< 25%) |
| Power / operating mode | Unit | On/off context |
| Alarms + alarm codes | Unit | Reefer-alarm exception |
| Door open/close | If door sensor | Later (temp correlation) |
| Engine / run hours | Unit | Later |
| Timestamp of last report | TracKing | Stale-feed / no signal |

**Refresh:** not live-stream. Smart Yard polls. Europe TracKing Advanced cites updates **up to every 5 minutes**. Our MVP target of **5–15 min** is in the right band — confirm rate limits with Thermo King.

**Not in this exchange:** truck location, driver hours of service, Interstate Fuel Tax Agreement, bulk trailer list web services (confirm), guaranteed webhook.

Feb 2025 TracKing notes also mention a **new Auxiliary Power Unit data feed** (contact TracKing support). Trailer reefer feed is the one we care about for MVP.

---

## 5. Recommended Smart Yard exchange

```text
1. Boar's Head / dealer: confirm modem + active TracKing on each Thermo King trailer
2. Request web-service credentials (External Customer ID, user, password)
3. Receive asset list / names as they appear in TracKing
4. Map oemUnitId on Trailer register
5. Poll on a timer + manual Sync TracKing
6. Normalize → actual, setpoint, fuel, alarms, oemLastSync
7. Rules → Cold Chain status + Exceptions tagged TracKing
```

**Do not command the unit.** Read-only for MVP.

---

## 6. Risks for this program

1. **Unit ≠ TracKing.** Boar’s Head already has Thermo King boxes; many may not be on an active TracKing feed.
2. **No public spec.** Design ingest to the field list above; freeze the contract after Thermo King onboarding.
3. **Name mismatch** breaks the feed silently.
4. **Poll ≠ real time.** Exception response time must be at least the poll interval (a 15-minute excursion target is tight if the poll is every 15 minutes).
5. **Multi-temp.** Three zones exist in the feed; MVP can use **primary zone** first.
6. **Two-way control exists** at Thermo King. We still keep remote setpoint **out of MVP**.

---

## 7. Ask Thermo King / dealer (next)

1. Which Boar’s Head trailers have TracKing **hardware** and an **active subscription**?
2. Web-service access: External Customer ID, monitoring user/password, sandbox vs production.
3. Poll method, rate limit, and typical freshness (5 min?).
4. Asset list export (trailer name / serial / unit ID).
5. Alarm code dictionary for the unit generations in the fleet.
6. Zone schema (which temp is “actual” for single-temp vs multi-temp).
7. Confirm **read-only** monitoring credentials (no two-way user).

---

## 8. Fit to our MVP

This matches the mock: `oemUnitId`, setpoint range on the trailer, TracKing as source, Sync TracKing, Thermo King feed block on trailer detail, auto-exception.

New from this pass: **onboarding is commercial + hardware + web-service access**, not “point Smart Yard at existing Boar’s Head TracKing.” Data exchange is a **polled pull** of setpoint / multi-zone temps / fuel / power / alarms / location, mapped by exact TracKing trailer name.

---

## 9. Conclusion

Smart Yard should connect **directly to Thermo King TracKing**. No other vendor sits in the middle.

The cooling unit on the trailer is not the feed. The feed exists only when **both** are true: a modem in the unit, and a **live TracKing subscription**. Boar’s Head already has Thermo King units; that does **not** mean TracKing is on today. Count trailers by year, modem, and subscription before promising live temperature in the yard.

**For MVP we will:**

- Read only — pull temperature, setpoint, fuel, alarms, and last report time
- Map each trailer by exact TracKing name
- Raise Cold Chain status and exceptions in Smart Yard
- Not change setpoint, not clear alarms, not add extra hardware on the reefer

**Before build starts:** Thermo King / the dealer confirms which trailers are on TracKing and issues read-only login. Until that is in hand, the mock is the demo; the live feed is not.

This is enough to scope the first release. Remaining detail (poll rate, alarm codes, multi-zone) is confirmed during Thermo King onboarding, then the ingest contract is frozen.
