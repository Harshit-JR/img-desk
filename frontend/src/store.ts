import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import { sessionReducer, signedIn, signedOut } from './session'
import { api } from './api'

const sessionListener = createListenerMiddleware()
sessionListener.startListening({
  matcher: isAnyOf(signedIn, signedOut),
  effect: (action, { dispatch }) => {
    try {
      if (signedIn.match(action)) sessionStorage.setItem('desk-session', 'active')
      else sessionStorage.removeItem('desk-session')
    } catch {
      // Storage can be disabled. In that case the session lasts until reload.
    }
    dispatch(api.util.resetApiState())
  },
})

export const store = configureStore({
  reducer: {
    session: sessionReducer,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(sessionListener.middleware).concat(api.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
