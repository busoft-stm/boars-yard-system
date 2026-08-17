#!/usr/bin/env python3
"""Build MVP_Feature_userwise.pptx from revised MVP by role content."""

import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

BASE = "/Users/mani/mani/projects/Presales/boarshead/yard-temp-mock/docs"
OUT = os.path.join(BASE, "MVP_Feature_userwise.pptx")

BURGUNDY = RGBColor(0x6B, 0x1C, 0x23)
DARK = RGBColor(0x1A, 0x1A, 0x1A)
GRAY = RGBColor(0x4A, 0x4A, 0x4A)
MUTED = RGBColor(0x6E, 0x6E, 0x6E)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
CREAM = RGBColor(0xF7, 0xF1, 0xEF)
CARD = RGBColor(0xFA, 0xF7, 0xF6)
BORDER = RGBColor(0xDD, 0xD0, 0xCE)
TOTAL = 16


def set_run(run, size=18, bold=False, color=DARK, font="Calibri"):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    run.font.name = font


def add_rect(slide, l, t, w, h, fill):
    s = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(l), Inches(t), Inches(w), Inches(h)
    )
    s.fill.solid()
    s.fill.fore_color.rgb = fill
    s.line.fill.background()


def footer(slide, n):
    add_rect(slide, 0, 7.15, 13.333, 0.22, BURGUNDY)
    fb = slide.shapes.add_textbox(Inches(0.4), Inches(7.15), Inches(10), Inches(0.22))
    r = fb.text_frame.paragraphs[0].add_run()
    set_run(r, 10, False, WHITE)
    r.text = "Smart Yard Management  ·  Boar's Head  ·  Confidential"
    pn = slide.shapes.add_textbox(Inches(11.2), Inches(7.15), Inches(1.8), Inches(0.22))
    p2 = pn.text_frame.paragraphs[0]
    p2.alignment = PP_ALIGN.RIGHT
    r2 = p2.add_run()
    set_run(r2, 10, False, WHITE)
    r2.text = f"{n}  /  {TOTAL}"


def header(slide, kicker, title):
    add_rect(slide, 0, 0, 13.333, 1.15, BURGUNDY)
    kb = slide.shapes.add_textbox(Inches(0.5), Inches(0.12), Inches(12), Inches(0.35))
    r = kb.text_frame.paragraphs[0].add_run()
    set_run(r, 14, True, WHITE)
    r.text = kicker.upper()
    tb = slide.shapes.add_textbox(Inches(0.5), Inches(0.42), Inches(12), Inches(0.65))
    r2 = tb.text_frame.paragraphs[0].add_run()
    set_run(r2, 28, True, WHITE)
    r2.text = title


def add_card(slide, l, t, w, h):
    c = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(l), Inches(t), Inches(w), Inches(h)
    )
    c.fill.solid()
    c.fill.fore_color.rgb = CARD
    c.line.color.rgb = BORDER


