import { useState } from 'react'
import { X } from 'lucide-react'
import type { Profile } from '../api'

export function Avatar({ profile }: { profile: Profile }) {
  const [failedUrl, setFailedUrl] = useState('')
  const name = profile.full_name.trim() || profile.email
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
  const url = profile.avatar_url
  if (url && url !== failedUrl && /^https?:\/\//i.test(url)) {
    return (
      <img
        className="avatar object-cover"
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(url)}
      />
    )
  }
  return (
    <span
      className="avatar"
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

export function ProfileDetails({ profile, close }: { profile: Profile; close: () => void }) {
  return (
    <>
      <div className="heading">
        <h2
          id="profile-title"
          className="text-xl font-semibold"
        >
          Your account
        </h2>
        <button
          type="button"
          className="icon"
          aria-label="Close account"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="identity my-6 gap-3">
        <Avatar profile={profile} />
        <div className="min-w-0 wrap-anywhere">
          <strong>{profile.full_name || profile.email}</strong>
          <small>{profile.email}</small>
          {profile.is_workspace_admin && (
            <span className="font-semibold text-brand">Workspace admin</span>
          )}
        </div>
      </div>
      <h3 className="mb-2 font-semibold">App memberships</h3>
      {profile.memberships.length ? (
        <ul className="divide-y divide-line">
          {profile.memberships.map((m) => (
            <li
              key={m.app_slug}
              className="flex items-center justify-between gap-3 py-3"
            >
              <span className="min-w-0 wrap-anywhere">
                {m.app_name} <span className="text-xs text-muted">{m.key_prefix}</span>
              </span>
              <span className="rounded-md bg-active px-2 py-1 text-xs font-semibold text-brand capitalize">
                {m.role}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No app memberships yet.</p>
      )}
    </>
  )
}
