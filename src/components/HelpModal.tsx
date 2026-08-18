import { ROLE_META } from '../data/users'
import { ModalCloseBtn } from './ActionIcons'

const YARD_STATUSES = [
  {
    label: 'Gate arrived',
    detail: 'Checked in at the gate and waiting for a parking slot.',
  },
  {
    label: 'In yard',
    detail: 'Parked on site. Yard ops can move it, stage outbound, or send it to a dock.',
  },
  {
    label: 'Outbound staged',
    detail: 'Lined up to leave. Gate clerks complete check-out from here.',
  },
  {
    label: 'Departed',
    detail: 'Off site. The trailer stays in the register for history and return visits.',
  },
] as const

const HOLD_STATUSES = [
  {
    label: 'QA hold',
    detail: 'Cold-chain or inspection issue. Movement is paused until QA releases it.',
  },
  {
    label: 'Yard hold',
    detail: 'Ops issue such as a blocked slot or missing paperwork. Movement is paused until yard ops releases it.',
  },
] as const

const EXTRA_TOPICS = [
  {
    title: 'Sites',
    body: 'Use the Site dropdown in the header to switch between Petersburg, Virginia and Groveport, Ohio. Each site has its own trailers, gate activity, and exceptions. Platform Admin manages sites from Site Management.',
  },
  {
    title: 'Exceptions',
    body: 'Exceptions open when temperature, fuel, reefer, dwell, or device issues need a response. Assign an owner, inspect, then resolve with notes and optional files. Critical items escalate to Site Lead if SLA is missed.',
  },
  {
    title: 'Cold chain',
    body: 'Cold Chain tracks reefer temperature and fuel from TracKing devices. In range is stable, Warming is approaching the limit, Excursion is out of range, and No signal means telemetry is offline.',
  },
  {
    title: 'Gate & movements',
    body: 'Gate clerks check trailers in and out, verify seals, and map devices. Yard ops park arrivals and record slot-to-slot moves. Every move appears on Movements for the selected site.',
  },
  {
    title: 'Notifications',
    body: 'The bell shows site alerts for exceptions, gate, cold chain, and yard activity. Filter by type, mark items read, or turn on Unread only from the panel.',
  },
] as const

type Props = {
  onClose: () => void
}

export function HelpModal({ onClose }: Props) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-panel help-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <div className="eyebrow">Support</div>
            <h2 id="help-title">Help</h2>
          </div>
          <ModalCloseBtn onClick={onClose} />
        </div>
        <div className="modal-body help-modal-body">
          <p className="help-lead">
            Smart Yard guides occupancy, cold-chain checks, gate, and exceptions
            for the site you have selected.
          </p>

          <div className="help-topics">
            <details className="help-topic" open>
              <summary>What are User Roles?</summary>
              <div className="help-topic-body">
                <p>
                  Roles control which screens you can open and which actions you
                  can take. Platform Admin assigns roles from Users.
                </p>
                <ul className="help-role-list">
                  {(
                    Object.keys(ROLE_META) as Array<keyof typeof ROLE_META>
                  ).map((role) => {
                    const meta = ROLE_META[role]
                    return (
                      <li key={role}>
                        <strong>{meta.label}</strong>
                        <span>{meta.description}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </details>

            <details className="help-topic">
              <summary>Yard Status</summary>
              <div className="help-topic-body">
                <p>
                  Yard status is the trailer&apos;s place in the visit. Holds
                  sit on top of that status and pause movement until they are
                  cleared.
                </p>
                <ul className="help-status-list">
                  {YARD_STATUSES.map((item) => (
                    <li key={item.label}>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </li>
                  ))}
                </ul>
                <p className="help-topic-kicker">Holds</p>
                <ul className="help-status-list">
                  {HOLD_STATUSES.map((item) => (
                    <li key={item.label}>
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>

            {EXTRA_TOPICS.map((topic) => (
              <details key={topic.title} className="help-topic">
                <summary>{topic.title}</summary>
                <div className="help-topic-body">
                  <p>{topic.body}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
        <div className="modal-actions help-modal-actions">
          <p className="help-footer-note">
            Use Settings to edit your profile or password. Ask a Platform Admin
            for role changes or a new account.
          </p>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}
