import { useMatch, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Inbox, PanelLeft, UserRound, Files, ChevronDown, ChevronRight } from 'lucide-react'
import ThemeButton from './components/ThemeButton'
import IssueList from './components/IssueList'
import { Portal, Triage } from './components/Reports'
import { Brand, AppMark } from './components/Brand'
import { apps, reportApps, samples, initialReports } from './sampleIssues'
import { office, user } from './workspace'
import { asReport, usePreview } from './usePreview'
import './components/controls.css'

const mixed: Record<string, string> = {
  chakra: 'Maintainer',
  'channel-i': 'Developer',
  noticeboard: 'Viewer',
}

export default function App() {
  const route = useMatch('/issues/:key/:tab?')
  const navigate = useNavigate()
  const [activeScope, setActiveScope] = useState(() =>
    route
      ? ([...samples, ...initialReports].find((issue) => issue.key === route.params.key)
          ?.app ?? 'chakra')
      : 'all',
  )
  function setScope(value: string) {
    setActiveScope(value)
    if (route) navigate('/')
  }
  const [role, setRole] = useState(route ? 'Viewer' : 'Reporter')
  const [collapsed, setCollapsed] = useState(false)
  const { issues: all, threads, post, create, change, reopen } = usePreview()
  const reporter = role === 'Reporter'
  const roleFor = (app: string) => (role === 'Mixed' ? mixed[app] : role)
  const available = reporter ? reportApps : apps.filter((a) => roleFor(a.slug))
  const workspace = all.filter((i) => !reporter && roleFor(i.app))
  const pending = workspace.filter(
    (i) => i.status === 'Triage' && roleFor(i.app) === 'Maintainer',
  )
  const maintainer = available.some((a) => roleFor(a.slug) === 'Maintainer')
  const own = all
    .filter((i) => i.reporter === office && reportApps.some((a) => a.slug === i.app))
    .map(asReport)
  const views: Record<string, string> = {
    ...(maintainer ? { inbox: 'Triage' } : {}),
    ...(reporter ? { all: 'All reports' } : { mine: 'My issues' }),
    ...Object.fromEntries(available.map((a) => [a.slug, a.name])),
  }
  const detail = workspace.find((i) => i.key === route?.params.key)
  const scope = detail && activeScope !== 'mine' ? detail.app : activeScope
  const currentRole = roleFor(detail?.app ?? scope) ?? role
  const issues = workspace.filter((i) =>
    scope === 'mine' ? i.owner === user : i.app === scope,
  )
  return (
    <div className="flex min-h-dvh">
      <a
        href="#content"
        className="skip"
      >
        Skip to content
      </a>
      {!collapsed && (
        <aside className="sticky top-0 flex h-dvh w-[236px] flex-none flex-col overflow-auto border-r border-line bg-surface">
          <Brand />
          <nav
            className="px-3.5 py-6"
            aria-label="Workspace"
          >
            {maintainer && (
              <button
                aria-pressed={scope === 'inbox'}
                onClick={() => setScope('inbox')}
              >
                <Inbox /> Triage{' '}
                <span className="number ml-auto text-[12px] tabular-nums">
                  {pending.length}
                </span>
              </button>
            )}
            {reporter ? (
              <button
                aria-pressed={scope === 'all'}
                onClick={() => setScope('all')}
              >
                <Files /> All reports{' '}
                <span className="number ml-auto text-[12px] tabular-nums">{own.length}</span>
              </button>
            ) : (
              <button
                aria-pressed={scope === 'mine'}
                onClick={() => setScope('mine')}
              >
                <UserRound /> My issues
              </button>
            )}
            <h2>Applications</h2>
            {available.map((app) => (
              <button
                key={app.slug}
                aria-pressed={scope === app.slug}
                onClick={() => setScope(app.slug)}
              >
                <AppMark slug={app.slug} />
                {app.name}
                {role === 'Mixed' && (
                  <small className="number ml-auto text-[12px] tabular-nums">
                    {roleFor(app.slug)}
                  </small>
                )}
                {reporter && (
                  <span className="number ml-auto text-[12px] tabular-nums">
                    {own.filter((r) => r.app === app.slug).length}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="identity mt-auto border-t border-line p-5 text-[13px] font-semibold">
            <span className="avatar">{reporter ? 'CD' : 'AK'}</span>
            <div>
              {reporter ? 'CSE Dept. Office' : user}
              <small>{currentRole}</small>
            </div>
          </div>
        </aside>
      )}
      <main className="min-w-0 flex-1">
        <header className="min-h-[68px] border-b border-line bg-surface px-[3%] py-2.5">
          <button
            className="icon sidebar-toggle"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft />
          </button>
          <div className="crumb">
            {reporter ? 'Reporter portal' : 'Workspace'} <ChevronRight />{' '}
            <strong>{views[scope]}</strong>
            {detail && (
              <>
                <ChevronRight />
                {detail.key}
              </>
            )}
          </div>
          <div className="mobile-brand">
            <Brand />
          </div>
          <label className="preview relative ml-auto text-[12px]">
            Preview
            <select
              aria-label="Preview role"
              value={role}
              onChange={(e) => {
                setRole(e.target.value)
                if (
                  detail &&
                  e.target.value !== 'Reporter' &&
                  (e.target.value !== 'Mixed' || mixed[detail.app])
                )
                  return
                setScope(e.target.value === 'Reporter' ? 'all' : 'chakra')
              }}
            >
              {['Reporter', 'Maintainer', 'Developer', 'Viewer', 'Mixed'].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <ChevronDown />
          </label>
          <ThemeButton />
        </header>
        <div
          className="mx-auto max-w-[1330px] px-[clamp(20px,4vw,68px)] py-[clamp(26px,3.6vw,58px)]"
          id="content"
          tabIndex={-1}
        >
          <label className="mobile-nav">
            {reporter ? 'Show reports for' : 'Workspace'}
            <select
              aria-label="Workspace"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              {Object.entries(views).map(([id, name]) => (
                <option
                  key={id}
                  value={id}
                >
                  {name}
                  {role === 'Mixed' && mixed[id] ? ' · ' + mixed[id] : ''}
                </option>
              ))}
            </select>
          </label>
          {reporter ? (
            <Portal
              discussion={(key) => ({
                entries: (threads[key] ?? []).filter((e) => e.kind === 'Public'),
                post: (entry) => post(key, entry),
              })}
              scope={scope}
              reports={own}
              reopen={(key) => reopen(key, true)}
              onCreate={(data) => {
                const key = create(data)
                if (scope !== 'all') setScope(data.app)
                return key
              }}
            />
          ) : route && !detail ? (
            <section>
              <h1>Issue unavailable</h1>
              <p className="my-4">
                Check the link. New reports in this preview disappear after a refresh.
              </p>
              <button
                className="secondary"
                onClick={() => navigate('/', { replace: true })}
              >
                Back to issues
              </button>
            </section>
          ) : maintainer && scope === 'inbox' ? (
            <Triage
              reports={pending}
              workspace={workspace}
              change={change}
            />
          ) : (
            <IssueList
              detail={detail}
              key={role + scope}
              issues={issues}
              role={currentRole}
              user={user}
              scope={scope}
              threads={threads}
              post={post}
              change={change}
              workspace={workspace}
              reopen={reopen}
            />
          )}
          <footer>Preview data · Reports and changes reset on reload.</footer>
        </div>
      </main>
    </div>
  )
}
