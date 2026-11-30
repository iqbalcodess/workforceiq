import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart3, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../services/api'

export default function Login() {
  const { login, user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (user) return <Navigate to={location.state?.from || '/'} replace />

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const authenticated = await login(email, password)
      showToast(`Welcome back, ${authenticated.full_name.split(' ')[0]}!`, 'success')
      navigate(location.state?.from || '/', { replace: true })
    } catch (caught) {
      setError(errorMessage(caught, 'Unable to sign in. Check your connection and try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-white">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-900 p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-lg">
            <BarChart3 size={20} />
          </div>
          <div>
            <p className="font-bold tracking-tight">WorkforceIQ</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">HR Intelligence Platform</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-400/10 px-3 py-1 text-xs font-medium text-blue-300">
            <Sparkles size={14} /> People analytics, made practical
          </span>
          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight">
            Understand your workforce.<br />Act with confidence.
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-400">
            A complete HR operations workspace: employee records, attendance, leave, analytics, retention insight and live reporting in one place.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3">
            {[
              ['10 modules', 'Connected workflows'],
              ['Live data', 'SQLite-backed metrics'],
              ['ML demo', 'Ethical risk estimates'],
              ['Exports', 'CSV and Excel reports'],
            ].map(([title, description]) => (
              <div key={title} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-1 text-xs text-slate-500">{description}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-600">Demonstration platform · Synthetic employee records only</p>
      </div>

      <div className="flex w-full items-center justify-center px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600">
              <BarChart3 size={18} className="text-white" />
            </div>
            <p className="font-bold text-slate-900">WorkforceIQ</p>
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">Sign in to your workspace</h2>
          <p className="mt-2 text-sm text-slate-500">Use the local demo credentials generated during setup.</p>

          {error && (
            <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</div>
          )}

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div>
              <label className="label" htmlFor="email">Work email</label>
              <div className="relative">
                <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="email" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="input pl-11" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="input pl-11 pr-11" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-3">
              {loading ? 'Signing in…' : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><ShieldCheck size={16} className="text-brand-600" /> First-time setup</div>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              Run the seed command in the README. It generates demo passwords and stores them locally in <code className="rounded bg-white px-1 py-0.5 text-[11px] text-slate-700">data/demo_credentials.txt</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
