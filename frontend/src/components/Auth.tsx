import { useState, type FormEvent } from 'react'
import { useSelector } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LoaderCircle, MailCheck } from 'lucide-react'
import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useRegisterMutation,
  useLoginMutation,
  useVerifyEmailMutation,
  useResendOtpMutation,
  useGetMeQuery,
  useLogoutMutation,
} from '../api'
import { selectAccess } from '../session'
import { Brand } from './Brand'
import ThemeButton from './ThemeButton'

function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error) {
    if (error.status === 401)
      return 'Check your email and password and make sure your email is verified.'
    if (error.status === 429) return 'Too many attempts. Please wait before trying again.'
    if (
      error.status === 400 &&
      'data' in error &&
      error.data &&
      typeof error.data === 'object'
    ) {
      const messages = Object.values(error.data)
        .flat()
        .filter((value) => typeof value === 'string')
      if (messages.length) return messages.join(' ')
    }
  }
  return 'Could not complete the request. Check your connection and try again.'
}

function Account() {
  const { data, isError, refetch } = useGetMeQuery()
  const [logout] = useLogoutMutation()
  return (
    <div className="grid gap-5">
      <h1>Signed in</h1>
      {data ? (
        <div className="wrap-anywhere">
          <strong>{data.full_name}</strong>
          <p className="text-muted">{data.email}</p>
        </div>
      ) : isError ? (
        <button
          className="secondary"
          onClick={() => refetch()}
        >
          Retry loading profile
        </button>
      ) : (
        <p role="status">Loading profile…</p>
      )}
      <button
        className="secondary"
        onClick={() => logout()}
      >
        Sign out
      </button>
    </div>
  )
}

