import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import { sessionReducer, signedIn, signedOut } from './session'
import { api } from './api'

const sessionListener = createListenerMiddleware()
sessionListener.startListening({
  matcher: isAnyOf(signedIn, signedOut),
  effect: (_, { dispatch }) => {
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
