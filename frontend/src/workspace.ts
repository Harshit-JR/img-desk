import type { Issue, Status } from './sampleIssues'

export const moves: Record<Status, Status[]> = {
  Backlog: ['Todo'],
  Todo: ['Backlog', 'In progress'],
  'In progress': ['Todo', 'In review'],
  'In review': ['In progress', 'Done'],
  Done: [],
  Triage: [],
  Cancelled: [],
}

export const priorities = ['Urgent', 'High', 'Medium', 'Low', 'None'] as const
export const people = ['Aman Kapoor', 'Priya Nair', 'Riya Shah']
export const unassigned = 'Unassigned'
export const user = 'Aman Kapoor'
export const office = 'CSE Dept. Office'
export const emails: Record<string, string> = {
  [user]: 'aman@example.com',
  'Priya Nair': 'priya@example.com',
  'Riya Shah': 'riya@example.com',
  [office]: 'cse@example.com',
  Registrar: 'registrar@example.com',
}
export type Transition = { field: string; from: string; to: string }
export type Entry = {
  changes?: Transition[]
  files?: File[]
  author: string
  body: string
  time: string
  kind: 'Internal' | 'Public' | 'Activity'
}
export type Discussion = {
  entries: Entry[]
  post: (entry: Entry) => void
}

export const descriptions: Record<string, string> = {
  'CHK-150':
    'The main site started returning 502 errors after the last nginx reload. The homepage and department pages are affected.',
  'CHK-148':
    'New faculty accounts can sign in to the portal, but opening the admin panel brings them back to the login screen.',
  'CHK-146':
    'The faculty list was updated on Monday. The public CSE page still shows last semester’s list on desktop and mobile.',
  'CHK-145':
    'Invalidate the cached faculty pages and verify that the public directory matches the published records.',
  'CHK-141':
    'Add a dark theme to the administrator dashboard and remember the choice between visits.',
  'CHK-139':
    'The Notices page linked to a removed file. The replacement PDF now opens correctly.',
  'NTB-19': 'Search still includes archived notices after the expiry date.',
  'WEB-67': 'Update the admissions calendar to reflect the revised counselling dates.',
}

export const initialThreads: Record<string, Entry[]> = {
  'CHK-150': [
    {
      author: 'Aman Kapoor',
      kind: 'Activity',
      time: '38m ago',
      body: 'Started investigating the incident.',
    },
    {
      author: 'Priya Nair',
      kind: 'Internal',
      time: '35m ago',
      body: 'The upstream health check is failing. Can you check the application logs?',
    },
    {
      author: 'Aman Kapoor',
      kind: 'Public',
      time: '30m ago',
      body: 'We’re investigating the outage and will post an update here.',
    },
  ],
  'CHK-146': [
    {
      author: 'CSE Dept. Office',
      kind: 'Activity',
      time: '3h ago',
      body: 'Reported the outdated faculty list.',
    },
    {
      author: 'Aman Kapoor',
      kind: 'Activity',
      time: '2h ago',
      body: 'Assigned the issue to Riya Shah.',
      changes: [{ field: 'Assignee', from: 'Unassigned', to: 'Riya Shah' }],
    },
    {
      author: 'Riya Shah',
      kind: 'Activity',
      time: '1h ago',
      body: 'Changed status from In progress to In review.',
      changes: [{ field: 'Status', from: 'In progress', to: 'In review' }],
    },
    {
      author: 'CSE Dept. Office',
      kind: 'Public',
      time: '3h ago',
      body: 'Refreshing the page still shows the old list.',
    },
    {
      author: 'Aman Kapoor',
      kind: 'Internal',
      time: '2h ago',
      body: 'Check the cache invalidation hook after publishing.',
    },
    {
      author: 'Riya Shah',
      kind: 'Internal',
      time: '1h ago',
      body: 'The fix is ready for review.',
    },
  ],
  'OMN-32': [
    {
      author: 'Aman Kapoor',
      kind: 'Public',
      time: '1h ago',
      body: 'We reproduced this on mobile. Which browser were you using?',
    },
    {
      author: 'Priya Nair',
      kind: 'Internal',
      time: '45m ago',
      body: 'Check the session cookie settings first.',
    },
  ],
  'CHK-147': [
    {
      author: 'Priya Nair',
      kind: 'Public',
      time: 'Yesterday',
      body: 'We’re working on an image description field for editors.',
    },
  ],
  'CHK-139': [
    {
      author: 'Aman Kapoor',
      kind: 'Public',
      time: '2d ago',
      body: 'The new link is live. Please try downloading the PDF again.',
    },
  ],
}

export type Patch = Partial<
  Pick<
    Issue,
    | 'status'
    | 'owner'
    | 'priority'
    | 'title'
    | 'details'
    | 'labels'
    | 'due'
    | 'sensitive'
    | 'parent'
    | 'links'
  >
>
export type IssueChange = (issue: Issue, changes: Patch, action?: string) => void
