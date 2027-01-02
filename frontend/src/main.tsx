import { Provider } from 'react-redux'
import { store } from './store'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Auth from './components/Auth'
import App from './App.tsx'
import RequireSession from './components/RequireSession'
import { browserHeaders } from './requests'
import { signedIn, signedOut } from './session'

const root = createRoot(document.getElementById('root')!)

async function start() {
  let restore = false
  try {
    restore = sessionStorage.getItem('desk-session') === 'active'
  } catch {
    // No session marker available.
  }
  if (restore) {
    root.render(
      <p
        className="p-8"
        role="status"
      >
        Restoring your session?
      </p>,
    )
    try {
      const response = await fetch('/api/auth/refresh/', {
        method: 'POST',
        headers: browserHeaders,
        signal: AbortSignal.timeout(15000),
      })
      if ([400, 401, 403].includes(response.status)) store.dispatch(signedOut())
      else {
        if (!response.ok) throw new Error()
        const { access } = await response.json()
        if (typeof access !== 'string' || !access) throw new Error()
        store.dispatch(signedIn({ access }))
      }
    } catch {
      root.render(
        <div className="grid justify-items-center gap-4 p-8">
          <p role="alert">Could not restore your session.</p>
          <button
            className="secondary"
            onClick={start}
          >
            Retry
          </button>
          <button
            onClick={() => {
              store.dispatch(signedOut())
              window.location.replace('/login')
            }}
          >
            Return to sign in
          </button>
        </div>,
      )
      return
    }
  }
  root.render(
    <StrictMode>
      <Provider store={store}>
        <BrowserRouter>
          <Routes>
            <Route
              path="/forgot-password"
              element={<Auth />}
            />
            <Route
              path="/reset-password"
              element={<Auth />}
            />
            <Route
              path="/login"
              element={<Auth />}
            />
            <Route
              path="/register"
              element={<Auth />}
            />
            <Route
              path="/verify"
              element={<Auth />}
            />
            <Route element={<RequireSession />}>
              <Route
                path="*"
                element={<App />}
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </Provider>
    </StrictMode>,
  )
}
void start()
