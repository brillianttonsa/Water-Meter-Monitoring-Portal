import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Droplets, LogIn } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  getCurrentStaff,
  loginStaff,
  STAFF_QUERY_KEY,
} from '../api/auth.api'
import { LoadingState } from '../components/common/States'

interface LoginLocationState {
  from?: {
    pathname?: string
  }
}

export function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentStaff = useQuery({
    queryKey: STAFF_QUERY_KEY,
    queryFn: getCurrentStaff,
    retry: false,
    staleTime: 60_000,
  })
  const login = useMutation({
    mutationFn: () => loginStaff(username, password),
    onSuccess: (staff) => {
      queryClient.setQueryData(STAFF_QUERY_KEY, staff)
      const state = location.state as LoginLocationState | null
      const destination = state?.from?.pathname
      navigate(destination?.startsWith('/') && destination !== '/login' ? destination : '/', {
        replace: true,
      })
    },
  })

  if (currentStaff.isPending) {
    return <LoadingState label="Checking staff session…" />
  }
  if (currentStaff.isSuccess) {
    return <Navigate to="/" replace />
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    login.mutate()
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand">
          <span className="brand-mark"><Droplets size={22} /></span>
          <span>AquaMeter</span>
        </div>
        <p className="eyebrow">Staff access</p>
        <h1 id="login-title">Sign in to your portal</h1>
        <p className="auth-description">Use your staff account to continue.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            maxLength={100}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {login.isError ? (
            <p className="auth-error" role="alert">
              Sign-in failed. Check your username and password, then try again.
            </p>
          ) : null}
          <button className="button button--primary auth-submit" type="submit" disabled={login.isPending}>
            <LogIn size={17} />
            {login.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