function RecoveryForm() {
  const { pathname, state } = useLocation()
  const resetting = pathname === '/reset-password'
  const navigate = useNavigate()
  const [forgot, request] = useForgotPasswordMutation()
  const [reset, update] = useResetPasswordMutation()
  const busy = request.isLoading || update.isLoading
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    setError('')
    try {
      if (!resetting) {
        const result = await forgot({ email }).unwrap()
        navigate('/reset-password', { state: { email, notice: result.message } })
        return
      }
      const new_password = String(form.get('new_password'))
      const confirm_password = String(form.get('confirm_password'))
      if (new_password !== confirm_password) {
        setError('Passwords do not match.')
        return
      }
      const otp = String(form.get('otp'))
      const result = await reset({ email, otp, new_password, confirm_password }).unwrap()
      navigate('/login', { replace: true, state: { email, notice: result.message } })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <>
      <h1>{resetting ? 'Reset your password' : 'Forgot your password?'}</h1>
      <p className="mt-2 mb-6 text-muted">
        {resetting
          ? (state?.notice ?? 'Enter your six-digit reset code and choose a new password.')
          : 'Enter your account email to request a six-digit reset code.'}
      </p>
      <form
        onSubmit={submit}
        aria-busy={busy}
      >
        <label>
          Email address
          <input
            type="email"
            name="email"
            required
            maxLength={255}
            autoComplete="username"
            defaultValue={state?.email ?? ''}
          />
        </label>
        {resetting && (
          <>
            <label>
              Reset code
              <input
                name="otp"
                required
                pattern="[0-9]{6}"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                className="tracking-[.35em]"
              />
            </label>
            <label>
              New password
              <input
                name="new_password"
                type={visible ? 'text' : 'password'}
                required
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm password
              <input
                name="confirm_password"
                type={visible ? 'text' : 'password'}
                required
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <button
              type="button"
              className="flex items-center gap-2 justify-self-start text-secondary"
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
              {visible ? 'Hide passwords' : 'Show passwords'}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          className="primary min-h-11"
          disabled={busy}
        >
          {resetting ? 'Reset password' : 'Send reset code'}
          {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
        </button>
      </form>
      <div className="mt-6 grid justify-items-center gap-3 text-brand">
        <Link
          className="hover:underline"
          to={resetting ? '/forgot-password' : '/reset-password'}
          state={{ email: state?.email }}
        >
          {resetting ? 'Request a new code' : 'I already have a code'}
        </Link>
        <Link
          className="hover:underline"
          to="/login"
        >
          Back to sign in
        </Link>
      </div>
    </>
  )
}

function AuthForm() {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()
  const signup = pathname === '/register'
  const verify = pathname === '/verify'
  const [register] = useRegisterMutation()
  const [login] = useLoginMutation()
  const [verifyEmail] = useVerifyEmailMutation()
  const [resend] = useResendOtpMutation()
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<string>(state?.notice ?? '')
  const action = signup ? 'Create account' : verify ? 'Verify email' : 'Sign in'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password') ?? '')
    const resending = (event.nativeEvent as SubmitEvent).submitter?.id === 'resend'
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (signup) {
        const full_name = String(form.get('full_name')).trim()
        const result = await register({ email, password, full_name }).unwrap()
        navigate('/verify', { state: { email, notice: result.message } })
      } else if (verify && resending) {
        const result = await resend({ email }).unwrap()
        setNotice(result.message)
      } else if (verify) {
        const result = await verifyEmail({ email, otp: String(form.get('otp')) }).unwrap()
        navigate('/login', { replace: true, state: { email, notice: result.message } })
      } else {
        await login({ email, password }).unwrap()
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {verify && <MailCheck className="mb-4 size-7 text-brand" />}
      <h1>
        {signup ? 'Create your account' : verify ? 'Check your inbox' : 'Sign in to IMG Desk'}
      </h1>
      <p className="mt-2 mb-7 text-muted">
        {signup
          ? 'Use an email you can access to verify your account.'
          : verify
            ? 'Enter the six-digit code from your email.'
            : 'Report issues and follow their progress.'}
      </p>
      <form
        onSubmit={submit}
        aria-busy={busy}
      >
        {signup && (
          <label>
            Full name
            <input
              name="full_name"
              autoComplete="name"
              required
              maxLength={150}
              pattern=".*\S.*"
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            defaultValue={state?.email ?? ''}
          />
        </label>
        {verify ? (
          <label>
            Verification code
            <input
              name="otp"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              className="tracking-[.35em]"
            />
          </label>
        ) : (
          <div>
            <label htmlFor="password">Password</label>
            <div className="relative mt-2">
              <input
                id="password"
                name="password"
                required
                type={visible ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'}
                maxLength={255}
                style={{ paddingRight: 48 }}
              />
              <button
                type="button"
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted"
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
        )}
        {!signup && !verify && (
          <Link
            to="/forgot-password"
            className="justify-self-end font-semibold text-brand hover:underline"
          >
            Forgot password?
          </Link>
        )}
        {notice && (
          <p
            className="rounded-lg bg-active p-3 text-brand"
            role="status"
          >
            {notice}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button
          className="primary min-h-11"
          disabled={busy}
        >
          {action}
          {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
        </button>
        {verify && (
          <button
            id="resend"
            type="submit"
            disabled={busy}
            formNoValidate
            className="font-semibold text-brand"
            onClick={(e) => {
              const input = e.currentTarget.form?.elements.namedItem(
                'email',
              ) as HTMLInputElement
              if (!input.reportValidity()) e.preventDefault()
            }}
          >
            Resend code
          </button>
        )}
      </form>
      <div className="mt-6 grid justify-items-center gap-3 border-t border-line pt-5 text-muted">
        <p>
          {signup || verify ? 'Already verified?' : 'New to IMG Desk?'}{' '}
          <Link
            className="font-semibold text-brand hover:underline"
            to={signup || verify ? '/login' : '/register'}
          >
            {signup || verify ? 'Sign in' : 'Create account'}
          </Link>
        </p>
        {!verify && !signup && (
          <Link
            className="hover:underline"
            to="/verify"
          >
            Verify an existing account
          </Link>
        )}
      </div>
    </>
  )
}

export default function Auth() {
  const access = useSelector(selectAccess)
  const location = useLocation()
  return (
    <main className="flex min-h-dvh flex-col bg-page p-5 sm:p-8">
      <div className="flex items-center justify-between">
        <Brand />
        <ThemeButton />
      </div>
      <div className="grid flex-1 place-items-center py-8">
        <section className="w-full max-w-[430px] rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-9 [&_input]:min-h-11">
          {access ? (
            <Account />
          ) : ['/forgot-password', '/reset-password'].includes(location.pathname) ? (
            <RecoveryForm key={location.key} />
          ) : (
            <AuthForm key={location.key} />
          )}
        </section>
      </div>
    </main>
  )
}
