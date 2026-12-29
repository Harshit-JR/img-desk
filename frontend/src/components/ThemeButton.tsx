import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export default function ThemeButton() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button
      type="button"
      className="theme-button flex min-h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-outline text-secondary hover:bg-soft max-[701px]:min-h-11"
      title={label}
      aria-label={label}
      onClick={() => {
        const next = dark ? 'light' : 'dark'
        document.documentElement.dataset.theme = next
        setDark(!dark)
        try {
          localStorage.setItem('desk-theme', next)
        } catch {
          /* Session only */
        }
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
