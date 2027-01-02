export const states = [
  'In progress',
  'In review',
  'Todo',
  'Backlog',
  'Triage',
  'Done',
  'Cancelled',
] as const
export type Status = (typeof states)[number]
type Sample = {
  app: string
  key: string
  title: string
  status: Status
  priority: 'Urgent' | 'High' | 'Medium' | 'Low' | 'None'
  label: string
  owner: string
  time: string
}

export type Issue = Sample & {
  details: string
  reporter: string
  url: string
  files: File[]
  labels: string[]
  due: string
  sensitive: boolean
  parent: string
  links: { kind: 'Related' | 'Blocks' | 'Duplicate of'; key: string }[]
  incident?: 'Active' | 'Resolved'
  created: number
  updated: number
}
export const samples: Sample[] = [
  {
    app: 'chakra',
    key: 'CHK-150',
    title: 'Main website returns 502 after nginx reload',
    status: 'In progress',
    priority: 'Urgent',
    label: 'Outage',
    owner: 'Aman Kapoor',
    time: '30m',
  },
  {
    app: 'chakra',
    key: 'CHK-148',
    title: 'Admin login fails for new faculty accounts',
    status: 'In progress',
    priority: 'High',
    label: 'Bug',
    owner: 'Priya Nair',
    time: '1h',
  },
  {
    app: 'chakra',
    key: 'CHK-146',
    title: 'Faculty list on /department/cse shows old data',
    status: 'In review',
    priority: 'High',
    label: 'Content update',
    owner: 'Riya Shah',
    time: '1h',
  },
  {
    app: 'chakra',
    key: 'CHK-145',
    title: 'Clear stale nginx cache for faculty pages',
    status: 'Todo',
    priority: 'Medium',
    label: 'Bug',
    owner: 'Riya Shah',
    time: '3h',
  },
  {
    app: 'chakra',
    key: 'CHK-147',
    title: 'Add alt text to uploaded images',
    status: 'In progress',
    priority: 'Low',
    label: 'Feature request',
    owner: 'Priya Nair',
    time: '4h',
  },
  {
    app: 'chakra',
    key: 'CHK-141',
    title: 'Dark mode for the admin panel',
    status: 'Backlog',
    priority: 'Low',
    label: 'Feature request',
    owner: 'Priya Nair',
    time: '1d',
  },
  {
    app: 'chakra',
    key: 'CHK-139',
    title: 'Broken PDF link on the Notices page',
    status: 'Done',
    priority: 'Medium',
    label: 'Bug',
    owner: 'Aman Kapoor',
    time: '2d',
  },
  {
    app: 'channel-i',
    key: 'OMN-32',
    title: 'Unable to sign in on mobile',
    status: 'In progress',
    priority: 'High',
    label: 'Bug',
    owner: 'Aman Kapoor',
    time: '45m',
  },
  {
    app: 'noticeboard',
    key: 'NTB-18',
    title: 'Broken PDF link in the exam notice',
    status: 'Done',
    priority: 'Medium',
    label: 'Bug',
    owner: 'Riya Shah',
    time: '4d',
  },
  {
    app: 'noticeboard',
    key: 'NTB-19',
    title: 'Expired notices still appear in search',
    status: 'In review',
    priority: 'High',
    label: 'Bug',
    owner: 'Riya Shah',
    time: '4h',
  },
  {
    app: 'website',
    key: 'WEB-67',
    title: 'Refresh the admissions calendar',
    status: 'In progress',
    priority: 'Medium',
    label: 'Content update',
    owner: 'Priya Nair',
    time: '1d',
  },
]

export const stages = ['Received', 'In progress', 'Resolved'] as const
export type Report = {
  app: string
  key: string
  title: string
  kind: string
  details: string
  time: string
  status: (typeof stages)[number]
  mine: boolean
  url?: string
  files?: File[]
}

export const apps = [
  { slug: 'chakra', key_prefix: 'CHK', name: 'Chakra' },
  { slug: 'channel-i', key_prefix: 'OMN', name: 'Channel i' },
  { slug: 'noticeboard', key_prefix: 'NTB', name: 'Noticeboard' },
  { slug: 'website', key_prefix: 'WEB', name: 'Main Website' },
]

// Fixtures mirror the membership fields returned by the apps endpoint.
export const memberships = apps.slice(0, 3).map((app) => ({ ...app, role: 'reporter' }))
export const reportApps = memberships.filter((app) => app.role === 'reporter')

export const initialReports: Report[] = [
  {
    app: 'chakra',
    key: 'CHK-151',
    title: 'Faculty list is out of date on the CSE page',
    kind: 'Content update',
    details:
      'The department page still lists last year’s faculty. Please update the directory.',
    time: '12 min ago',
    status: 'Received',
    mine: true,
  },
  {
    app: 'channel-i',
    key: 'OMN-32',
    title: 'Unable to sign in on mobile',
    kind: 'Bug',
    details: 'After signing in on my phone I am returned to the login page.',
    time: '1 hour ago',
    status: 'In progress',
    mine: true,
  },
  {
    app: 'noticeboard',
    key: 'NTB-20',
    title: 'Add a filter for department notices',
    kind: 'Feature request',
    details: 'I would like to filter the notice feed to see only my department’s updates.',
    time: '3 hours ago',
    status: 'Received',
    mine: true,
  },
  {
    app: 'chakra',
    key: 'CHK-152',
    title: 'Login page loads slowly on mobile',
    kind: 'Bug',
    details: 'Signing in takes over a minute on mobile data.',
    time: '5 hours ago',
    status: 'Received',
    mine: false,
  },
  {
    app: 'chakra',
    key: 'CHK-147',
    title: 'Add alt text to uploaded images',
    kind: 'Feature request',
    details: 'Editors need a field for image descriptions.',
    time: 'Yesterday',
    status: 'In progress',
    mine: true,
  },
  {
    app: 'channel-i',
    key: 'OMN-31',
    title: 'Correct the email address on my profile',
    kind: 'User data change',
    details: 'My profile now shows the correct email address.',
    time: '2 days ago',
    status: 'Resolved',
    mine: true,
  },
  {
    app: 'noticeboard',
    key: 'NTB-18',
    title: 'Broken PDF link in the exam notice',
    kind: 'Bug',
    details: 'The revised exam schedule opens correctly now.',
    time: '4 days ago',
    status: 'Resolved',
    mine: true,
  },
]

// A preview-only sequence. Django assigns the real key on issue creation.
export function nextKey(
  slug: string,
  reports: Issue[],
  apps: { slug: string; key_prefix: string }[],
) {
  const app = apps.find((a) => a.slug === slug)
  if (!app) throw new Error('No reporter membership')
  const numbers = [...reports]
    .filter((item) => item.app === slug)
    .map((item) => Number(item.key.split('-').at(-1)))
  return app.key_prefix + '-' + (Math.max(0, ...numbers) + 1)
}
