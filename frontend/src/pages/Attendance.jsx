import { useEffect, useState } from 'react'
import { CalendarCheck, Download, Plus } from 'lucide-react'
import api, { downloadReport, errorMessage } from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { BarChartView, ChartCard } from '../components/Charts'
import { Badge, Card, CardHeader, EmptyState, FilterSelect, KpiCard, Modal, PageHeader, Spinner } from '../components/ui'

const statusTone = { Present: 'green', Late: 'amber', 'Half Day': 'blue', Absent: 'red' }

export default function Attendance() {
  const { showToast } = useToast()
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ employee_id: '', date: new Date().toISOString().slice(0, 10), status: 'Present', working_hours: 8, note: '' })
  const [employeeQuery, setEmployeeQuery] = useState('')
  const [employeeOptions, setEmployeeOptions] = useState([])

  useEffect(() => setPage(1), [startDate, endDate, department, status])

  const { data, loading, error, refresh } = useApiData(() => Promise.all([
    api.get('/attendance', { params: { start_date: startDate || undefined, end_date: endDate || undefined, department_id: department || undefined, status: status || undefined, page, page_size: 10 } }),
    api.get('/attendance/stats', { params: { start_date: startDate || undefined, end_date: endDate || undefined, department_id: department || undefined, status: status || undefined } }),
    api.get('/departments'),
  ]).then(([records, stats, departments]) => ({ data: { records: records.data, stats: stats.data, departments: departments.data } })),
  [startDate, endDate, department, status, page])

  useEffect(() => {
    const totalPages = data?.records?.total_pages || 1
    if (page > totalPages) setPage(totalPages)
  }, [data?.records?.total_pages, page])

  useEffect(() => {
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
      await api.post('/attendance', { ...form, employee_id: Number(form.employee_id), working_hours: Number(form.working_hours) })
      showToast('Attendance recorded.', 'success')
      setOpen(false)
      setForm({ ...form, employee_id: '', note: '', working_hours: 8 })
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const download = async (format) => {
    try {
      await downloadReport('attendance', format, { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined }, 'attendance_report')
      showToast(`Attendance report downloaded as ${format.toUpperCase()}.`, 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle="Mark daily attendance and review present, late, half-day and absent records."
        actions={
          <>
            <button className="btn-secondary" onClick={() => download('csv')}><Download size={16} /> CSV</button>
            <button className="btn-secondary" onClick={() => download('xlsx')}><Download size={16} /> Excel</button>
            <button className="btn-primary" onClick={() => setOpen(true)}><Plus size={16} /> Mark attendance</button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label><span className="label">From date</span><input type="date" className="input" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label><span className="label">To date</span><input type="date" className="input" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={(data?.departments || []).map((item) => ({ value: item.id, label: item.name }))} allLabel="All departments" />
          <FilterSelect label="Attendance status" value={status} onChange={setStatus} options={['Present', 'Late', 'Half Day', 'Absent'].map((value) => ({ value, label: value }))} allLabel="All statuses" />
        </div>
      </Card>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Loading attendance…" /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Attendance records" value={data.stats.total_records} icon={CalendarCheck} tone="blue" />
            <KpiCard label="Attendance rate" value={`${data.stats.attendance_rate}%`} icon={CalendarCheck} tone="emerald" />
            <KpiCard label="Present days" value={data.stats.totals.Present} icon={CalendarCheck} tone="violet" />
            <KpiCard label="Average hours" value={data.stats.average_hours} icon={CalendarCheck} tone="amber" />
          </div>
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ChartCard title="Department-wise attendance" subtitle="Records and attendance rate by department" data={data.stats.by_department}>
                <BarChartView data={data.stats.by_department} xKey="department" series={[{ key: 'total', label: 'Records', color: '#2f5fe0' }, { key: 'present', label: 'Present', color: '#10b981' }]} />
              </ChartCard>
            </div>
            <Card>
              <CardHeader title="Status breakdown" subtitle="Filtered attendance records" />
              <div className="space-y-3 p-5">
                {Object.entries(data.stats.totals).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between">
                    <Badge tone={statusTone[label] || 'slate'}>{label}</Badge>
                    <span className="text-sm font-bold text-slate-800">{value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="mt-5 overflow-hidden">
            <CardHeader title={`${data.records.total} attendance records`} subtitle={`Page ${data.records.page} of ${Math.max(1, data.records.total_pages || 1)}`} />
            {data.records.items.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead><tr><th className="table-head">Employee</th><th className="table-head">Department</th><th className="table-head">Date</th><th className="table-head">Status</th><th className="table-head">Hours</th><th className="table-head">Note</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.records.items.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/70">
                        <td className="table-cell"><p className="font-semibold text-slate-800">{record.employee_name}</p><p className="text-xs text-slate-400">{record.employee_code}</p></td>
                        <td className="table-cell">{record.department}</td>
                        <td className="table-cell">{record.date}</td>
                        <td className="table-cell"><Badge tone={statusTone[record.status] || 'slate'}>{record.status}</Badge></td>
                        <td className="table-cell">{record.working_hours}h</td>
                        <td className="table-cell text-slate-400">{record.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="p-5"><EmptyState icon={CalendarCheck} title="No attendance records" description="Mark attendance or change the date filters." /></div>}
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
              <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span className="text-xs text-slate-500">Page {page}</span>
              <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page >= Math.max(1, data.records.total_pages || 1)} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          </Card>
        </>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Mark attendance" subtitle="Duplicate records for the same employee and date are rejected by the API." width="max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="label">Employee</span>
            {form.employee_id && <p className="mb-2 text-xs font-medium text-brand-600">{employeeOptions.find((item) => item.id === Number(form.employee_id))?.full_name || `Employee #${form.employee_id}`}</p>}
            <input className="input" placeholder="Search by name or employee ID…" value={employeeQuery} onChange={(event) => setEmployeeQuery(event.target.value)} />
            <select className="input mt-2" required value={form.employee_id} onChange={(event) => setForm({ ...form, employee_id: event.target.value })}>
              <option value="">Select employee</option>
              {employeeOptions.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_id} · {employee.full_name}</option>)}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="label">Date</span><input className="input" type="date" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
            <label><span className="label">Status</span><select className="input" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{['Present', 'Late', 'Half Day', 'Absent'].map((value) => <option key={value}>{value}</option>)}</select></label>
          </div>
          <label className="block"><span className="label">Working hours</span><input className="input" type="number" min="0" max="24" step="0.1" required value={form.working_hours} onChange={(event) => setForm({ ...form, working_hours: event.target.value })} /></label>
          <label className="block"><span className="label">Note (optional)</span><textarea className="input" rows="2" maxLength="255" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save attendance'}</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
