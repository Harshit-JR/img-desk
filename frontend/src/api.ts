import { createApi } from '@reduxjs/toolkit/query/react'
import { signedIn, type Tokens } from './session'
import { authenticatedQuery, logoutSession } from './requests'

type Credentials = { email: string; password: string }

export type Profile = {
  id: number
  email: string
  full_name: string
  avatar_url: string
  is_email_verified: boolean
  is_workspace_admin: boolean
  memberships: {
    app_name: string
    app_slug: string
    key_prefix: string
    role: 'reporter' | 'viewer' | 'developer' | 'maintainer'
  }[]
  statistics: { reported: number; assigned: number; workbooks: number }
}

export const api = createApi({
  baseQuery: authenticatedQuery,
  endpoints: (builder) => ({
    login: builder.mutation<Tokens, Credentials>({
      query: (body) => ({ url: 'auth/login/', method: 'POST', body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          dispatch(signedIn(data))
        } catch {
          // The mutation exposes the error to the login form.
        }
      },
    }),
    logout: builder.mutation<void, void>({
      queryFn: (_, context) => logoutSession(context),
    }),
    getMe: builder.query<Profile, void>({
      query: () => 'auth/me/',
    }),
  }),
})

export const { useLoginMutation, useLogoutMutation, useGetMeQuery } = api
