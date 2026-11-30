import { useEffect, useState } from 'react'
import { CheckCircle2, Database, KeyRound, LogOut, Server, ShieldCheck } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Badge, Card, CardHeader, PageHeader } from '../components/ui'

export default function Settings() {
  const { user, logout } = useAuth()
  const { showToast } = useToast()
  const [form, setForm] = useState({ current_password: '', new_password: '' })
  const [saving, setSaving] = useState(false)
  const [health, setHealth] = useState('Checking…')

  useEffect(() => {
    api.get('/health')
      .then((response) => setHealth(response.data.status))
      .catch(() => setHealth('Unavailable'))
  }, [])

  const changePassword = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await api.post('/auth/change-password', form)
      setForm({ current_password: '', new_password: '' })
      showToast('Password changed successfully.', 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title="Settings" subtitle="Account security, session details and workspace information." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Your account" subtitle="Authenticated from the local JWT session" />
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-sm font-bold text-white">
                {user?.full_name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}
              </div>
              <div><p className="font-bold text-slate-900">{user?.full_name}</p><p className="text-sm text-slate-500">{user?.email}</p></div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div><p className="text-xs font-bold uppercase text-slate-400">Role</p><p className="mt-1 text-sm font-semibold capitalize">{user?.role?.replace('_', ' ')}</p></div>
              <Badge tone="blue">Authorised</Badge>
            </div>
            <button onClick={logout} className="btn-secondary w-full text-rose-600"><LogOut size={16} /> Sign out</button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Change password" subtitle="Updates the stored bcrypt hash for your account" />
          <form onSubmit={changePassword} className="space-y-4 p-5">
            <label className="block"><span className="label">Current password</span><input className="input" type="password" required value={form.current_password} onChange={(event) => setForm({ ...form, current_password: event.target.value })} /></label>
            <label className="block"><span className="label">New password (minimum 8 characters)</span><input className="input" type="password" required minLength="8" value={form.new_password} onChange={(event) => setForm({ ...form, new_password: event.target.value })} /></label>
            <button className="btn-primary" disabled={saving}>{saving ? 'Updating…' : <> <KeyRound size={16} /> Update password</>}</button>
          </form>
        </Card>

        <Card>
          <CardHeader title="System status" subtitle="Frontend to backend connection" />
          <div className="space-y-3 p-5">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-3"><Server size={17} className="text-slate-400" /><span className="text-sm font-medium text-slate-700">FastAPI backend</span></div>
              <Badge tone={health === 'healthy' ? 'green' : 'red'}>{health}</Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-3"><Database size={17} className="text-slate-400" /><span className="text-sm font-medium text-slate-700">Database</span></div>
              <Badge tone="blue">SQLite</Badge>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-3"><ShieldCheck size={17} className="text-slate-400" /><span className="text-sm font-medium text-slate-700">Authentication</span></div>
              <Badge tone="green">JWT active</Badge>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Demonstration data" subtitle="Important context for interviews" />
          <div className="p-5">
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-amber-700" />
              <p className="text-sm leading-6 text-amber-900">
                All employee names, contact details and leave reasons are synthetic. This project is a portfolio demonstration and does not contain real employee information.
              </p>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              The seed script writes <code className="rounded bg-slate-100 px-1">data/sample_employees.csv</code> and a local credentials file. Both are gitignored where appropriate.
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
