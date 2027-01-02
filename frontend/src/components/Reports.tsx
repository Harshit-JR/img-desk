import { Conversation } from './Conversation'
import type { Discussion } from '../workspace'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Clock3,
  Plus,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import { stages, type Report, type Issue } from '../sampleIssues'
import { AppMark, AppName } from './Brand'

import { FilePicker, Resources } from './Files'
import type { Submission } from '../usePreview'
import { TriageActions } from './IssueActions'
import type { IssueChange } from '../workspace'
type PortalProps = {
  reportApps: { slug: string; name: string }[]
  reopen: (key: string) => void
  discussion: (key: string) => Discussion
  scope: string
  reports: Report[]
  onCreate: (data: Submission) => string
}

function ReportForm({
  reportApps,
  scope,
  onSubmit,
}: {
  scope: string
  reportApps: PortalProps['reportApps']
  onSubmit: (data: Submission) => void
}) {
  const [files, setFiles] = useState<File[]>([])
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="primary"
        disabled={!reportApps.length}
        onClick={() => dialog.current?.showModal()}
      >
        <Plus /> Raise issue
      </button>
      <dialog
        className="compose"
        ref={dialog}
        aria-labelledby="raise"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const data = new FormData(form)
            const field = (name: string) => String(data.get(name)).trim()
            if (!reportApps.some((app) => app.slug === field('app'))) return
            dialog.current?.close()
            onSubmit({
              app: field('app'),
              title: field('title'),
              kind: field('kind'),
              details: field('details'),
              url: field('url'),
              files,
            })
            form.reset()
            setFiles([])
          }}
        >
          <div className="heading">
            <h2 id="raise">Raise an issue</h2>
            <button
              type="button"
              className="icon"
              aria-label="Close form"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="fields grid-cols-2">
            <label>
              Application
              <select
                name="app"
                required
                defaultValue={scope === 'all' ? '' : scope}
              >
                <option
                  value=""
                  disabled
                >
                  Choose an app
                </option>
                {reportApps.map((app) => (
                  <option
                    value={app.slug}
                    key={app.slug}
                  >
                    {app.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Issue type
              <select name="kind">
                <option>Bug</option>
                <option>Content update</option>
                <option>Feature request</option>
                <option>User data change</option>
                <option>Outage</option>
              </select>
            </label>
          </div>
          <label>
            Title
            <input
              name="title"
              required
              maxLength={255}
              pattern=".*\S.*"
              placeholder="Summarize the issue"
            />
          </label>
          <label>
            What happened?
            <textarea
              name="details"
              rows={5}
              required
              maxLength={50000}
              placeholder="Describe what you saw and what you expected."
              onChange={(e) =>
                e.target.setCustomValidity(e.target.value.trim() ? '' : 'Describe the issue.')
              }
            />
          </label>
          <label>
            Affected URL (optional)
            <input
              type="url"
              name="url"
              maxLength={1000}
              pattern="https?://.+"
              placeholder="https://…"
            />
          </label>
          <FilePicker onChange={setFiles} />
          <p>Preview only. This report stays in this tab until you reload.</p>
          <div className="actions justify-end">
            <button
              type="button"
              className="secondary"
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button className="primary">
              Submit report <ArrowRight />
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}

function Status({ value }: { value: Report['status'] }) {
  const Icon =
    value === 'Received' ? CircleDashed : value === 'Resolved' ? CheckCircle2 : Clock3
  return (
    <span
      className="stage"
      data-state={value}
    >
      <Icon />
      {value}
    </span>
  )
}

function ReportRow({
  item,
  discussion,
  reopen,
}: {
  reopen: (key: string) => void
  item: Report
  discussion: Discussion
}) {
  const current = stages.indexOf(item.status)
  return (
    <details className="report">
      <summary>
        <span className="subject gap-3.5">
          <AppMark slug={item.app} />
          <span className="min-w-0">
            <strong>{item.title}</strong>
            <span className="meta">
              <AppName slug={item.app} /> · {item.key}
            </span>
          </span>
        </span>
        <span className="kind">{item.kind}</span>
        <Status value={item.status} />
        <span className="updated">{item.time}</span>
        <ChevronRight className="chevron" />
      </summary>
      <div className="expanded">
        <p className="mobile-kind">{item.kind}</p>
        <p>{item.details}</p>
        <Resources
          files={item.files}
          url={item.url}
        />
        <ol
          className="steps"
          aria-label="Report progress"
        >
          {stages.map((stage, index) => (
            <li
              key={stage}
              aria-current={index === current ? 'step' : undefined}
              className={index <= current ? 'reached' : ''}
            >
              <span>{index < current ? <Check /> : index + 1}</span>
              {stage}
            </li>
          ))}
        </ol>
        {item.status === 'Resolved' && (
          <button
            className="secondary mt-4"
            onClick={() => reopen(item.key)}
          >
            Reopen report
          </button>
        )}
        <Conversation
          role="Reporter"
          {...discussion}
        />
      </div>
    </details>
  )
}

export function Portal({
  reportApps,
  reports,
  scope,
  onCreate,
  discussion,
  reopen,
}: PortalProps) {
  const [notice, setNotice] = useState('')
  const [status, setStatus] = useState('All')
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        search.current?.focus()
        search.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const scoped = reports.filter((r) => scope === 'all' || scope === r.app)
  const matching = scoped.filter((r) =>
    [r.key, r.title, r.kind, reportApps.find((a) => a.slug === r.app)?.name].some((value) =>
      value?.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  )
  const filtered = matching.filter((r) => status === 'All' || r.status === status)

  function reset() {
    setQuery('')
    setStatus('All')
  }

  return (
    <section className="portal">
      <div className="heading">
        <div>
          <h1>My reports</h1>
          <p>
            {scope === 'all' ? (
              'Track your requests across all your apps.'
            ) : (
              <>
                Showing your requests for <AppName slug={scope} />.
              </>
            )}
          </p>
        </div>
        <ReportForm
          reportApps={reportApps}
          key={scope}
          scope={scope}
          onSubmit={(data) => {
            setNotice(onCreate(data) + ' received in preview.')
            reset()
          }}
        />
      </div>
      {notice && (
        <div
          className="notice"
          role="status"
        >
          {notice}
          <button
            className="icon"
            aria-label="Dismiss"
            onClick={() => setNotice('')}
          >
            <X />
          </button>
        </div>
      )}
      <div className="tools mt-8 mb-4 flex-wrap gap-4">
        <div
          className="tabs flex-wrap gap-[22px]"
          role="group"
          aria-label="Filter by status"
        >
          {['All', ...stages].map((s) => (
            <button
              key={s}
              aria-pressed={s === status}
              onClick={() => setStatus(s)}
            >
              {s}
              <span>
                {s === 'All' ? matching.length : matching.filter((r) => r.status === s).length}
              </span>
            </button>
          ))}
        </div>
        <label className="search">
          <Search />
          <input
            ref={search}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reports"
            aria-label="Search reports"
            aria-keyshortcuts="Control+K Meta+K"
          />
          <kbd>Ctrl K</kbd>
        </label>
      </div>
      <span
        className="sr-only"
        aria-live="polite"
      >
        {filtered.length} reports
      </span>
      <div className="sheet">
        <div
          className="column-head"
          aria-hidden="true"
        >
          <span>Report</span>
          <span>Type</span>
          <span>Status</span>
          <span>Updated</span>
        </div>
        {filtered.map((item) => (
          <ReportRow
            reopen={(key) => {
              reopen(key)
              setStatus('All')
              setNotice(key + ' reopened and sent to triage.')
            }}
            key={item.key}
            item={item}
            discussion={discussion(item.key)}
          />
        ))}
        {!filtered.length && (
          <div className="empty grid justify-items-center gap-4 px-3 py-[45px] text-muted">
            <SearchX /> No matching reports
            <button
              className="secondary"
              onClick={reset}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export function Triage({
  reports,
  workspace,
  change,
}: {
  reports: Issue[]
  workspace: Issue[]
  change: IssueChange
}) {
  const [message, setMessage] = useState('')
  return (
    <section>
      <h1>Triage inbox</h1>
      <p>Send reports to the backlog or assign them directly to Todo.</p>
      {message && (
        <div
          className="notice"
          role="status"
        >
          {message}
          <button
            className="icon"
            aria-label="Dismiss"
            onClick={() => setMessage('')}
          >
            <X />
          </button>
        </div>
      )}
      {!reports.length && (
        <div className="empty grid justify-items-center gap-4 px-3 py-[45px] text-muted">
          No reports awaiting review.
        </div>
      )}
      {reports.map((r) => (
        <article
          key={r.key}
          className="triage"
        >
          <AppMark slug={r.app} />
          <div className="min-w-0 grow">
            <span className="meta">
              <AppName slug={r.app} /> · {r.key} · {r.label} · {r.reporter}
            </span>
            <h2>{r.title}</h2>
            <p>{r.details}</p>
            <Resources
              files={r.files}
              url={r.url}
            />
            <TriageActions
              item={r}
              workspace={workspace}
              change={(i, patch, action) => {
                change(i, patch, action)
                setMessage(i.key + ' · ' + action)
              }}
            />
          </div>
        </article>
      ))}
    </section>
  )
}
