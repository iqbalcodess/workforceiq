import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, Search, ShieldCheck } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const titles = {
  '/': ['Overview', 'A real-time view of your workforce'],
  '/employees': ['Employees', 'Manage employee records and profiles'],
  '/departments': ['Departments', 'Organise teams, managers and budgets'],
  '/attendance': ['Attendance', 'Track daily attendance and working hours'],
  '/leaves': ['Leave Management', 'Review and manage employee leave requests'],
  '/analytics': ['Workforce Analytics', 'Explore people metrics from live database records'],
  '/retention': ['Retention Intelligence', 'Understand attrition patterns and model estimates'],
  '/reports': ['Reports', 'Export live HR data for further analysis'],
  '/settings': ['Settings', 'Account security and workspace information'],
}

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [pendingLeaves, setPendingLeaves] = useState(0)
  const dropdownRef = useRef(null)
  const [title, subtitle] = titles[location.pathname] || ['WorkforceIQ', 'Intelligent workforce management']

  useEffect(() => {
    let active = true
    const loadPending = () => {
      api.get('/leaves', { params: { status: 'Pending', page_size: 1 } })
        .then((response) => {
          if (active) setPendingLeaves(response.data.total || 0)
        })
        .catch(() => {
          if (active) setPendingLeaves(0)
        })
    }
    loadPending()
    window.addEventListener('workforceiq:leaves-updated', loadPending)
    return () => {
      active = false
      window.removeEventListener('workforceiq:leaves-updated', loadPending)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onMouseDown = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [menuOpen])

  const submitSearch = (event) => {
    event.preventDefault()
    navigate(search.trim() ? `/employees?search=${encodeURIComponent(search.trim())}` : '/employees')
  }

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button onClick={onMenu} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
          <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <form onSubmit={submitSearch} className="relative hidden md:block">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search employees"
            placeholder="Search employees…"
            className="w-56 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10 lg:w-72"
          />
        </form>
        {pendingLeaves > 0 && (
          <button
            onClick={() => navigate('/leaves?status=Pending')}
            className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:text-brand-600"
            title={`${pendingLeaves} pending leave requests`}
          >
            <ShieldCheck size={18} />
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{pendingLeaves}</span>
          </button>
        )}
        <div className="relative" ref={dropdownRef}>
          <button onClick={() => setMenuOpen((value) => !value)} aria-haspopup="menu" aria-expanded={menuOpen} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2.5 transition hover:border-slate-300">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-xs font-bold text-white">
              {user?.full_name?.split(' ').map((part) => part[0]).slice(0, 2).join('') || 'WI'}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[120px] truncate text-xs font-semibold text-slate-800">{user?.full_name}</span>
              <span className="block text-[10px] capitalize text-slate-500">{user?.role?.replace('_', ' ')}</span>
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 top-12 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-modal">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold text-slate-800">{user?.full_name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <button role="menuitem" onClick={() => { setMenuOpen(false); navigate('/settings') }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50">
                <ShieldCheck size={15} /> Account settings
              </button>
              <button role="menuitem" onClick={logout} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-rose-600 hover:bg-rose-50">
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
