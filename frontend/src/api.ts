import { createApi } from '@reduxjs/toolkit/query/react'
import { signedIn, type Tokens } from './session'
import { authenticatedQuery, browserHeaders, logoutSession } from './requests'

type Credentials = { email: string; password: string }

type Message = { message: string }
type Registration = Credentials & { full_name: string }
type Verification = { email: string; otp: string }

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
    forgotPassword: builder.mutation<Message, { email: string }>({
      query: (body) => ({ url: 'auth/forgot-password/', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<
      Message,
      Verification & { new_password: string; confirm_password: string }
    >({
      query: (body) => ({ url: 'auth/reset-password/', method: 'POST', body }),
    }),
    register: builder.mutation<Message, Registration>({
      query: (body) => ({ url: 'auth/register/', method: 'POST', body }),
    }),
    verifyEmail: builder.mutation<Message, Verification>({
      query: (body) => ({ url: 'auth/verify-email/', method: 'POST', body }),
    }),
    resendOtp: builder.mutation<Message, { email: string }>({
      query: (body) => ({ url: 'auth/resend-otp/', method: 'POST', body }),
    }),
    login: builder.mutation<Tokens, Credentials>({
      query: (body) => ({ url: 'auth/login/', method: 'POST', headers: browserHeaders, body }),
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

export const {
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useRegisterMutation,
  useVerifyEmailMutation,
  useResendOtpMutation,
  useLoginMutation,
  useLogoutMutation,
  useGetMeQuery,
} = api
