import ThemeButton from './components/ThemeButton'

export default function App() {
  return (
    <main className="flex items-center justify-between gap-4 border-b border-line bg-surface p-4 sm:p-8">
      <h1 className="text-2xl font-semibold">IMG Desk</h1>
      <ThemeButton />
    </main>
  )
}
