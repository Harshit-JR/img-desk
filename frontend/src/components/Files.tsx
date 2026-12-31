import { useState } from 'react'
import { Download, ExternalLink, Paperclip } from 'lucide-react'

export function FilePicker({ onChange }: { onChange: (files: File[]) => void }) {
  const [error, setError] = useState('')
  return (
    <label className="files font-[540]">
      <span>
        <Paperclip /> Attach files <small>Up to 5 MiB each</small>
      </span>
      <input
        type="file"
        multiple
        onChange={(e) => {
          const list = Array.from(e.target.files ?? [])
          const invalid = list.some((file) => !file.size || file.size > 5242880)
          const message = invalid ? 'Select non-empty files of at most 5 MiB each.' : ''
          e.target.setCustomValidity(message)
          setError(message)
          onChange(invalid ? [] : list)
        }}
      />
      {error && <span role="alert">{error}</span>}
    </label>
  )
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function Resources({ files, url }: { files?: File[]; url?: string }) {
  if (!files?.length && !url) return null
  return (
    <div className="resources">
      {url && /^https?:\/\//i.test(url) && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink />
          {url}
        </a>
      )}
      {files?.map((file, i) => (
        <button
          type="button"
          key={i}
          onClick={() => download(file)}
        >
          <Download />
          {file.name} <small>{Math.ceil(file.size / 1024)} KB</small>
        </button>
      ))}
    </div>
  )
}
