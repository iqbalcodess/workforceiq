import { NavLink } from 'react-router-dom'
import { BarChart3, Building2, CalendarCheck, ChartNoAxesCombined, ClipboardList, FileBarChart2, LayoutDashboard, Plane, Settings, Users, X } from 'lucide-react'

const navigation = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'Employees', to: '/employees', icon: Users },
  { label: 'Departments', to: '/departments', icon: Building2 },
  { label: 'Attendance', to: '/attendance', icon: CalendarCheck },
  { label: 'Leave Management', to: '/leaves', icon: Plane },
  { label: 'Workforce Analytics', to: '/analytics', icon: ChartNoAxesCombined },
  { label: 'Retention Intelligence', to: '/retention', icon: BarChart3 },
  { label: 'Reports', to: '/reports', icon: FileBarChart2 },
  { label: 'Settings', to: '/settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <button aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col bg-navy-900 text-slate-300 transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-lg shadow-blue-900/30">
              <ClipboardList size={18} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">WorkforceIQ</p>
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">HR Intelligence</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden" aria-label="Close sidebar">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">Workspace</p>
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                  isActive
                    ? 'bg-blue-500/15 text-white shadow-[inset_0_0_0_1px_rgba(96,165,250,.18)]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={17} className={isActive ? 'text-blue-400' : 'text-slate-500 group-hover:text-slate-300'} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <p className="text-xs font-semibold text-slate-200">Demo environment</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-500">All employee records are synthetic demo data for portfolio and interview use.</p>
        </div>
      </aside>
    </>
  )
}