def textbox_lines(slide, l, t, w, h, lines, default_size=13):
    tb = slide.shapes.add_textbox(Inches(l), Inches(t), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(lines):
        if isinstance(item, str):
            text, sz, bold, col = item, default_size, False, DARK
        else:
            text, sz, bold, col = item
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = text
        for run in p.runs:
            set_run(run, sz, bold, col)
        p.space_after = Pt(3)
    return tb


def role_slide(slide, bullets_lines, flow_lines):
    textbox_lines(slide, 0.5, 1.32, 7.4, 5.55, bullets_lines, 14)
    add_card(slide, 8.1, 1.35, 4.7, 5.5)
    lines = [("User flow", 14, True, BURGUNDY), ("", 4, False, DARK)] + flow_lines
    textbox_lines(slide, 8.25, 1.48, 4.4, 5.2, lines, 12)


def build():

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    def new_content(kicker, title, n, body):
        slide = prs.slides.add_slide(blank)
        header(slide, kicker, title)
        body(slide)
        footer(slide, n)

    # Slide 1 — Title
    s = prs.slides.add_slide(blank)
    add_rect(s, 0, 0, 13.333, 7.5, CREAM)
    add_rect(s, 0, 0, 13.333, 0.08, BURGUNDY)
    for y, text, sz, bold, col in [
        (2.0, "BOAR'S HEAD  ·  PILOT YARD", 16, True, BURGUNDY),
        (2.55, "Smart Yard Management", 40, True, DARK),
        (3.45, "MVP Feature List", 24, False, GRAY),
        (
            4.05,
            "Oracle OTM  ·  Thermo King  ·  One Yard",
            16,
            False,
            MUTED,
        ),
        (4.65, "August 2026  ·  Confidential", 14, False, MUTED),
    ]:
        tb = s.shapes.add_textbox(Inches(0.8), Inches(y), Inches(11.5), Inches(0.7))
        r = tb.text_frame.paragraphs[0].add_run()
        set_run(r, sz, bold, col)
        r.text = text
    footer(s, 1)

    # Slide 2 — Context
    new_content(
        "Context",
        "Why this release",
        2,
        lambda sl: textbox_lines(
            sl,
            0.63,
            1.35,
            11.8,
            5.5,
            [
                "•  Pilot yard first — temperature monitoring is the primary MVP requirement.",
                "•  Smart Yard does not replace Oracle OTM. OTM stays the source for transportation identity; sync trailer details first, appointments later.",
                "•  Thermo King TracKing is proposed for reefer health. Validate hardware, active subscription, and API access before go-live.",
                "•  Demo uses simulated sync today. MVP keeps the same screens with real OTM and TracKing feeds.",
                "•  Read-only on the reefer — Smart Yard does not change setpoints or clear alarms.",
                "•  Who owns what: Oracle OTM → Who / When · TracKing → Reefer Health · Smart Yard → Where / Cold Chain / Exceptions",
            ],
            16,
        ),
    )

    # Slide 3 — Systems
    def body3(sl):
        cols = [
            (
                "Oracle OTM",
                "Who / When",
                [
                    "Trailer / carrier identity",
                    "Appointments (later phase)",
                    "Shipment references",
                    "Transportation planning",
                    "",
                    "Used in parallel.",
                ],
            ),
            (
                "Thermo King TracKing",
                "Reefer Health",
                [
                    "Actual temperature",
                    "Setpoint",
                    "Fuel, when available",
                    "Reefer alarms",
                    "Last telemetry / report time",
                    "",
                    "Proposed — hardware + active service + integration access.",
                    "Smart Yard pulls data from TracKing directly.",
                ],
            ),
            (
                "Smart Yard",
                "Where / What needs attention",
                [
                    "Gate check-in / check-out",
                    "Yard slot",
                    "Trailer status",
                    "Cold Chain status",
                    "Exceptions",
                    "QA / Yard Ops workflow",
                    "",
                    "Smart Yard does not command the reefer.",
                ],
            ),
        ]
        for i, (name, sub, items) in enumerate(cols):
            l = 0.5 + i * 4.2
            add_card(sl, l, 1.4, 3.9, 5.4)
            lines = [(name, 18, True, BURGUNDY), (sub, 14, True, GRAY), ("", 6, False, DARK)] + items
            textbox_lines(sl, l + 0.2, 1.55, 3.5, 5.1, lines, 12)

    new_content("Systems", "Who owns what", 3, body3)

    # Slide 4 — Roles (2x2 + Site Lead full width)
    def body4(sl):
        roles = [
            (
                0.5,
                1.35,
                6.0,
                2.0,
                "Platform Admin",
                "Full site access · Configure & support",
                [
                    "Every Gate, Yard Ops, and QA action",
                    "Users and roles (Admin-only)",
                    "OTM and TracKing integration",
                    "Trailer / TracKing mapping",
                ],
            ),
            (
                6.8,
                1.35,
                6.0,
                2.0,
                "Gate",
                "Check-in & check-out",
                [
                    "Verify OTM appointment / trailer identity",
                    "Capture seal and lane",
                    "Assign Trailer Device when required",
                    "Hand off to Yard Ops for parking",
                ],
            ),
            (
                0.5,
                3.45,
                6.0,
                2.0,
                "Yard Ops",
                "Move & respond",
                [
                    "Assign / move parking slots",
                    "Monitor temperature on the lot",
                    "Support QA during investigation",
                    "Own low-fuel alerts",
                ],
            ),
            (
                6.8,
                3.45,
                6.0,
                2.0,
                "QA",
                "Cold Chain owner",
                [
                    "Own temperature monitoring",
                    "Own temperature exceptions",
                    "Inspect and apply QA hold",
                    "Person closes the task",
                ],
            ),
            (
                0.5,
                5.55,
                12.3,
                1.25,
                "Site Lead — Optional",
                "Oversight & escalation",
                [
                    "Dashboard visibility · Monitor open exceptions · Escalate missed SLAs",
                    "Handoff: escalate to QA or Yard Ops — whoever owns the open exception",
                ],
            ),
        ]
        for l, t, w, h, name, sub, items in roles:
            add_card(sl, l, t, w, h)
            lines = [(name, 14, True, BURGUNDY), (sub, 11, True, GRAY), ("", 3, False, DARK)] + [
                f"•  {x}" for x in items
            ]
            textbox_lines(sl, l + 0.12, t + 0.06, w - 0.24, h - 0.1, lines, 10)

    new_content("Roles", "Who does what on the yard", 4, body4)

    # Slide 5 — Six steps (2 rows x 3)
    def body5(sl):
        steps = [
            (
                "1",
                "PREPARE",
                "Platform Admin",
                [
                    "Validate TracKing hardware + subscription",
                    "Map TracKing unit → Trailer",
                    "Sync OTM trailer identity",
                ],
            ),
            (
                "2",
                "ARRIVE",
                "Gate",
                [
                    "Trailer arrives · identity verification",
                    "Gate check-in · Seal / lane",
                    "Assign Trailer Device if required",
                    "Hand off → Yard Ops",
                ],
            ),
            (
                "3",
                "PARK",
                "Yard Ops",
                ["Assign / confirm yard slot", "Trailer becomes In Yard"],
            ),
            (
                "4",
                "MONITOR",
                "QA + Yard Ops",
                [
                    "TracKing sync · Actual vs setpoint",
                    "Fuel · Reefer alarms · Freshness",
                    "QA owns board · Yard Ops on lot",
                ],
            ),
            (
                "5",
                "EXCEPTION",
                "QA / Yard Ops",
                [
                    "Temperature → QA (Yard Ops on lot)",
                    "Reefer alarm → QA",
                    "Fuel → Yard Ops",
                    "No Signal → QA / Admin",
                    "QA hold if product at risk",
                ],
            ),
            (
                "6",
                "DEPART",
                "Gate",
                [
                    "Recover / unassign device if used",
                    "Gate exit · Optional OTM gate-out",
                    "Trailer → Off Site",
                ],
            ),
        ]
        for i, (num, title, owner, subs) in enumerate(steps):
            row, col = divmod(i, 3)
            l = 0.5 + col * 4.15
            t = 1.45 + row * 2.75
            w, h = 3.85, 2.45
            add_card(sl, l, t, w, h)
            lines = [
                (num, 20, True, BURGUNDY),
                (title, 13, True, DARK),
                (owner, 10, True, GRAY),
                ("", 3, False, DARK),
            ] + subs
            textbox_lines(sl, l + 0.1, t + 0.1, w - 0.2, h - 0.15, lines, 9)
            if col < 2:
                tb = sl.shapes.add_textbox(Inches(l + w - 0.05), Inches(t + 1.0), Inches(0.35), Inches(0.35))
                r = tb.text_frame.paragraphs[0].add_run()
                set_run(r, 16, True, BURGUNDY)
                r.text = "→"
            elif row == 0:
                tb = sl.shapes.add_textbox(Inches(l + w / 2 - 0.15), Inches(t + h + 0.02), Inches(0.35), Inches(0.35))
                r = tb.text_frame.paragraphs[0].add_run()
                set_run(r, 16, True, BURGUNDY)
                r.text = "↓"

    new_content("End to end", "A visit in six steps", 5, body5)

    # Slide 6 — Platform Admin
    new_content(
        "Role",
        "Platform Admin — Full site access",
        6,
        lambda sl: role_slide(
            sl,
            [
                ("Full site access — every Gate, Yard Ops, and QA action, plus users and integrations.", 15, True, BURGUNDY),
                ("Administration (Admin-only)", 14, True, BURGUNDY),
                "•  Users and roles · Site configuration · Integration configuration",
                ("TracKing", 14, True, BURGUNDY),
                "•  Validate connection · Map unit → trailer · Monitor health · Resolve unmapped / stale feeds",
                ("OTM", 14, True, BURGUNDY),
                "•  Configure connection · Review sync · Validate appointment / identity data",
                ("Operational", 14, True, BURGUNDY),
                "•  Can check in, park, monitor Cold Chain, run exception playbook, gate exit",
                ("Important: Platform Admin does not command the reefer.", 14, True, BURGUNDY),
            ],
            [
                "Sign in",
                "↓",
                "Users and roles / setup",
                "↓",
                "Any site page",
                "(Gate, Yard Ops, or QA work)",
                "↓",
                "Monitor temperature",
                "↓",
                "Excursion?",
                "Yes → Exception playbook",
                "No  → Full site access",
            ],
        ),
    )

    # Slide 7 — Gate
    new_content(
        "Role",
        "Gate — Identity, Check-in & Exit",
        7,
        lambda sl: role_slide(
            sl,
            [
                "Uses Oracle OTM identity — no second shipment list. Appointment sync can follow later.",
                ("Inbound", 14, True, BURGUNDY),
                "•  Inbound queue · Receive trailer / identity record · Validate against OTM",
                "•  Capture seal · Select lane · Assign Trailer Device if required · Complete gate-in",
                "•  Trailer identity and shipment refs visible at check-in",
                ("Parking handoff", 14, True, BURGUNDY),
                "•  Optional slot at gate · Otherwise hand off → Yard Ops",
                ("Outbound", 14, True, BURGUNDY),
                "•  Outbound queue · Validate departure · Recover device · Gate exit · Optional OTM gate-out",
                ("Result: Trailer → Off Site", 14, True, BURGUNDY),
            ],
            [
                "Sign in",
                "↓",
                "Inbound queue",
                "↓",
                "Match Oracle OTM",
                "↓",
                "Check-in and device",
                "↓",
                "Park now?",
                "Yes → Assign slot",
                "No  → Handoff Yard Ops",
                "↓",
                "On site",
                "↓",
                "Outbound queue",
                "↓",
                "Gate exit → Departed",
            ],
        ),
    )

    # Slide 8 — Yard Ops
    new_content(
        "Role",
        "Yard Ops — Park, Move & Respond",
        8,
        lambda sl: role_slide(
            sl,
            [
                ("Yard management", 14, True, BURGUNDY),
                "•  Zone / slot map · Assign / move trailer · Maintain occupancy · Monitor dwell",
                "•  See Gate arrivals that still need a slot",
                ("Cold Chain support", 14, True, BURGUNDY),
                "•  View temperature on Cold Chain and Dashboard",
                "•  Warming / Excursion → go to trailer · Support QA investigation",
                ("Fuel — under 25% → Yard Ops (60 min SLA)", 14, True, BURGUNDY),
                "•  Investigate · Take action · Resolve low-fuel exception",
                ("Important: QA owns temperature disposition and QA hold.", 14, True, BURGUNDY),
            ],
            [
                "Sign in",
                "↓",
                "Park and move",
                "↓",
                "Watch temperature",
                "↓",
                "In range?",
                "Yes → Keep map current",
                "No  → Support QA on lot",
                "↓",
                "Low fuel?",
                "Yes → Fuel exception",
                "No  → Ready for Gate",
            ],
        ),
    )

    # Slide 9 — QA
    new_content(
        "Role",
        "QA — Cold Chain & Temperature Exceptions",
        9,
        lambda sl: role_slide(
            sl,
            [
                ("Monitor", 14, True, BURGUNDY),
                "•  Actual temp · Setpoint range · Status · Freshness · Reefer alarms",
                "•  Status: In Range · Warming · Excursion · No Signal",
                ("Exception workflow", 14, True, BURGUNDY),
                "Notified → Assign → Inspect → QA Hold if required → Resolve → Resume",
                ("Ownership — Excursion 15 min · Warming 45 min · Reefer alarm 15 min", 13, True, GRAY),
                "•  Temperature and reefer alarm → QA · Yard Ops supports on the lot",
                "•  No Signal → QA / Admin investigation",
                ("Critical: A green TracKing reading does not auto-close the task. A person must resolve it.", 13, True, BURGUNDY),
            ],
            [
                "Sign in",
                "↓",
                "Monitor temperature",
                "↓",
                "Status?",
                "In range → Keep watching",
                "Out of range → Auto-exception",
                "↓",
                "Assign and inspect",
                "↓",
                "Product at risk?",
                "Yes → QA hold",
                "No  → Person resolves",
                "↓",
                "Keep watching",
            ],
        ),
    )

    # Slide 10 — Site Lead
    new_content(
        "Role",
        "Site Lead — Optional Oversight",
        10,
        lambda sl: role_slide(
            sl,
            [
                ("Analytics, Reports, and Insights are not in the first release.", 14, True, BURGUNDY),
                ("Dashboard", 14, True, BURGUNDY),
                "•  Trailers on site · Excursions · Open exceptions · Low fuel · Ownership · SLA status",
                ("Actions", 14, True, BURGUNDY),
                "•  Review performance · Identify overdue items · Escalate missed response times",
                ("Not responsible for", 14, True, BURGUNDY),
                "•  TracKing setup · OTM integration · Routine gate ops · QA inspection closure",
            ],
            [
                "Sign in",
                "↓",
                "Dashboard",
                "↓",
                "Exception open?",
                "No  → Jump to a page",
                "Yes → See QA or Yard Ops",
                "↓",
                "Response time missed?",
                "Yes → Escalate",
                "No  → Watch until clear",
                "↓",
                "Dashboard",
            ],
        ),
    )

    # Slide 11 — Automation
    def body11(sl):
        textbox_lines(
            sl,
            0.6,
            1.35,
            5.5,
            3.0,
            [
                "TracKing",
                ("↓", 16, True, BURGUNDY),
                "Poll / Sync",
                ("↓", 16, True, BURGUNDY),
                "Normalize telemetry",
                ("↓", 16, True, BURGUNDY),
                "Evaluate temperature · setpoint · alarm · fuel · freshness",
                ("↓", 16, True, BURGUNDY),
                "Cold Chain Status → Exception",
            ],
            14,
        )
        rows = [
            ("Condition", "Exception", "SLA", "Owner"),
            ("Excursion", "Temperature", "15 min", "QA · Yard Ops on lot"),
            ("Warming", "Temperature", "45 min", "QA · Yard Ops on lot"),
            ("Reefer alarm", "Reefer", "15 min", "QA"),
            ("Fuel < 25%", "Low Fuel", "60 min", "Yard Ops"),
            ("Stale / No Signal", "Telemetry", "45 min", "QA / Admin"),
        ]
        lines = []
        for i, row in enumerate(rows):
            text = "   ".join(f"{a:<22}" for a in row)
            lines.append((text, 12, i == 0, DARK))
        textbox_lines(sl, 6.2, 1.35, 6.6, 3.0, lines)
        textbox_lines(
            sl,
            0.6,
            4.45,
            12,
            2.4,
            [
                ("Important", 16, True, DARK),
                "Automation creates, tags and notifies.",
                "Playbook: Notified → Assign → Inspect → Resolve → Resume. QA hold if product is at risk.",
                "It does NOT:",
                "•  Change setpoint",
                "•  Clear reefer alarm",
                "•  Close QA exception automatically",
            ],
            14,
        )

    new_content("Automation", "TracKing → Smart Yard Exception Automation", 11, body11)

    # Slide 12 — TracKing readiness
    def body12(sl):
        y = 1.4
        for title, desc in [
            ("1. HARDWARE", "Compatible TracKing telematics hardware installed"),
            ("2. SUBSCRIPTION", "Active TracKing service"),
            ("3. INTEGRATION ACCESS", "Thermo King web-service / API access available"),
        ]:
            tb = sl.shapes.add_textbox(Inches(1.8), Inches(y), Inches(9.8), Inches(0.5))
            p = tb.text_frame.paragraphs[0]
            r = p.add_run()
            set_run(r, 17, True, BURGUNDY)
            r.text = title
            r2 = p.add_run()
            set_run(r2, 15, False, DARK)
            r2.text = f"   —   {desc}"
            y += 0.5
            if title != "3. INTEGRATION ACCESS":
                arr = sl.shapes.add_textbox(Inches(6.5), Inches(y), Inches(0.5), Inches(0.3))
                r3 = arr.text_frame.paragraphs[0].add_run()
                set_run(r3, 18, True, BURGUNDY)
                r3.text = "↓"
                y += 0.35
        res = sl.shapes.add_textbox(Inches(3.5), Inches(y + 0.05), Inches(6.5), Inches(0.45))
        r = res.text_frame.paragraphs[0].add_run()
        set_run(r, 18, True, BURGUNDY)
        r.text = "TRACKING CONNECTED"
        textbox_lines(
            sl,
            0.63,
            4.35,
            11.8,
            2.5,
            [
                ("If not ready", 15, True, BURGUNDY),
                "Hardware missing  →  Approved retrofit · yard Trailer Device · manual temperature entry",
                "Subscription inactive  →  Activate / renew TracKing service",
                "API access unavailable  →  Thermo King / IT onboarding for read-only web-service access",
                ("", 4, False, DARK),
                "Trailer Device: yard-assigned tag for RFID/GPS/temp when TracKing is not the primary feed.",
            ],
            14,
        )

    new_content("Readiness", "TracKing READINESS", 12, body12)

    # Slide 13 — Later phases
    new_content(
        "Scope",
        "Planned for Later Phases",
        13,
        lambda sl: textbox_lines(
            sl,
            0.63,
            1.35,
            11.8,
            5.5,
            [
                ("Future Enhancements", 16, True, BURGUNDY),
                "•  Carrier Lynx production feed",
                "•  Full dock workflow",
                "•  BLE parking recommendation · GPS / BLE yard positioning",
                "•  Mobile application · Reports / Analytics / Insights",
                "•  Remote reefer setpoint · Remote alarm control",
                "•  Multi-yard / multi-DC · Additional telematics providers",
                "•  Device lifecycle · Infrastructure map · Movements log",
                "•  Executive / read-only role · Replace OTM appointment UI",
                ("", 6, False, DARK),
                "Do not replace Oracle OTM.",
                "Future direction: Deepen OTM integration while keeping OTM as the planning system of record.",
            ],
            16,
        ),
    )

    # Slide 14 — Success criteria (3 rows: 2+2+1 full width governance)
    def body14(sl):
        sections = [
            (0.5, 1.35, 6.0, 1.85, "INTEGRATION", [
                "Pilot candidate trailers identified",
                "TracKing hardware validated · subscriptions confirmed",
                "API / web-service access established",
                "TracKing units mapped to trailers",
            ]),
            (6.7, 1.35, 6.0, 1.85, "OPERATIONS", [
                "OTM trailer identity visible at Gate",
                "Check-in against OTM identity",
                "Trailer assigned to yard slot",
                "Gate exit completed · optional OTM gate-out",
            ]),
            (0.5, 3.35, 6.0, 1.85, "COLD CHAIN", [
                "Actual temperature from TracKing (target poll 5–15 min)",
                "Setpoint available · freshness visible",
                "Reefer alarms visible · fuel where supported",
            ]),
            (6.7, 3.35, 6.0, 1.85, "EXCEPTIONS", [
                "Excursion · reefer alarm · low fuel · stale feed create exceptions",
                "QA can inspect, hold and resolve",
                "Person closes task — not auto-closed on green feed",
            ]),
            (0.5, 5.35, 12.2, 1.55, "GOVERNANCE", [
                "Oracle OTM remains the planning System of Record.",
                "Thermo King TracKing remains the reefer telemetry System of Record.",
                "Smart Yard manages yard operations, Cold Chain status and exceptions.",
            ]),
        ]
        for l, t, w, h, title, items in sections:
            add_card(sl, l, t, w, h)
            lines = [(title, 13, True, BURGUNDY), ("", 3, False, DARK)] + [f"•  {x}" for x in items]
            textbox_lines(sl, l + 0.12, t + 0.06, w - 0.24, h - 0.1, lines, 11)

    new_content("Success criteria", "When is the MVP successful?", 14, body14)

    # Slide 15 — Next steps
    new_content(
        "Next step",
        "Pilot — Next Steps",
        15,
        lambda sl: textbox_lines(
            sl,
            0.63,
            1.35,
            11.8,
            5.5,
            [
                "1.  Identify candidate Thermo King trailers",
                "2.  Validate hardware + subscription",
                "3.  Obtain TracKing read-only integration access",
                "4.  Map TracKing units to Smart Yard trailers",
                "5.  Validate temperature data with QA",
                "6.  Run operational pilot",
                ("", 6, False, DARK),
                "Until TracKing access is confirmed, the mock remains the demo.",
                ("", 6, False, DARK),
                ("Final MVP principle", 16, True, BURGUNDY),
                "Register / OTM Sync  →  Map Thermo King  →  Gate In  →  Park  →  TracKing Sync  →  Cold Chain  →  Exception if Needed  →  Gate Out",
            ],
            18,
        ),
    )

    # Slide 16 — Overview / key takeaways
    def body16(sl):
        takes = [
            (0.5, 1.35, "01", "Temperature first", "Pilot yard. Cold Chain is the primary MVP requirement."),
            (6.7, 1.35, "02", "Do not replace Oracle OTM", "OTM stays identity / planning. Sync trailer details first; appointments later."),
            (0.5, 3.15, "03", "TracKing for reefer health", "Modem + live subscription + API access. Smart Yard pulls data directly. Read-only."),
            (6.7, 3.15, "04", "Roles stay clear", "QA owns temperature. Yard Ops owns fuel and on-lot support. Gate owns in/out. Admin has full access."),
            (0.5, 4.95, "05", "A person closes exceptions", "Automation creates and notifies. It does not change setpoint, clear alarms, or auto-close."),
            (6.7, 4.95, "06", "Confirm TracKing, then pilot", "Until read-only access is in hand, the mock remains the demo."),
        ]
        for l, t, num, title, body in takes:
            add_card(sl, l, t, 6.0, 1.65)
            tb = sl.shapes.add_textbox(Inches(l + 0.18), Inches(t + 0.12), Inches(5.64), Inches(1.4))
            tf = tb.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.text = num
            for run in p.runs:
                set_run(run, 12, True, BURGUNDY)
            p.space_after = Pt(2)
            p2 = tf.add_paragraph()
            p2.text = title
            for run in p2.runs:
                set_run(run, 16, True, DARK)
            p2.space_after = Pt(4)
            p3 = tf.add_paragraph()
            p3.text = body
            for run in p3.runs:
                set_run(run, 13, False, GRAY)

    new_content("Overview", "Key takeaways", 16, body16)

    prs.save(OUT)
    print(f"Created {OUT} with {len(prs.slides)} slides")


if __name__ == "__main__":
    build()
