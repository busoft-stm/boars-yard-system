# Smart Yard — Integration Research & MVP

**Date:** Aug 7, 2026  
**Product:** Boar’s Head Smart Yard (Groveport pilot thought exercise)  
**Scope:** Thermo King TracKing · Oracle OTM · OIC / OCI gateways · MVP features  

**Related mock:** `yard-temp-mock/` · `PAGES.md` · cold-chain / Integrations UI  

**Important:** Public Thermo King API specs are partner-gated. OTM/OIC pricing varies by contract. Figures below are **indicative** for planning — validate with Thermo King, Oracle AE, and Boar’s Head IT.

---

## 1. Thermo King Reefer integration

### 1.1 What TracKing is

**TracKing®** is Thermo King’s telematics platform for transport refrigeration units (TRUs) on trailers/trucks. It provides real-time and historical cold-chain and asset data, with optional two-way remote control (setpoint / mode) depending on subscription and hardware.

**Portal:** [tracking.thermoking.com](https://tracking.thermoking.com/)  
**Product:** [TracKing Telematics (NA)](https://www.thermoking.com/na/en/connectedsuite-telematics/tracking-telematics.html)  
**Data sharing:** [Data Integration](https://europe.thermoking.com/applications/connected-solutions/tracking/data-integration)

### 1.2 Capabilities (typical)

| Capability | Description | MVP relevance |
|------------|-------------|---------------|
| Setpoint | Commanded reefer temperature | High — compare to actual |
| Return / supply air temp | Unit air temps | High — excursion detection |
| Zone / probe temps | Up to multi-zone (ambient, probe, supply, return) | High for multi-temp |
| Fuel level % | Reefer fuel | High — low-fuel alerts |
| Alarms / codes | Reefer fault and temp alarms | High — Exceptions |
| Operating mode / power | On/off, continuous / cycle-sentry, etc. | Medium |
| Door events | Door open/close | Medium — temp correlation |
| GPS location | Asset position | Medium on yard (yard GPS may overlap) |
| Runtime / maintenance | Hours, readiness, reports | Later |
| Remote control | Change setpoint / pre-cool | Later (ops policy) |
| Datalogger download | Compliance history | Later |

Partner integrations (Samsara, Motive, Alvys, etc.) commonly sync: **location, setpoint, multi-zone temps, fuel %, power status**.

### 1.3 APIs & access model

| Item | Finding |
|------|---------|
| Integration style | Web-service / data-sharing API into 3rd-party backends |
| Public OpenAPI | **Not self-serve** — credentials issued by Thermo King / dealer |
| Auth | Partner credentials (confirm OAuth vs API key with TK) |
| Direction | Primarily **Thermo King → consumer** (poll or push — confirm with TK) |
| Mapping | Trailer number / asset ID in TK ↔ Smart Yard trailer record (manual mapping common) |

**Action for Boar’s Head:** Request TracKing **API access package**, fleet ID list for Groveport BH-owned reefers, poll limits, alarm code dictionary, and multi-temp zone schema.

### 1.4 Recommended data flow (Smart Yard)

```text
Thermo King TRU  →  TracKing Cloud  →  [Poll / webhook]  →  Smart Yard ingest
                                                              │
                                                              ├─ Normalize → trailer telemetry
                                                              ├─ Map OEM unit ID ↔ trailer #
                                                              ├─ Rules → Exceptions / Cold Chain
                                                              └─ UI: source = TracKing
```

**Ownership rules (align with mock)**
- **BH-owned Thermo King** → prefer TracKing as telemetry source  
- **Carrier** → Lynx / manual / device (out of MVP unless required)  
- **Yard devices (USD)** → gate ID, BLE slot, GPS; temp only if no OEM feed  

### 1.5 Data model (ingest → Smart Yard)

| Field | Source | Use |
|-------|--------|-----|
| `oemUnitId` | TracKing asset ID | Mapping |
| `setpoint` / zone setpoints | TracKing | Target |
| `actual` (primary zone) | Return/supply/probe | Cold Chain |
| `defaultSetpointMin/Max` | Master register | Allowed band |
| `fuelPct` | TracKing | Low-fuel |
| `reeferAlarm` + codes | TracKing alarms | Exceptions |
| `oemLastSyncAt` | Ingest timestamp | Health |
| `telemetrySource` | `thermo_king` | Attribution |

### 1.6 Gaps / risks

- No public API docs without NDAs / partner onboarding  
- Poll frequency vs rate limits (cost + freshness)  
- Alarm code catalog differs by unit generation  
- Two-way control needs safety policy (who can change setpoint)  
- Carrier trailers often **not** on BH TracKing fleet  

---

## 2. Oracle Transportation Management (OTM)

### 2.1 What OTM is (for this program)

**Oracle Fusion Cloud Transportation and Global Trade Management (OTM/GTM)** is the transportation SoR for orders, shipments, equipment, locations, carriers, and often **dock/gate appointments**.

Client context: OTM access may sit with **another IT org** — plan for interface ownership, environments, and change control.

### 2.2 Architecture (integration view)

```text
ERP / Order systems  →  OTM (orders, planning, shipments)
                              │
                              ├─ Locations (DC, docks, gates)
                              ├─ Equipment / trailers
                              ├─ Service providers (carriers)
                              ├─ Appointments (dock/gate windows)
                              └─ Shipment status / stops
                              │
         Inbound ◄────────────┼────────────► Outbound
         (into OTM)           │              (from OTM → Smart Yard)
                              │
                    REST (preferred) · Transmission XML/SOAP · HTTP POST
```

**Official guides**
- [REST APIs for OTM/GTM](https://docs.oracle.com/en/cloud/saas/supply-chain-and-manufacturing/26b/faips/otm-rest-apis.html)  
- [Inbound Integration](https://docs.oracle.com/en/cloud/saas/transportation/24b/otmca/inbound-integration.html)  
- Integration Guide (PDF): Fusion Cloud Transportation Integration Guide  

### 2.3 Integration capabilities

| Method | Use | Notes |
|--------|-----|-------|
| **REST API** | Preferred for automation | JSON/XML; granular resources |
| **Transmission XML** (HTTP/SOAP) | Bulk / legacy capabilities | Use when REST lacks a feature |
| **Async REST** | High volume | `Prefer: respond-async` → 202 + poll status |
| **Batch `transmissions`** | Mixed multi-resource posts | Async only |
| **OAuth client credentials** | Cloud auth | Plus Basic (legacy) |
| **Agents / Notify** | Outbound events | Push status changes to externals |

### 2.4 Objects most relevant to Smart Yard

| OTM concept | Smart Yard use |
|-------------|----------------|
| **Location** | Groveport DC, gate, dock doors |
| **Equipment / SEquipment** | Trailer identity, SCAC/equipment ID |
| **Shipment / stops** | Inbound/outbound visit context |
| **Appointment** | Gate/dock time windows |
| **Order / Order Release / TransOrder** | What is moving (later MVP+) |
| **Service Provider** | Carrier master |
| **Refnums** | Cross-refs (BOL, trailer #, TK unit) |

**REST examples:** Appointments (`/appointments`), equipment on shipments, locations, shipment status updates.

### 2.5 Workflows Smart Yard should align to

1. **Appointment scheduled** (auto / manual / integration) → Smart Yard shows expected arrivals  
2. **Gate arrival / check-in** → Smart Yard visit opens; optionally notify OTM shipment stop status  
3. **On yard** (park / dock) → local yard SoR; optional status ping to OTM  
4. **Gate departure** → close visit; push departed / delivered milestone to OTM if agreed  

**Principle (already in mock):**  
OTM = **who / when / shipment identity** · Smart Yard = **where on yard / temp / exceptions** · Do **not** replace OTM.

### 2.6 Gaps / risks

- Separate IT org for OTM → long lead times, limited env access  
- REST vs Transmission feature gaps (Oracle still adding REST parity)  
- Domain GID formats (`DOMAIN.XID`) and master-data alignment  
- Appointment model may or may not match BH dock practice — confirm  

---

## 3. OIC / OCI gateways — environment & cost

### 3.1 Clarifying “CGIC”

**CGIC** is not a standard Oracle product name. For this plan we treat it as:

| Likely intent | Oracle product |
|---------------|----------------|
| Integration middleware | **Oracle Integration Cloud (OIC)** Gen 3 |
| Cloud hosting / network | **Oracle Cloud Infrastructure (OCI)** |
| API edge | **OCI API Gateway** |
| SaaS-only OIC SKU | **OIC for Oracle SaaS (OIC4SaaS)** — if eligible |

Confirm naming with Oracle AE (sometimes teams say “cloud gateway” for OCI API Gateway + private endpoints / FastConnect).

### 3.2 Why OIC for OTM

Recommended pattern when OTM is Fusion Cloud SaaS:

```text
Thermo King TracKing ──poll──► Smart Yard backend
                                      ▲
OTM Cloud ──REST/notify──► OIC ───────┘
                ▲
                └── optional status updates from Smart Yard via OIC
```

**OIC roles**
- Authenticate to OTM (OAuth)  
- Map OTM appointments / equipment / shipment status → Smart Yard canonical events  
- Throttle, retry, dead-letter, observability  
- Isolate BH Smart Yard from OTM credential sprawl  

**When OIC may be skippable (MVP risk):**  
Direct Smart Yard → OTM REST if BH IT allows a dedicated integration user and network path. Still recommend OIC if Oracle estate already standardizes on it or another org owns OTM connectivity.

### 3.3 Recommended environment specification

| Layer | Dev / POC | Pilot (Groveport) | Notes |
|-------|-----------|-------------------|--------|
| **OIC** | 1× Standard or Enterprise, 1 message pack | 1× Enterprise (if B2B later) or Standard, 1–2 packs | Prefer **separate** non-prod instance if budget allows |
| **OCI tenancy** | Shared BH or partner tenancy | Same | Region near US-East for Groveport |
| **OCI API Gateway** | Optional for Smart Yard public APIs | Yes if exposing APIs to mobile / partners | Per-request billing |
| **Smart Yard app** | App + DB (PaaS or container) | HA optional for pilot | Outside OTM |
| **Secrets** | OCI Vault / OIC connections | Same | TK + OTM credentials |
| **Network** | Public HTTPS + allowlists | Private endpoint / FastConnect if required by IT | Confirm with OTM org |
| **Observability** | OIC activity stream + app logs | + alarms on sync lag | Align to TracKing freshness SLAs |

**Connectivity checklist**
- [ ] OTM REST base URL + OAuth client  
- [ ] Outbound notify from OTM agents → OIC endpoint (if push)  
- [ ] Thermo King API endpoint + credentials  
- [ ] Mapping tables: trailer # ↔ OTM equipment GID ↔ TK unit ID  

### 3.4 Approximate infrastructure & licensing cost (USD, indicative)

Rates change; validate in [Oracle Cost Estimator](https://www.oracle.com/cloud/costestimator/) and AE quote. Third-party published figures (2025–2026):

#### OIC (Gen 3) — message packs

| Edition | Capacity | Approx PAYG rate | Idle baseline (1 pack, 24×7) |
|---------|----------|------------------|------------------------------|
| **Standard** | 5,000 msgs/hour | ~**$0.65 / hour** | ~**$5.7k / year** |
| **Enterprise** | 5,000 msgs/hour | ~**$1.29 / hour** | ~**$11.3k / year** |
| **BYOL** | 20,000 msgs/hour | ~40% of new-license rate (typical) | Confirm contract |
| **OIC4SaaS** | 1M msgs/**month** pack | Quote | Predictable monthly if eligible |

Billing is typically **capacity while instance is running**, not only busy messages — budget for always-on pilot.

**Pilot sizing guess (low volume)**  
- ~1 OTM sync every 5–15 min + event bursts  
- Likely **1 message pack** if flows are efficient  
- Retries can inflate usage 20–40% — size peak **msgs/hour**, not only monthly total  

#### OCI API Gateway (if used)

| Component | Model | Order of magnitude |
|-----------|--------|--------------------|
| API Gateway | Per million requests + gateway deployment | Usually **low hundreds $/month** at pilot traffic |

#### Other OCI (illustrative pilot)

| Item | Monthly ballpark |
|------|------------------|
| Compute / container for Smart Yard API | $150–600 |
| Managed DB / storage | $100–400 |
| Vault, monitoring, egress | $50–200 |
| **Subtotal app infra** | **~$300–1,200 / month** |

#### Thermo King

| Item | Notes |
|------|-------|
| TracKing subscription | Already fleet-side (dealer quote) |
| API / data-sharing access | Often included or add-on — **ask dealer** |
| Integration project | Partner / SI effort |

#### Year-1 planning envelope (integration only, excl. OTM SaaS license)

| Scenario | OIC | API GW + OCI app | SI / build | **Rough year-1** |
|----------|-----|------------------|------------|------------------|
| **Lean POC** (OIC Standard 1 pack, shared env) | ~$6–8k | ~$4–8k | $40–80k | **~$50–100k** |
| **Pilot** (OIC Ent or Std always-on + nonprod) | ~$12–25k | ~$8–15k | $100–200k | **~$120–240k** |
| **Enterprise rollout prep** (prod+nonprod, DR options) | $25k+ | $15k+ | $200k+ | **$250k+** |

**Not included:** OTM/GTM SaaS licenses, Thermo King hardware, BH internal IT labor, Carrier Lynx.

---

## 4. MVP feature list — Smart Yard + Thermo King + OTM + Cold Chain

**MVP goal (Groveport):** One **Smart Yard** initial release that integrates **Thermo King Reefer**, **Oracle OTM**, and **Cold Chain**. Enhance OTM and TracKing — do not replace them.

Authoritative numbered list: [`SMART_YARD_MVP_FEATURE_LIST.md`](./SMART_YARD_MVP_FEATURE_LIST.md).

### 4.1 In scope (MVP) — four essential areas

#### A. Smart Yard — trailer, devices, visit
1. Trailer register; map OTM ID + Thermo King unit ID; setpoint range; telemetry source  
2. Assign/unassign trailer device; capability-gated alerts  
3. Gate check-in/out, parking slot, visit statuses, dashboard, roles  

#### B. Thermo King Reefer (TracKing)
4. Ingest setpoint, actual temp, fuel, alarms for mapped BH units  
5. Scheduled + manual Sync TracKing; OEM feed on trailer detail; stale-feed SLA  
6. Integrations health for TracKing  

#### C. Oracle OTM
7. Sync appointments / expected arrivals for Groveport  
8. Sync identity & carrier; show refs on Gate & Trailer  
9. Integrations health for OTM; optional gate-in/out push  

#### D. Cold Chain
10. Actual vs setpoint range → In range / Warming / Excursion / No signal  
11. Cold Chain board, KPIs, filters, temp history  
12. Auto exceptions (excursion, warming, reefer alarm, low fuel, stale) + queue + playbooks + QA hold  

### 4.2 Explicitly out of MVP (phase 2+)

| Defer | Why |
|-------|-----|
| Carrier Lynx production feed | BH TK first |
| Two-way TracKing remote setpoint control | Safety / policy |
| Full dock optimization / YMS replace | Optional dock path only |
| Full AI Insights productization | Demo-only today |
| Multi-DC / multi-yard | Groveport pilot |
| Replacing OTM appointment UI | Enhance only |
| Full infrastructure install automation | Map + inventory enough for pilot |

### 4.3 MVP success criteria

| Metric | Target (pilot) |
|--------|----------------|
| BH reefers with TracKing mapped + setpoint range | ≥ agreed Groveport set |
| OTM identity + appointments at Gate / Trailer | Groveport location sync |
| Temp freshness | ≤ 5–15 min (confirm TK limits) |
| Actual vs range status | In range / Warming / Excursion / No signal |
| Excursion / alarm / low fuel / stale → Exception | Automatic within 1 poll cycle |
| QA hold available | Product-at-risk path |
| Gate check-in uses OTM identity | No duplicate master as SoR |
| OTM remains planning SoR; TK remains reefer SoR | Boundary held |
| Users trained | Gate + QA + Ops for Groveport |

### 4.4 Delivery slices (suggested)

| Slice | Weeks (indicative) | Outcome |
|-------|--------------------|---------|
| **0. Access** | 2–6 | TK API + OTM credentials (may be another IT org) |
| **1. Smart Yard foundations** | 3–4 | Register, TK + OTM mapping, devices, roles |
| **2. Thermo King** | 3–5 | Ingest, OEM block, Sync TracKing |
| **3. Oracle OTM** | 4–6 | Appointments & identity via OIC or REST |
| **4. Cold Chain** | 3–4 | Board, status, exceptions, QA hold |
| **5. Yard + harden** | 3–4 | Gate, slots, dashboard, SLAs, training |

*Calendar depends heavily on external API access (TK + OTM IT).*

### 4.5 Traceability to current mock

| MVP item | Already mocked in `yard-temp-mock` |
|----------|-------------------------------------|
| TracKing source / sync / OEM block | Cold Chain, Trailer detail, Integrations |
| OTM sync button / Integrations card | Trailers, Integrations |
| Setpoint range | Trailer register |
| Exceptions · TracKing | Exceptions |
| Gate / Yards / Docks / Devices | Present (demo data) |

Next build step: replace demo sync with **real ingest services** behind the same UI contracts.

---

## 5. Recommended next actions

1. **Thermo King:** Request API onboarding + Groveport fleet asset list + alarm dictionary.  
2. **OTM IT org:** Confirm Fusion OTM version, REST availability, appointment usage, OAuth, and whether **OIC is mandatory**.  
3. **Oracle AE:** Cost Estimator run for OIC Standard vs Enterprise × env count; confirm OIC4SaaS eligibility.  
4. **Clarify “CGIC”** with stakeholders → map to OIC + OCI API Gateway (or other named product).  
5. **Workshop:** Approve MVP in/out list and SoR boundaries (OTM vs Smart Yard vs TracKing).  
6. **Architecture decision:** OIC-mediated OTM vs direct REST for pilot.

---

## 6. References

- Thermo King TracKing: https://www.thermoking.com/na/en/connectedsuite-telematics/tracking-telematics.html  
- Thermo King data integration: https://europe.thermoking.com/applications/connected-solutions/tracking/data-integration  
- OTM REST overview: https://docs.oracle.com/en/cloud/saas/supply-chain-and-manufacturing/26b/faips/otm-rest-apis.html  
- OTM inbound integration: https://docs.oracle.com/en/cloud/saas/transportation/24b/otmca/inbound-integration.html  
- OIC license types: https://docs.oracle.com/en/cloud/paas/application-integration/oracle-integration-oci/license-types.html  
- Oracle Integration pricing: https://www.oracle.com/integration/pricing/  
- Project pages / flow: `yard-temp-mock/PAGES.md`
