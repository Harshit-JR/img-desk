import { Globe2, AudioLines, Megaphone, Aperture } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import type { Profile } from '../api'

export function AppMark({ slug }: { slug: string }) {
  const Mark =
    slug === 'chakra'
      ? Aperture
      : slug === 'channel-i'
        ? AudioLines
        : slug === 'noticeboard'
          ? Megaphone
          : Globe2
  return (
    <span
      aria-hidden="true"
      className={'app-mark ' + slug}
    >
      <Mark />
    </span>
  )
}

export function AppName({ slug }: { slug: string }) {
  return (
    useOutletContext<Profile>().memberships.find((m) => m.app_slug === slug)?.app_name ?? slug
  )
}

export function Brand() {
  return (
    <div className="brand flex items-center gap-2.5 whitespace-nowrap text-[19px] font-[730] tracking-[-0.045em]">
      <svg
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M2 8 16 1l14 7-14 7z" />
        <path
          d="m2 13 14 7 14-7v6l-14 7-14-7z"
          opacity=".78"
        />
        <path d="M2 23l14 7v-4L2 19z" />
      </svg>{' '}
      IMG Desk
    </div>
  )
}
