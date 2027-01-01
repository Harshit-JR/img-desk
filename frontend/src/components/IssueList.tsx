import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Link2, Check, Clock3, SlidersHorizontal } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDashed,
  CirclePlay,
  Columns3,
  Eye,
  FileText,
  Flag,
  Lightbulb,
  List,
  ListFilter,
  LockKeyhole,
  MessageSquare,
  Minus,
  Search,
  SearchX,
  Tag,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react'
import { states, type Issue, type Status } from '../sampleIssues'
import { moves, people, priorities, type Entry, type IssueChange } from '../workspace'
import { AppMark, AppName } from './Brand'
import { Conversation } from './Conversation'
import { EditIssue, IssueLinks, TriageActions } from './IssueActions'
import { Resources } from './Files'
import { unassigned } from '../workspace'
import { CalendarDays, CircleX, Inbox, ShieldAlert, Tags, ChevronLeft } from 'lucide-react'
import './workspace.css'

type Props = {
  detail?: Issue
  issues: Issue[]
  scope: string
  role: string
  user: string
  workspace: Issue[]
  reopen: (key: string) => void
  threads: Record<string, Entry[]>
  post: (key: string, entry: Entry) => void
  change: IssueChange
}

const boardOrder: Status[] = [
  'Triage',
  'Backlog',
  'Todo',
  'In progress',
  'In review',
  'Done',
  'Cancelled',
]
const phaseIcons = {
  Triage: Inbox,
  Cancelled: CircleX,
  'In progress': CirclePlay,
  'In review': Eye,
  Todo: Circle,
  Backlog: CircleDashed,
  Done: CheckCircle2,
}
function Priority({ value }: { value: Issue['priority'] }) {
  const Icon = {
    Urgent: AlertCircle,
    High: ArrowUp,
    Medium: Minus,
    Low: ArrowDown,
    None: Minus,
  }[value]
  return (
    <span
      className="rank"
      data-priority={value}
    >
      <Icon />
      {value}
    </span>
  )
}

function Person({ name }: { name: string }) {
  if (name === unassigned)
    return (
      <span
        className="avatar vacant"
        title={name}
        role="img"
        aria-label={name}
      >
        <UserRound />
      </span>
    )
  return (
    <span
      title={name}
      className="avatar"
      data-person={name}
      aria-label={name}
      role="img"
    >
      {name
        .split(' ')
        .map((word) => word[0])
        .join('')}
    </span>
  )
}

function IssueType({ label }: { label: string }) {
  const Icon =
    label === 'Bug'
      ? Bug
      : label === 'Outage'
        ? TriangleAlert
        : label.startsWith('Feature')
          ? Lightbulb
          : label.startsWith('Content')
            ? FileText
            : Tag
  return (
    <span
      className="issue-type"
      data-label={label}
    >
      <Icon />
      {label}
    </span>
  )
}

function Filter({
  label,
  icon: Icon,
  items,
  value,
  update,
}: {
  label: string
  icon: typeof Flag
  items: readonly string[]
  value: string
  update: (value: string) => void
}) {
  return (
    <label
      className="filter"
      data-active={!!value}
    >
      <Icon />
      <span>{value || label}</span>
      <ChevronDown />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => update(e.target.value)}
      >
        <option value="">{label === 'Sort' ? 'Newest' : 'Any ' + label.toLowerCase()}</option>
        {items.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
    </label>
  )
}

