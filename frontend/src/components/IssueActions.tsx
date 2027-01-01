import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, GitMerge, Pencil, UserPlus, X, XCircle, Link2 } from 'lucide-react'
import type { Issue } from '../sampleIssues'
import { people, type IssueChange, type Patch } from '../workspace'

type Actions = { item: Issue; workspace: Issue[]; change: IssueChange }

function Choices({ options }: { options: Issue[] }) {
  return options.map((i) => (
    <option
      key={i.key}
      value={i.key}
    >
      {i.key} · {i.title}
    </option>
  ))
}

export function TriageActions({ item, workspace, change }: Actions) {
  const modal = useRef<HTMLDialogElement>(null)
  const [action, setAction] = useState('Assign')
  const targets = workspace.filter(
    (i) => i.app === item.app && i.key !== item.key && i.status !== 'Cancelled',
  )
  function open(name: string) {
    setAction(name)
    modal.current?.showModal()
  }
  const active = item.incident === 'Active'
  return (
    <div className="decisions mt-[18px] gap-2">
      <button
        className="primary"
        disabled={active}
        onClick={() => change(item, { status: 'Backlog' }, 'Accepted into backlog.')}
      >
        <Archive />
        Accept
      </button>
      <button
        className="secondary"
        onClick={() => open('Assign')}
      >
        <UserPlus />
        Assign
      </button>
      <button
        className="secondary"
        disabled={active || !targets.length}
        onClick={() => open('Merge')}
      >
        <GitMerge />
        Merge
      </button>
      <button
        className="secondary"
        disabled={active}
        onClick={() => open('Decline')}
      >
        <XCircle />
        Decline
      </button>
      {active && <p>Resolve the incident before accepting, merging or declining.</p>}
      <dialog
        ref={modal}
        className="compose"
        aria-label={action + ' report'}
      >
        <form
          key={action}
          onSubmit={(e) => {
            e.preventDefault()
            const value = String(new FormData(e.currentTarget).get('target'))
            modal.current?.close()
            if (action === 'Assign')
              change(
                item,
                { owner: value, status: 'Todo' },
                'Assigned to ' + value + ' in Todo.',
              )
            if (action === 'Decline')
              change(item, { status: 'Cancelled' }, 'Declined the report.')
            if (action === 'Merge')
              change(
                item,
                {
                  status: 'Cancelled',
                  links: [...item.links, { kind: 'Duplicate of', key: value }],
                },
                'Merged into ' + value + '.',
              )
          }}
        >
          <h2>
            {action} {item.key}
          </h2>
          {action === 'Assign' && (
            <label>
              Assign to
              <select
                name="target"
                required
                defaultValue=""
              >
                <option
                  value=""
                  disabled
                >
                  Choose a team member
                </option>
                {people.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          )}
          {action === 'Merge' && (
            <label>
              Duplicate of
              <select
                name="target"
                required
                defaultValue=""
              >
                <option
                  value=""
                  disabled
                >
                  Select another issue
                </option>
                <Choices options={targets} />
              </select>
            </label>
          )}
          {action !== 'Assign' && (
            <p>This cancels the report. The reporter will see Resolved.</p>
          )}
          <div className="actions justify-end">
            <button
              type="button"
              className="secondary"
              onClick={() => modal.current?.close()}
            >
              Cancel
            </button>
            <button className="primary">{action}</button>
          </div>
        </form>
      </dialog>
    </div>
  )
}

export function EditIssue({
  item,
  workspace,
  change,
  manager,
}: Actions & { manager: boolean }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const siblings = workspace.filter((i) => i.app === item.app && i.key !== item.key)
  function parentAllowed(candidate: Issue) {
    let current: Issue | undefined = candidate
    while (current) {
      if (current.parent === item.key) return false
      const key: string = current.parent
      current = siblings.find((i) => i.key === key)
    }
    return true
  }
  return (
    <>
      <button
        className="edit-link"
        onClick={() => {
          setError('')
          modal.current?.querySelector('form')?.reset()
          modal.current?.showModal()
        }}
      >
        <Pencil />
        Edit issue
      </button>
      <dialog
        className="compose"
        ref={modal}
        aria-label="Edit issue"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const get = (name: string) => String(data.get(name) ?? '').trim()
            const labels = [
              ...new Set(
                get('labels')
                  .split(',')
                  .map((l) => l.trim())
                  .filter(Boolean),
              ),
            ]
            if (!get('title') || !get('details'))
              return setError('Title and description are required.')
            if (labels.length > 30 || labels.some((l) => l.length > 60))
              return setError('Use up to 30 labels of 60 characters each.')
            const patch: Patch = { title: get('title'), details: get('details'), labels }
            if (manager) {
              patch.due = get('due')
              patch.sensitive = data.has('sensitive')
              patch.parent = get('parent')
              const key = get('target')
              const kind = get('relation') === 'Blocks' ? 'Blocks' : 'Related'
              if (key && !item.links.some((l) => l.key === key && l.kind === kind))
                patch.links = [...item.links, { key, kind }]
            }
            modal.current?.close()
            change(item, patch)
          }}
        >
          <div className="heading">
            <h2>Edit {item.key}</h2>
            <button
              type="button"
              className="icon"
              aria-label="Close"
              onClick={() => modal.current?.close()}
            >
              <X />
            </button>
          </div>
          <label>
            Title
            <input
              name="title"
              required
              maxLength={255}
              defaultValue={item.title}
            />
          </label>
          <label>
            Description
            <textarea
              name="details"
              rows={4}
              required
              maxLength={50000}
              defaultValue={item.details}
            />
          </label>
          <label>
            Labels
            <input
              name="labels"
              defaultValue={item.labels.join(', ')}
              placeholder="Separate labels with commas"
            />
          </label>
          {manager && (
            <>
              <div className="fields grid-cols-2">
                <label>
                  Due date
                  <input
                    type="date"
                    name="due"
                    defaultValue={item.due}
                  />
                </label>
                <label>
                  Parent issue
                  <select
                    name="parent"
                    defaultValue={item.parent}
                  >
                    <option value="">No parent</option>
                    <Choices options={siblings.filter(parentAllowed)} />
                  </select>
                </label>
              </div>
              <div className="fields grid-cols-2">
                <label>
                  Add relationship
                  <select name="relation">
                    <option>Related</option>
                    <option>Blocks</option>
                  </select>
                </label>
                <label>
                  Link to
                  <select name="target">
                    <option value="">Choose issue</option>
                    <Choices options={siblings} />
                  </select>
                </label>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  name="sensitive"
                  defaultChecked={item.sensitive}
                />
                Mark as sensitive
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions justify-end">
            <button
              type="button"
              className="secondary"
              onClick={() => modal.current?.close()}
            >
              Cancel
            </button>
            <button className="primary">Save changes</button>
          </div>
        </form>
      </dialog>
    </>
  )
}

export function IssueLinks({ item, workspace }: Pick<Actions, 'item' | 'workspace'>) {
  const links = [
    ...(item.parent ? [{ kind: 'Parent', key: item.parent }] : []),
    ...workspace
      .filter((i) => i.parent === item.key)
      .map((i) => ({ kind: 'Sub-issue', key: i.key })),
    ...item.links,
  ]
  if (!links.length) return null
  return (
    <div className="issue-links mt-3.5 grid gap-[5px] text-secondary">
      {links.map(({ kind, key }) => (
        <Link
          key={kind + key}
          to={'/issues/' + key + '/comments'}
        >
          <Link2 />
          {kind}
          <strong>{key}</strong> {workspace.find((i) => i.key === key)?.title}
        </Link>
      ))}
    </div>
  )
}
