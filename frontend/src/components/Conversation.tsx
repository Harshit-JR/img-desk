import { useRef, useState } from 'react'
import type { Profile } from '../api'
import { Link, useLocation, useMatch, useOutletContext } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  CircleDot,
  Flag,
  Globe2,
  LockKeyhole,
  MessageSquare,
  Send,
  UserRound,
  History,
  Reply,
  MessagesSquare,
} from 'lucide-react'
import type { Discussion, Entry } from '../workspace'
import Markdown from 'react-markdown'
import { emails } from '../workspace'
import { FilePicker, Resources } from './Files'
import './conversation.css'

function Timeline({ events }: { events: Entry[] }) {
  if (!events.length)
    return (
      <p className="empty-thread">
        <History />
        No changes recorded yet.
      </p>
    )
  return (
    <ol
      aria-label="Issue history"
      className="timeline mt-[22px]"
    >
      {events.map(({ author, body, changes, time }, i) => {
        const change = changes?.[0]
        const Icon =
          change?.field === 'Assignee'
            ? UserRound
            : change?.field === 'Priority'
              ? Flag
              : CircleDot
        return (
          <li key={i}>
            <span className="event-mark">
              <Icon />
            </span>
            <div className="event-info min-w-0 flex-1 pt-1.5">
              <div className="byline">
                <strong>{author}</strong>
                {changes && (
                  <span>
                    updated{' '}
                    {changes.length === 1
                      ? changes[0].field.toLowerCase()
                      : changes.length + ' fields'}
                  </span>
                )}
                <small>{time}</small>
              </div>
              {body && <p>{body}</p>}
              {changes?.map((edit) => (
                <div
                  key={edit.field}
                  className="transition-line"
                >
                  {changes.length > 1 && <b>{edit.field}</b>}
                  <span>{edit.from}</span>
                  <ArrowRight />
                  <span className="sr-only">to</span>
                  <strong>{edit.to}</strong>
                </div>
              ))}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function Conversation({
  entries,
  post,
  role,
  issueKey,
}: Discussion & {
  role: string
  issueKey?: string
}) {
  const profile = useOutletContext<Profile>()
  const location = useLocation()
  const reporter = role === 'Reporter'
  const activityRoute = useMatch('/issues/:key/activity')
  const activity = !reporter && !!activityRoute
  const [internal, setInternal] = useState(!reporter)
  const [drafts, setDrafts] = useState({ Public: '', Internal: '' })
  const [files, setFiles] = useState<Record<string, File[]>>({})
  const [reset, setReset] = useState<Record<string, number>>({})
  const editor = useRef<HTMLTextAreaElement>(null)
  const audience = internal ? 'Internal' : 'Public'
  const draft = drafts[audience]
  const comments = entries.filter(
    (e) => e.kind !== 'Activity' && (!reporter || e.kind === 'Public'),
  )
  const events = entries.filter((e) => e.kind === 'Activity')
  function submit() {
    if (!draft.trim()) return
    post({
      author: profile.full_name || profile.email,
      kind: audience,
      files: files[audience],
      body: draft.trim(),
      time: 'Just now',
    })
    setFiles({ ...files, [audience]: [] })
    setReset({ ...reset, [audience]: (reset[audience] ?? 0) + 1 })
    setDrafts({ ...drafts, [audience]: '' })
    editor.current?.focus()
    requestAnimationFrame(() => editor.current?.scrollIntoView({ block: 'nearest' }))
  }
  function reply(entry: Entry) {
    const kind = entry.kind === 'Internal' ? 'Internal' : 'Public'
    setInternal(kind === 'Internal')
    setDrafts((current) =>
      current[kind]
        ? current
        : { ...current, [kind]: emails[entry.author] ? '@' + emails[entry.author] + ' ' : '' },
    )
    editor.current?.focus()
  }
  return (
    <div className="conversation">
      {reporter ? (
        <h3>Public replies ({comments.length})</h3>
      ) : (
        <div
          className="thread-links"
          role="navigation"
          aria-label="Issue discussion"
        >
          <Link
            aria-current={!activity ? 'page' : undefined}
            replace
            state={location.state}
            to={'/issues/' + issueKey + '/comments'}
          >
            <MessageSquare />
            Comments <span>{comments.length}</span>
          </Link>
          <Link
            aria-current={activity ? 'page' : undefined}
            replace
            state={location.state}
            to={'/issues/' + issueKey + '/activity'}
          >
            <Activity />
            Activity <span>{events.length}</span>
          </Link>
          {!activity && role !== 'Viewer' && (
            <button
              className="jump"
              onClick={() => editor.current?.focus()}
            >
              <Reply />
              Write a reply
            </button>
          )}
        </div>
      )}
      {activity ? (
        <Timeline events={events} />
      ) : (
        <>
          <div
            role="log"
            aria-label="Comments"
          >
            {!comments.length && (
              <p className="empty-thread">
                <MessagesSquare />
                No comments yet.
              </p>
            )}
            {comments.map((entry, i) => (
              <div
                className="comment my-4 grid grid-cols-[34px_minmax(0,1fr)] gap-3"
                key={i}
              >
                <span
                  className="avatar"
                  data-person={entry.author}
                  aria-hidden="true"
                >
                  {entry.author
                    .split(' ')
                    .slice(0, 2)
                    .map((s) => s[0])}
                </span>
                <div
                  className="comment-body"
                  data-private={entry.kind === 'Internal'}
                >
                  <div className="byline">
                    <strong>{entry.author}</strong>
                    {!reporter && (
                      <span
                        className="audience-tag"
                        data-audience={entry.kind}
                      >
                        {entry.kind === 'Internal' ? <LockKeyhole /> : <Globe2 />}
                        {entry.kind}
                      </span>
                    )}
                    <small>{entry.time}</small>
                    {role !== 'Viewer' && (
                      <button
                        type="button"
                        className="reply"
                        aria-label={'Reply to ' + entry.author}
                        onClick={() => reply(entry)}
                      >
                        <Reply />
                        Reply
                      </button>
                    )}
                  </div>
                  <div className="markdown">
                    <Markdown
                      skipHtml
                      disallowedElements={['img']}
                    >
                      {entry.body}
                    </Markdown>
                  </div>
                  <Resources files={entry.files} />
                </div>
              </div>
            ))}
          </div>
          {role !== 'Viewer' && (
            <form
              className="composer"
              data-private={internal}
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              {!reporter && (
                <div
                  className="audience"
                  role="group"
                  aria-label="Comment visibility"
                >
                  <button
                    type="button"
                    aria-pressed={internal}
                    onClick={() => setInternal(true)}
                  >
                    <LockKeyhole />
                    Internal note
                  </button>
                  <button
                    type="button"
                    aria-pressed={!internal}
                    onClick={() => setInternal(false)}
                  >
                    <Globe2 />
                    Public reply
                  </button>
                </div>
              )}
              <textarea
                ref={editor}
                rows={3}
                maxLength={20000}
                aria-label={internal ? 'Internal note' : 'Public reply'}
                placeholder={
                  internal ? 'Write a note for your team…' : 'Write a public reply…'
                }
                value={draft}
                onChange={(e) => setDrafts({ ...drafts, [audience]: e.target.value })}
              />
              {['Internal', 'Public']
                .filter((kind) => !reporter || kind === 'Public')
                .map((kind) => (
                  <fieldset
                    disabled={kind !== audience}
                    hidden={kind !== audience}
                    key={kind + (reset[kind] ?? 0)}
                  >
                    <FilePicker onChange={(list) => setFiles({ ...files, [kind]: list })} />
                    {!!files[kind]?.length && (
                      <div className="selected-files text-[13px] wrap-anywhere">
                        {files[kind].map((f) => f.name).join(', ')}
                        <button
                          type="button"
                          onClick={() => {
                            setFiles({ ...files, [kind]: [] })
                            setReset({ ...reset, [kind]: (reset[kind] ?? 0) + 1 })
                          }}
                        >
                          Clear files
                        </button>
                      </div>
                    )}
                  </fieldset>
                ))}
              <small>Markdown supported · Mention with @name@example.com</small>
              <div className="composer-actions">
                <small>
                  {internal ? 'Only visible to the team' : 'Visible to the reporter and team'}
                </small>
                <button
                  className="primary"
                  disabled={!draft.trim()}
                >
                  <Send />
                  {internal ? 'Add note' : 'Post reply'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  )
}
