export const apps = [
  { slug: 'chakra', key_prefix: 'CHK', name: 'Chakra' },
  { slug: 'channel-i', key_prefix: 'OMN', name: 'Channel i' },
  { slug: 'noticeboard', key_prefix: 'NTB', name: 'Noticeboard' },
  { slug: 'website', key_prefix: 'WEB', name: 'Main Website' },
]

// Fixtures mirror the membership fields returned by the apps endpoint.
export const memberships = apps.slice(0, 3).map((app) => ({ ...app, role: 'reporter' }))
export const reportApps = memberships.filter((app) => app.role === 'reporter')