function IssuePage({
  item,
  role,
  user,
  workspace,
  reopen,
  change,
  threads,
  post,
  close,
}: Props & {
  item: Issue
  close: () => void
}) {
  const title = useRef<HTMLHeadingElement>(null)
  const [copy, setCopy] = useState('Copy link')
  const [fallback, setFallback] = useState(false)
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopy('Copied')
      window.setTimeout(() => setCopy('Copy link'), 1800)
    } catch {
      setFallback(true)
    }
  }
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
    document.title = item.key + ' · IMG Desk'
    return () => {
      document.title = 'IMG Desk'
    }
  }, [item.key])
  const manager = role === 'Maintainer'
  const canMove = manager || (role === 'Developer' && item.owner === user)
  const options = moves[item.status].filter((s) => item.incident !== 'Active' || s !== 'Done')
  const Phase = phaseIcons[item.status]
  const actions = { item, workspace, change }
  const [editing, setEditing] = useState(0)
  return (
    <article
      className="issue-page @container"
      aria-labelledby="detail-title"
    >
      <div className="page-bar mb-7 justify-between gap-2">
        <button
          className="back"
          onClick={close}
        >
          <ArrowLeft />
          Back to issues
        </button>
        <button
          className="secondary"
          onClick={copyLink}
          aria-live="polite"
        >
          {copy === 'Copied' ? <Check /> : <Link2 />}
          {copy}
        </button>
      </div>
      {fallback && (
        <input
          className="w-full p-2"
          aria-label="Issue link"
          readOnly
          value={window.location.href}
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="issue-layout">
        <div className="story min-w-0">
          <div className="story-meta flex-wrap text-[13px] font-[530] text-muted">
            <AppMark slug={item.app} />
            <AppName slug={item.app} />
            <ChevronRight />
            <span>{item.key}</span>
            <IssueType label={item.label} />
            {item.sensitive && (
              <span className="sensitive">
                <ShieldAlert />
                Sensitive
              </span>
            )}
            {canMove && (
              <EditIssue
                key={editing}
                manager={manager}
                {...actions}
                change={(...args) => {
                  change(...args)
                  setEditing((v) => v + 1)
                }}
              />
            )}
          </div>
          <h1
            id="detail-title"
            tabIndex={-1}
            ref={title}
          >
            {item.title}
          </h1>
          <p className="description">{item.details}</p>
          <Resources
            files={item.files}
            url={item.url}
          />
          {item.labels.length > 0 && (
            <div className="labels">
              {item.labels.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          )}
          <IssueLinks
            item={item}
            workspace={workspace}
          />
          {manager && item.status === 'Triage' && <TriageActions {...actions} />}
          {manager && ['Done', 'Cancelled'].includes(item.status) && (
            <button
              className="secondary mt-4"
              onClick={() => reopen(item.key)}
            >
              Reopen issue
            </button>
          )}
        </div>
        <details
          className="inspector"
          open={window.innerWidth > 600}
        >
          <summary>
            <SlidersHorizontal />
            Properties<small>{item.status}</small>
            <ChevronDown />
          </summary>
          <div className="properties">
            <label>
              <span>
                <Phase />
                Status
              </span>
              {canMove && options.length ? (
                <select
                  value={item.status}
                  onChange={(e) => change(item, { status: e.target.value as Status })}
                >
                  {[item.status, ...options].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <strong>{item.status}</strong>
              )}
            </label>
            <label>
              <span>
                <Flag />
                Priority
              </span>
              {manager ? (
                <select
                  value={item.priority}
                  onChange={(e) =>
                    change(item, { priority: e.target.value as Issue['priority'] })
                  }
                >
                  {priorities.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              ) : (
                <Priority value={item.priority} />
              )}
            </label>
            <label>
              <span>
                <UserRound />
                Assignee
              </span>
              {manager ? (
                <select
                  value={item.owner}
                  onChange={(e) => change(item, { owner: e.target.value })}
                >
                  {[unassigned, ...people].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              ) : (
                <strong>{item.owner}</strong>
              )}
            </label>
          </div>
          <dl className="attributes">
            <dt>Reporter</dt>
            <dd>{item.reporter}</dd>
            <dt>Due date</dt>
            <dd>{item.due || 'No date'}</dd>
            {item.incident && (
              <>
                <dt>Incident</dt>
                <dd>{item.incident}</dd>
              </>
            )}
          </dl>
          {role === 'Viewer' && (
            <p className="read-only">
              <LockKeyhole />
              Read-only access
            </p>
          )}
          {role === 'Developer' && !canMove && (
            <p className="read-only">
              Only the assignee or a maintainer can change this status.
            </p>
          )}
          {item.incident === 'Active' && (
            <p className="incident-note">
              <TriangleAlert />
              Resolve the incident before marking this issue done.
            </p>
          )}
          <div className="last-change">
            <Clock3 />
            Last updated {item.time === 'Now' ? 'just now' : item.time + ' ago'}
          </div>
        </details>
        <Conversation
          entries={threads[item.key] ?? []}
          post={(entry) => post(item.key, entry)}
          role={role}
          issueKey={item.key}
        />
      </div>
    </article>
  )
}

export default function IssueList(props: Props) {
  const { issues, scope, threads } = props
  const [board, setBoard] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [owner, setOwner] = useState('')
  const [sort, setSort] = useState(scope === 'mine' ? 'Priority first' : 'Newest')
  const [label, setLabel] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const labels = [...new Set(issues.flatMap((i) => i.labels))].sort()
  function filter(update: (value: string) => void) {
    return (value: string) => {
      update(value)
      setPage(1)
    }
  }
  const location = useLocation()
  const navigate = useNavigate()
  const origin = useRef<{ key: string; scroll: number } | null>(null)
  const item = props.detail
  function back() {
    if (location.state?.fromList) navigate(-1)
    else navigate('/', { replace: true })
  }
  useLayoutEffect(() => {
    if (item || !origin.current) return
    const saved = origin.current
    origin.current = null
    window.scrollTo(0, saved.scroll)
    const row = document.getElementById('row-' + saved.key)
    if (row) row.focus({ preventScroll: true })
    else input.current?.focus()
  }, [item])
  const input = useRef<HTMLInputElement>(null)

  const mine = scope === 'mine'

  useEffect(() => {
    if (item) return
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [item])

  const query = search.trim().toLowerCase()
  const filtered = issues.filter(
    (issue) =>
      (!status || issue.status === status) &&
      (!priority || issue.priority === priority) &&
      (!owner || issue.owner === owner) &&
      (!label || issue.labels.includes(label)) &&
      [issue.key, issue.title, issue.details, issue.owner, issue.label].some((value) =>
        value.toLowerCase().includes(query),
      ),
  )
  if (sort === 'Priority first')
    filtered.sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
  if (sort === 'Due date')
    filtered.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  if (sort === 'Updated') filtered.sort((a, b) => b.updated - a.updated)
  if (sort === 'Newest') filtered.sort((a, b) => b.created - a.created)
  if (sort === 'Oldest') filtered.sort((a, b) => a.created - b.created)
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize)

  function clear() {
    setLabel('')
    setPage(1)
    setSearch('')
    setStatus('')
    setPriority('')
    setOwner('')
    input.current?.focus()
  }

  return (
    <>
      {item && (
        <IssuePage
          key={item.key}
          {...props}
          item={item}
          close={back}
        />
      )}
      <section
        className="workspace @container"
        hidden={!!item}
      >
        <div className="heading">
          <h1>
            {mine ? (
              'My issues'
            ) : (
              <>
                <AppName slug={scope} /> issues
              </>
            )}{' '}
            <span
              className="count"
              aria-live="polite"
            >
              {filtered.length}
            </span>
          </h1>
          <div
            className="switch"
            data-board={board}
            role="group"
            aria-label="Issue view"
          >
            <button
              aria-pressed={!board}
              onClick={() => setBoard(false)}
            >
              <List /> List
            </button>
            <button
              aria-pressed={board}
              onClick={() => setBoard(true)}
            >
              <Columns3 /> Board
            </button>
          </div>
        </div>
        <div className="toolbar my-6 flex-wrap gap-2">
          <label className="search">
            <Search />
            <input
              ref={input}
              type="search"
              aria-label="Search issues"
              aria-keyshortcuts="Control+K Meta+K"
              placeholder="Search issues"
              value={search}
              onChange={(e) => filter(setSearch)(e.target.value)}
            />
            <kbd>Ctrl K</kbd>
          </label>
          <Filter
            label="Status"
            icon={ListFilter}
            items={states}
            value={status}
            update={filter(setStatus)}
          />
          <Filter
            label="Priority"
            icon={Flag}
            items={priorities}
            value={priority}
            update={filter(setPriority)}
          />
          {!mine && (
            <Filter
              label="Assignee"
              icon={UserRound}
              items={[unassigned, ...people]}
              value={owner}
              update={filter(setOwner)}
            />
          )}
          {(labels.length > 0 || label) && (
            <Filter
              label="Label"
              icon={Tags}
              items={label && !labels.includes(label) ? [label, ...labels] : labels}
              value={label}
              update={filter(setLabel)}
            />
          )}
          {(search || status || priority || owner || label) && (
            <button
              className="clear"
              onClick={clear}
            >
              <X /> Clear filters
            </button>
          )}
          {!mine && (
            <Filter
              label="Sort"
              icon={ArrowUpDown}
              items={['Oldest', 'Priority first', 'Due date', 'Updated']}
              value={sort === 'Newest' ? '' : sort}
              update={filter((v) => setSort(v || 'Newest'))}
            />
          )}
        </div>
        {!filtered.length && (
          <div className="empty grid justify-items-center gap-4 px-3 py-[45px] text-muted">
            <SearchX />
            No matching issues. Try another search or clear the filters.
          </div>
        )}
        <div className={board ? 'board' : 'rows'}>
          {(board ? boardOrder : states).map((state) => {
            const group = visible.filter((issue) => issue.status === state)
            const Phase = phaseIcons[state]
            if (!group.length) return null
            return (
              <details
                open
                key={state}
                className="lane min-w-0"
              >
                <summary data-phase={state}>
                  <Phase />
                  {state}
                  <span className="count">{group.length}</span>
                  <ChevronDown />
                </summary>
                {group.map((issue) => {
                  const count =
                    threads[issue.key]?.filter((e) => e.kind !== 'Activity').length ?? 0
                  return (
                    <Link
                      className="issue"
                      key={issue.key}
                      id={'row-' + issue.key}
                      to={'/issues/' + issue.key + '/comments'}
                      state={{ fromList: true }}
                      onClick={() => {
                        origin.current = { key: issue.key, scroll: window.scrollY }
                      }}
                    >
                      <span className="code">{issue.key}</span>
                      <span className="title font-[535] wrap-anywhere leading-normal">
                        {issue.sensitive && (
                          <ShieldAlert
                            className="sensitivity"
                            aria-label="Sensitive"
                          />
                        )}
                        {issue.title}
                        {(issue.due || issue.labels.length > 0) && (
                          <span className="row-tags">
                            {issue.due && (
                              <>
                                <CalendarDays />
                                {issue.due}
                              </>
                            )}
                            {issue.labels.join(' · ')}
                          </span>
                        )}
                      </span>
                      <span
                        className="replies"
                        aria-label={count + ' comments'}
                      >
                        <MessageSquare />
                        {count}
                      </span>
                      <IssueType label={issue.label} />
                      <Priority value={issue.priority} />
                      <Person name={issue.owner} />
                      <span className="time justify-self-end">{issue.time}</span>
                    </Link>
                  )
                })}
              </details>
            )
          })}
        </div>
        {!!filtered.length && (
          <div className="paging mt-4 justify-end gap-2.5 text-secondary">
            <label>
              Per page{' '}
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setPage(1)
                }}
              >
                {[5, 10, 25, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button
              className="icon"
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              {current} of {pages}
            </span>
            <button
              className="icon"
              aria-label="Next page"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
    </>
  )
}
