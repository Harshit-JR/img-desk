import { useState } from 'react'
import {
  samples,
  initialReports,
  nextKey,
  type Issue,
  type Report,
  type Status,
} from './sampleIssues'
import {
  descriptions,
  initialThreads,
  office,
  unassigned,
  type Entry,
  type Patch,
  type IssueChange,
} from './workspace'

// Only used for the local demo. Django returns the public status for reporters.
const publicStage: Record<Status, Report['status']> = {
  Triage: 'Received',
  Backlog: 'Received',
  Todo: 'Received',
  'In progress': 'In progress',
  'In review': 'In progress',
  Done: 'Resolved',
  Cancelled: 'Resolved',
}
export function asReport(i: Issue): Report {
  return {
    app: i.app,
    key: i.key,
    kind: i.label,
    title: i.title,
    details: i.details,
    time: i.time === 'Now' ? 'Just now' : i.time + ' ago',
    status: publicStage[i.status],
    mine: true,
    url: i.url,
    files: i.files,
  }
}

export type Submission = Pick<Report, 'app' | 'title' | 'details' | 'kind' | 'url' | 'files'>
function submitted(data: Submission, key: string, now: number): Issue {
  return {
    key,
    app: data.app,
    title: data.title,
    details: data.details,
    label: data.kind,
    url: data.url ?? '',
    files: data.files ?? [],
    reporter: office,
    created: now,
    updated: now,
    status: 'Triage',
    priority: 'None',
    owner: unassigned,
    time: 'Now',
    labels: [],
    due: '',
    sensitive: false,
    parent: '',
    links: [],
  }
}

function seed() {
  const now = Date.now()
  const issues: Issue[] = samples.map((sample, index) => {
    const report = initialReports.find((r) => r.key === sample.key)
    const minutes =
      parseInt(sample.time) *
      (sample.time.endsWith('d') ? 1440 : sample.time.endsWith('h') ? 60 : 1)
    const updated = now - minutes * 60000
    return {
      ...submitted(
        {
          app: sample.app,
          title: sample.title,
          kind: sample.label,
          details: report?.details ?? descriptions[sample.key],
        },
        sample.key,
        updated,
      ),
      ...sample,
      reporter: report?.mine || sample.key === 'CHK-146' ? office : 'Registrar',
      created: updated - (index + 1) * 3600000,
      incident:
        sample.key === 'CHK-150' ? 'Active' : sample.key === 'NTB-19' ? 'Resolved' : undefined,
      labels: sample.key === 'CHK-145' ? ['Cache'] : sample.key === 'CHK-148' ? ['Auth'] : [],
      parent: sample.key === 'CHK-145' ? 'CHK-146' : '',
    }
  })
  for (const r of initialReports) {
    if (issues.some((i) => i.key === r.key)) continue
    const minutes =
      parseInt(r.time) * (r.time.includes('day') ? 1440 : r.time.includes('hour') ? 60 : 1)
    issues.push({
      ...submitted(r, r.key, now - minutes * 60000),
      reporter: r.mine ? office : 'Registrar',
      time:
        minutes >= 1440
          ? minutes / 1440 + 'd'
          : minutes >= 60
            ? minutes / 60 + 'h'
            : minutes + 'm',
      status: r.status === 'Resolved' ? 'Done' : 'Triage',
    })
  }
  return issues
}

const fields: Record<keyof Patch, string> = {
  title: 'Title',
  details: 'Description',
  owner: 'Assignee',
  status: 'Status',
  priority: 'Priority',
  due: 'Due date',
  parent: 'Parent',
  links: 'Links',
  labels: 'Labels',
  sensitive: 'Sensitive',
}
function display(value: Issue[keyof Patch]) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value))
    return (
      value.map((v) => (typeof v === 'string' ? v : v.kind + ' ' + v.key)).join(', ') || 'None'
    )
  return value || 'None'
}
function event(author: string, body: string): Entry {
  return { kind: 'Activity', time: 'Just now', author, body }
}
function uploads(author: string, files: File[] = []) {
  return files.map((f) => event(author, 'Attached ' + f.name))
}

export function usePreview(user: string, reportApps: { slug: string; key_prefix: string }[]) {
  const [issues, setIssues] = useState(seed)
  const [submittedKeys, setSubmittedKeys] = useState<string[]>([])
  const [threads, setThreads] = useState(initialThreads)
  function append(key: string, ...entries: Entry[]) {
    setThreads((t) => ({ ...t, [key]: [...(t[key] ?? []), ...entries] }))
  }
  function create(data: Submission) {
    const key = nextKey(data.app, issues, reportApps)
    setSubmittedKeys((keys) => [...keys, key])
    const issue = { ...submitted(data, key, Date.now()), reporter: user }
    setIssues((list) => [issue, ...list])
    append(key, event(user, 'Reported the issue.'), ...uploads(user, data.files))
    return key
  }
  function post(key: string, entry: Entry) {
    append(
      key,
      entry,
      event(
        entry.author,
        entry.kind === 'Internal' ? 'Added an internal note.' : 'Posted a public reply.',
      ),
      ...uploads(entry.author, entry.files),
    )
  }
  const change: IssueChange = (issue, changes, action = '') => {
    const patch = { ...changes }
    if (issue.status === 'Triage' && patch.owner && patch.owner !== unassigned)
      patch.status = 'Todo'
    const differences = (Object.keys(patch) as (keyof Patch)[]).flatMap((field) => {
      const before = issue[field]
      const after = patch[field]
      if (after === undefined || JSON.stringify(before) === JSON.stringify(after)) return []
      return [{ field: fields[field], from: display(before), to: display(after) }]
    })
    if (!differences.length) return
    const updated = { ...issue, ...patch, time: 'Now', updated: Date.now() }
    setIssues((list) => list.map((i) => (i.key === issue.key ? updated : i)))
    append(issue.key, { ...event(user, action), changes: differences })
  }
  function reopen(key: string, byReporter = false) {
    const issue = issues.find((i) => i.key === key)
    if (
      !issue ||
      !['Done', 'Cancelled'].includes(issue.status) ||
      (byReporter && issue.reporter !== user)
    )
      return
    const updated: Issue = {
      ...issue,
      status: 'Triage',
      links: issue.links.filter((l) => l.kind !== 'Duplicate of'),
      time: 'Now',
      updated: Date.now(),
    }
    setIssues((list) => list.map((i) => (i.key === key ? updated : i)))
    append(key, {
      ...event(user, 'Reopened the issue.'),
      changes: [{ field: 'Status', from: issue.status, to: 'Triage' }],
    })
  }
  return { submittedKeys, issues, threads, create, post, change, reopen }
}
