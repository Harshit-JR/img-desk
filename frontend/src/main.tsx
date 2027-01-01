import { Provider } from 'react-redux'
import { store } from './store'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Auth from './components/Auth'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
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
          <Route
            path="*"
            element={<App />}
          />
        </Routes>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)
