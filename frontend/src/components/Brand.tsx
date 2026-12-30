import { Globe2, AudioLines, Megaphone, Aperture } from 'lucide-react'
import { apps } from '../sampleIssues'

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
  return apps.find((a) => a.slug === slug)?.name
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
