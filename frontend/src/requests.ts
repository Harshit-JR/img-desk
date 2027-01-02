import {
  fetchBaseQuery,
  type BaseQueryApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react'
import { refreshed, selectAccess, signedOut, type Tokens } from './session'
import type { RootState } from './store'

export const browserHeaders = { 'X-Desk-Session': 'browser' }
const plain = fetchBaseQuery({ baseUrl: '/api/', timeout: 15000 })
const authorized = fetchBaseQuery({
  timeout: 15000,
  baseUrl: '/api/',
  prepareHeaders(headers, { getState }) {
    const access = selectAccess(getState() as RootState)
    if (access) headers.set('Authorization', 'Bearer ' + access)
    return headers
  },
})

function session(context: BaseQueryApi) {
  return (context.getState() as RootState).session
}

// Django rotates refresh tokens. A token pair must only be exchanged once.
const pending = new WeakMap<Tokens, Promise<Tokens | null>>()

async function rotate(tokens: Tokens, context: BaseQueryApi) {
  // A cancelled profile request should not cancel a shared refresh.
  const result = await plain(
    { url: 'auth/refresh/', method: 'POST', headers: browserHeaders },
    { ...context, signal: new AbortController().signal },
    {},
  )
  const current = session(context).tokens === tokens
  if (result.error) {
    if (current && [400, 401, 403].includes(Number(result.error.status))) {
      context.dispatch(signedOut())
    }
    return null
  }
  const pair = result.data as Tokens
  if (!pair?.access) return null
  if (current) context.dispatch(refreshed(pair))
  return pair
}

export const authenticatedQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, context, options) => {
  if (
    [
      'login',
      'register',
      'verifyEmail',
      'resendOtp',
      'forgotPassword',
      'resetPassword',
    ].includes(context.endpoint)
  )
    return plain(args, context, options)
  const { tokens, generation } = session(context)
  const result = await authorized(args, context, options)
  if (result.error?.status !== 401 || !tokens) return result

  if (session(context).tokens === tokens) {
    let refresh = pending.get(tokens)
    if (!refresh) {
      refresh = rotate(tokens, context).finally(() => pending.delete(tokens))
      pending.set(tokens, refresh)
    }
    if (!(await refresh)) return result
  }
  const current = session(context)
  if (!current.tokens || current.generation !== generation || context.signal.aborted)
    return result
  return authorized(args, context, options)
}

export async function logoutSession(context: BaseQueryApi) {
  const { tokens } = session(context)
  context.dispatch(signedOut())
  if (!tokens) return { data: undefined }
  await pending.get(tokens)
  const result = await plain(
    { url: 'auth/logout/', method: 'POST', headers: browserHeaders },
    context,
    {},
  )
  if (result.error) return { error: result.error }
  return { data: undefined }
}
