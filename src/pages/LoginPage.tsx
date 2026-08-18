import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { BrandLogo } from '../components/BrandLogo'
import { MaterialIcon } from '../components/MaterialIcon'

const FEATURES = [
  {
    icon: 'warehouse',
    title: 'Live yard occupancy',
    detail: 'Real-time visibility across all yards',
  },
  {
    icon: 'device_thermostat',
    title: 'Reefer temperature monitoring',
    detail: 'Protect product quality in transit',
  },
  {
    icon: 'sensor_door',
    title: 'Gate check-in & slot assignment',
    detail: 'Faster flow, fewer delays',
  },
  {
    icon: 'warning',
    title: 'Exception playbook for Ops & QA',
    detail: 'Resolve issues with speed and accuracy',
  },
] as const

export function LoginPage() {
  const { login, isAuthenticated, ready } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('alex.rivera@boarshead.com')
  const [password, setPassword] = useState('yard-demo')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (ready && isAuthenticated) {
    return <Navigate to="/" replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const result = await login(email, password)
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="login-page">
      <aside className="login-hero">
        <div className="login-hero-photo" aria-hidden />
        <div className="login-hero-overlay" />
        <div className="login-hero-content">
          <div className="login-wordmark">
            <span className="login-wordmark-mark">
              <BrandLogo className="login-wordmark-logo" size={40} />
            </span>
            <div className="login-wordmark-name">Boar’s Head</div>
          </div>

          <h1>
            Welcome to <span>Smart Yard</span>
          </h1>
          <p className="login-tagline">
            Yard occupancy, reefer temperature, gate check-in, and QA exception
            management — all in one place.
          </p>

          <ul className="login-features">
            {FEATURES.map((item) => (
              <li key={item.title}>
                <div className="login-feature-icon">
                  <MaterialIcon name={item.icon} size={20} />
                </div>
                <div className="login-feature-copy">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="login-secure-banner">
            <MaterialIcon name="verified_user" size={22} filled />
            <div>
              <strong>Secure. Reliable. Always On.</strong>
              <span>Enterprise-grade security for your operations.</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="login-panel">
        <div className="login-card">
          <div className="login-card-mark">
            <BrandLogo size={36} />
          </div>
          <h2>Sign in</h2>
          <p className="login-help">
            Sign in with your work email and password. Platform Admin creates
            accounts and can reset passwords from Users.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            {error ? <div className="form-error">{error}</div> : null}

            <label className="login-field">
              <span>Work email</span>
              <span className="login-input-wrap">
                <MaterialIcon name="person" size={20} />
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@boarshead.com"
                />
              </span>
            </label>

            <label className="login-field">
              <span>Password</span>
              <span className="login-input-wrap">
                <MaterialIcon name="lock" size={20} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  className="login-visibility"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <MaterialIcon
                    name={showPassword ? 'visibility_off' : 'visibility'}
                    size={20}
                  />
                </button>
              </span>
            </label>

            <div className="login-row">
              <label className="login-remember">
                <input type="checkbox" defaultChecked />
                <span>Keep me signed in</span>
              </label>
              <button type="button" className="login-forgot">
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary login-submit"
              disabled={busy || !ready}
            >
              {busy ? 'Signing in…' : 'Sign in to Yard'}
              <MaterialIcon name="arrow_forward" size={20} />
            </button>
          </form>

          <div className="login-card-foot">
            <MaterialIcon name="shield" size={18} filled />
            <p>
              <strong>Your work. Your data. Always protected.</strong>
              We keep your operations secure.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
