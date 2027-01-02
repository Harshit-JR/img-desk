import { Avatar, ProfileDetails } from './components/ProfileDetails'
import { type Profile, useLogoutMutation } from './api'
import { Navigate, useMatch, useNavigate, useOutletContext } from 'react-router-dom'
import { useRef, useState } from 'react'
import { LogOut, Inbox, PanelLeft, UserRound, Files, ChevronRight } from 'lucide-react'
import ThemeButton from './components/ThemeButton'
import IssueList from './components/IssueList'
import { Portal, Triage } from './components/Reports'
import { Brand, AppMark } from './components/Brand'
import { asReport, usePreview } from './usePreview'
import './components/controls.css'

const roleNames = {
  maintainer: 'Maintainer',
  developer: 'Developer',
  viewer: 'Viewer',
  reporter: 'Reporter',
}

export default function App() {
  const profile = useOutletContext<Profile>()
  const account = useRef<HTMLDialogElement>(null)
  const openProfile = () => account.current?.showModal()
  const route = useMatch('/issues/:key/:tab?')
  const navigate = useNavigate()
  const [logout] = useLogoutMutation()
  const appRoute = useMatch('/app/:slug')
  const portal = useMatch('/portal')
  const inbox = useMatch('/triage')
  const mine = useMatch('/mine')
  const [reportScope, setReportScope] = useState('all')
  const [collapsed, setCollapsed] = useState(false)
  const memberships = profile.memberships.map((m) => ({
    slug: m.app_slug,
    name: m.app_name,
    key_prefix: m.key_prefix,
    role: roleNames[m.role],
  }))
  const team = memberships.filter((m) => m.role !== 'Reporter')
  const reportApps = memberships.filter((m) => m.role === 'Reporter')
  const hasWorkspace = profile.is_workspace_admin || team.length > 0
  const reporter = !hasWorkspace || (!!portal && !!reportApps.length)
  const available = reporter ? reportApps : team
  const roleFor = (slug: string) => team.find((m) => m.slug === slug)?.role
  const user = profile.full_name || profile.email
  const {
    issues: all,
    submittedKeys,
    threads,
    post,
    create,
    change,
    reopen,
  } = usePreview(user, reportApps)
  const workspace = all.filter((i) => roleFor(i.app))
  const pending = workspace.filter(
    (i) => i.status === 'Triage' && roleFor(i.app) === 'Maintainer',
  )
  const maintainer = available.some((a) => roleFor(a.slug) === 'Maintainer')
  const own = all
    .filter((i) => submittedKeys.includes(i.key) && reportApps.some((a) => a.slug === i.app))
    .map(asReport)
  const views: Record<string, string> = {
    ...(maintainer ? { inbox: 'Triage' } : {}),
    ...(reporter ? { all: 'All reports' } : { mine: 'My issues' }),
    ...Object.fromEntries(available.map((a) => [a.slug, a.name])),
  }
  const detail = workspace.find((i) => i.key === route?.params.key)
  const home = !hasWorkspace ? '/portal' : team.length ? '/app/' + team[0].slug : '/mine'
  const scope = reporter
    ? reportScope
    : (detail?.app ?? appRoute?.params.slug ?? (inbox ? 'inbox' : 'mine'))
  const currentRole = roleFor(detail?.app ?? scope) ?? 'Viewer'
  function setScope(value: string) {
    if (reporter) setReportScope(value)
    else navigate(value === 'mine' ? '/mine' : value === 'inbox' ? '/triage' : '/app/' + value)
  }
  if (reporter && !portal)
    return (
      <Navigate
        to="/portal"
        replace
      />
    )
  if (!reporter && !(route || mine || (inbox && maintainer) || (appRoute && roleFor(scope))))
    return (
      <Navigate
        to={home}
        replace
      />
    )
  const issues = workspace.filter((i) => (mine ? i.owner === user : i.app === scope))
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
            {hasWorkspace && reportApps.length > 0 && (
              <button onClick={() => navigate(reporter ? home : '/portal')}>
                <Files />
                {reporter ? 'Developer workspace' : 'Reporter portal'}
              </button>
            )}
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
                {!reporter && (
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
          <button
            type="button"
            className="identity mt-auto w-full gap-3 border-t border-line p-5 text-left text-[13px] font-semibold hover:bg-soft"
            onClick={openProfile}
            aria-haspopup="dialog"
            title="Your account"
          >
            <Avatar profile={profile} />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{profile.full_name || profile.email}</span>
              <small className="truncate">
                {profile.is_workspace_admin ? 'Workspace admin' : profile.email}
              </small>
            </span>
            <ChevronRight />
          </button>
        </aside>
      )}
      <dialog
        ref={account}
        className="compose"
        aria-labelledby="profile-title"
      >
        <ProfileDetails
          profile={profile}
          close={() => account.current?.close()}
        />
      </dialog>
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
          <span className="ml-auto" />
          <button
            type="button"
            className={collapsed ? 'shrink-0' : 'shrink-0 min-[961px]:hidden'}
            onClick={openProfile}
            aria-haspopup="dialog"
            aria-label="Your account"
          >
            <Avatar profile={profile} />
          </button>
          <ThemeButton />
          <button
            type="button"
            className="icon"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => {
              void logout()
              navigate('/login', { replace: true })
            }}
          >
            <LogOut />
          </button>
        </header>
        <div
          className="mx-auto max-w-[1330px] px-[clamp(20px,4vw,68px)] py-[clamp(26px,3.6vw,58px)]"
          id="content"
          tabIndex={-1}
        >
          {hasWorkspace && reportApps.length > 0 && (
            <button
              className="mb-3 text-brand min-[961px]:hidden"
              onClick={() => navigate(reporter ? home : '/portal')}
            >
              {reporter ? 'Developer workspace' : 'Reporter portal'}
            </button>
          )}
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
                  {!reporter && roleFor(id) ? ' · ' + roleFor(id) : ''}
                </option>
              ))}
            </select>
          </label>
          {reporter && !reportApps.length ? (
            <section>
              <h1>Reporter portal</h1>
              <p className="my-4">
                No apps assigned yet. Ask a workspace admin for reporter access.
              </p>
            </section>
          ) : reporter ? (
            <Portal
              reportApps={reportApps}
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
          ) : !team.length ? (
            <section>
              <h1>Workspace admin</h1>
              <p className="my-4">No team memberships assigned.</p>
            </section>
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
          ) : inbox && maintainer ? (
            <Triage
              reports={pending}
              workspace={workspace}
              change={change}
            />
          ) : (
            <IssueList
              detail={detail}
              key={currentRole + scope}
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
