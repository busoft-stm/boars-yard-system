#!/usr/bin/env python3
"""Build Smart-Yard-Management_MVP_8.pptx — 8-slide condensed client deck."""

import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

BASE = "/Users/mani/mani/projects/Presales/boarshead/yard-temp-mock/docs"
OUT = os.path.join(BASE, "Smart-Yard-Management_MVP_8.pptx")

BURGUNDY = RGBColor(0x6B, 0x1C, 0x23)
DARK = RGBColor(0x1A, 0x1A, 0x1A)
GRAY = RGBColor(0x4A, 0x4A, 0x4A)
MUTED = RGBColor(0x6E, 0x6E, 0x6E)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
CREAM = RGBColor(0xF7, 0xF1, 0xEF)
CARD = RGBColor(0xFA, 0xF7, 0xF6)
BORDER = RGBColor(0xDD, 0xD0, 0xCE)
TOTAL = 8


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
    set_run(r2, 26, True, WHITE)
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
        (4.05, "Oracle OTM  ·  Thermo King  ·  One Yard", 16, False, MUTED),
        (4.65, "August 2026  ·  Confidential", 14, False, MUTED),
    ]:
        tb = s.shapes.add_textbox(Inches(0.8), Inches(y), Inches(11.5), Inches(0.7))
        r = tb.text_frame.paragraphs[0].add_run()
        set_run(r, sz, bold, col)
        r.text = text
    footer(s, 1)

    # Slide 2 — Why this release
    new_content(
        "Context",
        "Why this release",
        2,
        lambda sl: textbox_lines(
            sl,
            0.63,
            1.45,
            12.0,
            5.4,
            [
                "•  Pilot yard first — temperature monitoring is the primary MVP requirement.",
                "•  Smart Yard does not replace Oracle OTM. OTM stays the source for transportation identity; sync trailer details first, appointments later.",
                "•  Thermo King TracKing is proposed for reefer health. Validate hardware, active subscription, and API access before go-live.",
                "•  Demo uses simulated sync today. MVP keeps the same screens with real OTM and TracKing feeds.",
                "•  Read-only on the reefer — Smart Yard does not change setpoints or clear alarms.",
                "•  Who owns what: Oracle OTM → Who / When · TracKing → Reefer Health · Smart Yard → Where / Cold Chain / Exceptions",
            ],
            18,
        ),
    )

    # Slide 3 — Who owns what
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
            add_card(sl, l, 1.4, 3.95, 5.45)
            lines = [(name, 18, True, BURGUNDY), (sub, 14, True, GRAY), ("", 6, False, DARK)] + items
            textbox_lines(sl, l + 0.18, 1.52, 3.6, 5.2, lines, 13)

    new_content("Systems", "Who owns what", 3, body3)

    # Slide 4 — Who does what + visit
    def body4(sl):
        roles = [
            (0.4, "Platform Admin", "Full site access", [
                "Every Gate, Yard Ops, and QA action",
                "Users / integrations (Admin-only)",
                "Trailer / TracKing mapping",
            ]),
            (3.0, "Gate", "Check-in & check-out", [
                "Verify OTM trailer identity",
                "Seal, lane, Trailer Device",
                "Hand off parking to Yard Ops",
            ]),
            (5.6, "Yard Ops", "Move & respond", [
                "Assign / move parking slots",
                "Monitor temperature on the lot",
                "Own low-fuel alerts",
            ]),
            (8.2, "QA", "Cold Chain owner", [
                "Own temperature exceptions",
                "Inspect and apply QA hold",
                "Person closes the task",
            ]),
            (10.8, "Site Lead", "Optional oversight", [
                "Dashboard visibility",
                "Escalate missed SLAs",
                "Handoff to QA or Yard Ops",
            ]),
        ]
        for l, name, sub, items in roles:
            add_card(sl, l, 1.32, 2.5, 2.55)
            lines = [(name, 12, True, BURGUNDY), (sub, 10, True, GRAY)] + [f"•  {x}" for x in items]
            textbox_lines(sl, l + 0.08, 1.38, 2.34, 2.42, lines, 10)

        steps = [
            ("1", "PREPARE", "Admin", "Map TracKing · Sync OTM identity"),
            ("2", "ARRIVE", "Gate", "Check-in · device · hand off"),
            ("3", "PARK", "Yard Ops", "Assign slot · In Yard"),
            ("4", "MONITOR", "QA + Ops", "QA owns board · Ops on lot"),
            ("5", "EXCEPTION", "QA / Ops", "Temp QA · Fuel Yard Ops"),
            ("6", "DEPART", "Gate", "Unassign · exit · Off Site"),
        ]
        for i, (num, title, owner, detail) in enumerate(steps):
            l = 0.4 + i * 2.15
            add_card(sl, l, 4.05, 2.05, 2.85)
            textbox_lines(
                sl,
                l + 0.08,
                4.12,
                1.89,
                2.7,
                [
                    (num, 18, True, BURGUNDY),
                    (title, 12, True, DARK),
                    (owner, 10, True, GRAY),
                    detail,
                ],
                11,
            )
            if i < 5:
                tb = sl.shapes.add_textbox(Inches(l + 1.95), Inches(5.2), Inches(0.25), Inches(0.3))
                r = tb.text_frame.paragraphs[0].add_run()
                set_run(r, 14, True, BURGUNDY)
                r.text = "→"

    new_content("Roles", "Who does what on the yard", 4, body4)

    # Slide 5 — TracKing readiness
    def body5(sl):
        steps = [
            (0.5, "1. HARDWARE", "Compatible TracKing telematics hardware installed"),
            (4.7, "2. SUBSCRIPTION", "Active TracKing service with data plan"),
            (8.9, "3. INTEGRATION ACCESS", "Thermo King web-service / API access available"),
        ]
        for l, title, desc in steps:
            add_card(sl, l, 1.4, 3.9, 1.55)
            textbox_lines(
                sl,
                l + 0.15,
                1.5,
                3.6,
                1.35,
                [(title, 14, True, BURGUNDY), desc],
                13,
            )
        tb = sl.shapes.add_textbox(Inches(3.2), Inches(3.05), Inches(6.9), Inches(0.7))
        p = tb.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.CENTER
        r = p.add_run()
        set_run(r, 16, True, BURGUNDY)
        r.text = "↓   TRACKING CONNECTED   —   live reefer telemetry in Smart Yard"
        textbox_lines(
            sl,
            0.5,
            3.8,
            12.3,
            3.1,
            [
                ("If not ready", 15, True, BURGUNDY),
                "Hardware missing  →  Approved TracKing retrofit or approved alternative telemetry source.",
                "Subscription inactive  →  Activate / renew TracKing service.",
                "API access unavailable  →  Thermo King / IT onboarding for read-only web-service access.",
                ("", 4, False, DARK),
                "Trailer Device: yard-assigned RFID / GPS / temp when supported. It does not replace TracKing as the primary reefer feed when TracKing is available.",
            ],
            14,
        )

    new_content("Readiness", "TracKing READINESS", 5, body5)

    # Slide 6 — Exceptions
    def body6(sl):
        add_card(sl, 0.45, 1.35, 4.7, 3.35)
        textbox_lines(
            sl,
            0.6,
            1.45,
            4.4,
            3.15,
            [
                ("Data flow", 14, True, BURGUNDY),
                "TracKing",
                ("↓", 14, True, BURGUNDY),
                "Poll / Sync · Normalize",
                ("↓", 14, True, BURGUNDY),
                "Evaluate temp · setpoint · alarm · fuel · freshness",
                ("↓", 14, True, BURGUNDY),
                "Cold Chain Status → Exception",
            ],
            13,
        )
        add_card(sl, 5.35, 1.35, 7.5, 3.35)
        rows = [
            ("Condition", "Exception", "SLA", "Owner"),
            ("Excursion", "Temperature", "15 min", "QA · Yard Ops on lot"),
            ("Warming", "Temperature", "45 min", "QA · Yard Ops on lot"),
            ("Reefer alarm", "Reefer", "15 min", "QA"),
            ("Fuel < 25%", "Low Fuel", "60 min", "Yard Ops"),
            ("Stale / No Signal", "Telemetry", "45 min", "QA / Admin"),
        ]
        lines = [("Exception owners", 14, True, BURGUNDY)]
        for i, row in enumerate(rows):
            text = "   ".join(f"{a:<20}" for a in row)
            lines.append((text, 12, i == 0, DARK))
        textbox_lines(sl, 5.5, 1.45, 7.2, 3.15, lines)
        textbox_lines(
            sl,
            0.5,
            4.85,
            12.3,
            2.05,
            [
                "Playbook: Notified → Assign → Inspect → Resolve → Resume. QA hold if product is at risk.",
                "Automation creates, tags and notifies.",
                ("It does NOT change setpoint, clear reefer alarm, or auto-close QA exceptions.", 14, True, BURGUNDY),
            ],
            14,
        )

    new_content("Automation", "TracKing → Smart Yard Exception Automation", 6, body6)

    # Slide 7 — Success + next
    def body7(sl):
        sections = [
            (0.4, 1.32, "INTEGRATION", [
                "Candidate trailers identified",
                "Hardware + subscription confirmed",
                "API access established",
                "Units mapped to trailers",
            ]),
            (3.6, 1.32, "OPERATIONS", [
                "OTM identity visible at Gate",
                "Check-in against OTM identity",
                "Trailer assigned to yard slot",
                "Gate exit · optional OTM gate-out",
            ]),
            (6.8, 1.32, "COLD CHAIN", [
                "Temp from TracKing (5–15 min)",
                "Setpoint and freshness visible",
                "Reefer alarms visible",
                "Fuel visible where supported",
            ]),
            (10.0, 1.32, "EXCEPTIONS", [
                "Excursion / alarm / fuel / stale",
                "QA inspect, hold, resolve",
                "Person closes — not auto-close",
            ]),
        ]
        for l, t, title, items in sections:
            add_card(sl, l, t, 3.05, 2.15)
            lines = [(title, 12, True, BURGUNDY)] + [f"•  {x}" for x in items]
            textbox_lines(sl, l + 0.1, t + 0.08, 2.85, 2.0, lines, 11)

        add_card(sl, 0.4, 3.6, 6.3, 3.3)
        textbox_lines(
            sl,
            0.55,
            3.7,
            6.0,
            3.1,
            [
                ("Planned for later phases", 13, True, BURGUNDY),
                "•  Carrier Lynx · additional telematics providers",
                "•  Full dock workflow · BLE / GPS yard positioning",
                "•  Mobile · Reports / Analytics / Insights",
                "•  Remote setpoint / alarm · Multi-yard",
                "•  Executive role · Replace OTM appointment UI",
                "Do not replace Oracle OTM.",
            ],
            12,
        )
        add_card(sl, 6.9, 3.6, 5.95, 3.3)
        textbox_lines(
            sl,
            7.05,
            3.7,
            5.65,
            3.1,
            [
                ("Pilot — next steps", 13, True, BURGUNDY),
                "1. Identify candidate Thermo King trailers",
                "2. Validate hardware + subscription",
                "3. Obtain TracKing read-only access",
                "4. Map TracKing units to Smart Yard trailers",
                "5. Validate temperature data with QA",
                "6. Run operational pilot",
                ("Until TracKing access is confirmed, the mock remains the demo.", 12, True, BURGUNDY),
            ],
            12,
        )

    new_content("Scope", "Success criteria and next steps", 7, body7)

    # Slide 8 — Key takeaways
    def body8(sl):
        takes = [
            (0.45, 1.32, "01", "Temperature first", "Pilot yard. Cold Chain is the primary MVP requirement."),
            (6.85, 1.32, "02", "Do not replace Oracle OTM", "OTM stays identity / planning. Trailer details first; appointments later."),
            (0.45, 2.85, "03", "TracKing for reefer health", "Modem + subscription + API. Smart Yard pulls data directly. Read-only."),
            (6.85, 2.85, "04", "Roles stay clear", "QA owns temperature. Yard Ops owns fuel and on-lot support. Gate owns in/out. Admin has full access."),
            (0.45, 4.38, "05", "A person closes exceptions", "Automation creates and notifies. It does not change setpoint, clear alarms, or auto-close."),
            (6.85, 4.38, "06", "Confirm TracKing, then pilot", "Until read-only access is in hand, the mock remains the demo."),
        ]
        for l, t, num, title, body in takes:
            add_card(sl, l, t, 6.0, 1.4)
            textbox_lines(
                sl,
                l + 0.15,
                t + 0.08,
                5.7,
                1.25,
                [(f"{num}  {title}", 14, True, BURGUNDY), body],
                12,
            )
        tb = sl.shapes.add_textbox(Inches(0.5), Inches(5.9), Inches(12.3), Inches(1.0))
        p = tb.text_frame.paragraphs[0]
        r = p.add_run()
        set_run(r, 13, True, BURGUNDY)
        r.text = "Visit principle  "
        r2 = p.add_run()
        set_run(r2, 13, False, DARK)
        r2.text = "Register / OTM Sync  →  Map Thermo King  →  Gate In  →  Park  →  TracKing Sync  →  Cold Chain  →  Exception if Needed  →  Gate Out"

    new_content("Overview", "Key takeaways", 8, body8)

    prs.save(OUT)
    print(f"Created {OUT} with {len(prs.slides)} slides")


if __name__ == "__main__":
    build()
