import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type Tokens = { access: string; refresh: string }
type Session = { tokens: Tokens | null; generation: number }

const initialState: Session = { tokens: null, generation: 0 }

const session = createSlice({
  name: 'session',
  initialState,
  reducers: {
    signedIn(state, action: PayloadAction<Tokens>) {
      state.generation++
      state.tokens = action.payload
    },
    refreshed(state, action: PayloadAction<Tokens>) {
      state.tokens = action.payload
    },
    signedOut(state) {
      state.tokens = null
    },
  },
})

export const { signedIn, signedOut, refreshed } = session.actions
export const sessionReducer = session.reducer
export const selectAccess = (state: { session: Session }) => state.session.tokens?.access
