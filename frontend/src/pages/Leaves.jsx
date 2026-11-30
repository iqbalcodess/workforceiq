import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Download, Plane, Plus, XCircle } from 'lucide-react'
import api, { downloadReport, errorMessage } from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { Badge, Card, CardHeader, ConfirmDialog, EmptyState, KpiCard, Modal, PageHeader, Spinner } from '../components/ui'

const statusTone = { Pending: 'amber', Approved: 'green', Rejected: 'red' }
const leaveTypes = ['Casual Leave', 'Sick Leave', 'Earned Leave', 'Unpaid Leave', 'Maternity/Paternity Leave']

export default function Leaves() {
  const { showToast } = useToast()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ employee_id: '', leave_type: 'Casual Leave', start_date: '', end_date: '', reason: '' })
  const [employeeQuery, setEmployeeQuery] = useState('')
  const [employeeOptions, setEmployeeOptions] = useState([])
  const [reviewing, setReviewing] = useState(null)
  const [reviewAction, setReviewAction] = useState('Approved')
  const [reviewNote, setReviewNote] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)

  const statusParam = searchParams.get('status') || ''

  useEffect(() => setStatus(statusParam), [statusParam])
  useEffect(() => setPage(1), [status])

  const { data, loading, error, refresh } = useApiData(() => Promise.all([
    api.get('/leaves', { params: { status: status || undefined, page, page_size: 10 } }),
    api.get('/leaves/stats'),
  ]).then(([leaves, stats]) => ({ data: { leaves: leaves.data, stats: stats.data } })),
  [status, page])

  useEffect(() => {
    const totalPages = data?.leaves?.total_pages || 1
    if (page > totalPages) setPage(totalPages)
  }, [data?.leaves?.total_pages, page])

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => {
      api.get('/employees', { params: { search: employeeQuery, employment_status: 'Active', page_size: 12 } })
        .then((response) => setEmployeeOptions(response.data.items))
        .catch(() => setEmployeeOptions([]))
    }, 200)
    return () => clearTimeout(timer)
  }, [employeeQuery, open])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      await api.post('/leaves', { ...form, employee_id: Number(form.employee_id) })
      showToast('Leave request submitted.', 'success')
      setOpen(false)
      setForm({ employee_id: '', leave_type: 'Casual Leave', start_date: '', end_date: '', reason: '' })
      window.dispatchEvent(new Event('workforceiq:leaves-updated'))
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const confirmReview = async () => {
    setReviewBusy(true)
    try {
      await api.put(`/leaves/${reviewing.id}/status`, { status: reviewAction, reviewer_note: reviewNote || null })
      showToast(`Leave request ${reviewAction.toLowerCase()}.`, 'success')
      setReviewing(null)
      setReviewNote('')
      window.dispatchEvent(new Event('workforceiq:leaves-updated'))
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setReviewBusy(false)
    }
  }

  const download = async (format) => {
    try {
      await downloadReport('leaves', format, { status: status || undefined }, 'leave_report')
      showToast(`Leave report downloaded as ${format.toUpperCase()}.`, 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Leave Management"
        subtitle="Submit leave requests and review pending approvals with an audit trail."
        actions={
          <>
            <button className="btn-secondary" onClick={() => download('csv')}><Download size={16} /> CSV</button>
            <button className="btn-secondary" onClick={() => download('xlsx')}><Download size={16} /> Excel</button>
            <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Apply for leave</button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Approved leaves" value={data?.stats.by_status.Approved || 0} icon={CheckCircle2} tone="green" />
        <KpiCard label="Pending requests" value={data?.stats.by_status.Pending || 0} icon={Plane} tone="amber" />
        <KpiCard label="Rejected requests" value={data?.stats.by_status.Rejected || 0} icon={XCircle} tone="rose" />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {['', 'Pending', 'Approved', 'Rejected'].map((value) => (
          <button key={value || 'all'} onClick={() => setStatus(value)} className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${status === value ? 'bg-brand-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {value || 'All requests'}
          </button>
        ))}
      </div>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Loading leave requests…" /> : (
        <Card className="mt-5 overflow-hidden">
          <CardHeader title={`${data?.leaves.total || 0} leave requests`} subtitle={`Page ${data?.leaves.page || 1} of ${Math.max(1, Math.ceil((data?.leaves.total || 0) / 10))}`} />
          {data?.leaves.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px]">
                <thead><tr><th className="table-head">Employee</th><th className="table-head">Leave type</th><th className="table-head">Duration</th><th className="table-head">Reason</th><th className="table-head">Status</th><th className="table-head text-right">Review</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.leaves.items.map((leave) => (
                    <tr key={leave.id} className="hover:bg-slate-50/70">
                      <td className="table-cell"><p className="font-semibold text-slate-800">{leave.employee_name}</p><p className="text-xs text-slate-400">{leave.department} · {leave.employee_code}</p></td>
                      <td className="table-cell">{leave.leave_type}</td>
                      <td className="table-cell"><p>{leave.start_date} → {leave.end_date}</p><p className="text-xs text-slate-400">{leave.days} day{leave.days === 1 ? '' : 's'}</p></td>
                      <td className="table-cell max-w-[220px] truncate text-slate-500" title={leave.reason}>{leave.reason}</td>
                      <td className="table-cell"><Badge tone={statusTone[leave.status] || 'slate'}>{leave.status}</Badge></td>
                      <td className="table-cell text-right">
                        {leave.status === 'Pending' ? (
                          <div className="flex justify-end gap-2">
                            <button onClick={() => { setReviewing(leave); setReviewAction('Approved') }} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"><CheckCircle2 size={14} className="inline mr-1" />Approve</button>
                            <button onClick={() => { setReviewing(leave); setReviewAction('Rejected') }} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"><XCircle size={14} className="inline mr-1" />Reject</button>
                          </div>
                        ) : <span className="text-xs text-slate-400">{leave.reviewed_at ? new Date(leave.reviewed_at).toLocaleDateString() : 'Reviewed'}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="p-5"><EmptyState icon={Plane} title="No leave requests found" description="Apply for leave or switch status tabs." /></div>}
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <span className="text-xs text-slate-500">Page {page}</span>
            <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page >= Math.max(1, data?.leaves?.total_pages || 1)} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Apply for leave" width="max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="label">Employee</span>
            <input className="input" placeholder="Search active employees…" value={employeeQuery} onChange={(event) => setEmployeeQuery(event.target.value)} />
            <select className="input mt-2" required value={form.employee_id} onChange={(event) => setForm({ ...form, employee_id: event.target.value })}>
              <option value="">Select employee</option>
              {employeeOptions.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_id} · {employee.full_name}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Leave type</span><select className="input" value={form.leave_type} onChange={(event) => setForm({ ...form, leave_type: event.target.value })}>{leaveTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="label">Start date</span><input className="input" type="date" required value={form.start_date} onChange={(event) => setForm({ ...form, start_date: event.target.value })} /></label>
            <label><span className="label">End date</span><input className="input" type="date" required min={form.start_date} value={form.end_date} onChange={(event) => setForm({ ...form, end_date: event.target.value })} /></label>
          </div>
          <label className="block"><span className="label">Reason</span><textarea className="input" rows="3" required minLength="3" value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} /></label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Submitting…' : 'Submit request'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(reviewing)}
        onClose={() => setReviewing(null)}
        onConfirm={confirmReview}
        loading={reviewBusy}
        title={`${reviewAction} leave request?`}
        message={`${reviewing?.employee_name || 'This employee'} requested ${reviewing?.leave_type || 'leave'} from ${reviewing?.start_date || ''} to ${reviewing?.end_date || ''}. Add an optional review note below.`}
        confirmLabel={reviewAction}
      >
        {reviewing && <textarea className="input mt-4" rows="2" placeholder="Optional reviewer note" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />}
      </ConfirmDialog>
    </div>
  )
}
