import { useState } from 'react'
import { BarChart3, CalendarCheck, Download, FileSpreadsheet, FileText, Plane, TrendingDown, Users, Building2 } from 'lucide-react'
import api from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { downloadReport, errorMessage } from '../services/api'
import { Card, CardHeader, EmptyState, FilterSelect, Spinner } from '../components/ui'

const reports = [
  { type: 'employees', title: 'Employee directory', description: 'Full employee records including department, salary and status.', icon: Users },
  { type: 'departments', title: 'Department summary', description: 'Headcount, payroll, budget and attrition by department.', icon: Building2 },
  { type: 'attendance', title: 'Attendance report', description: 'Daily attendance records with status and working hours.', icon: CalendarCheck },
  { type: 'leaves', title: 'Leave report', description: 'Leave requests with duration, reason and review status.', icon: Plane },
  { type: 'salary', title: 'Salary analysis', description: 'Compensation by employee, department and experience.', icon: BarChart3 },
  { type: 'attrition', title: 'Attrition analysis', description: 'Labelled records and factors used in retention analysis.', icon: TrendingDown },
]

export default function Reports() {
  const { showToast } = useToast()
  const [format, setFormat] = useState('csv')
  const [department, setDepartment] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [downloading, setDownloading] = useState('')

  const { data, loading } = useApiData(() => api.get('/departments'))

  const download = async (report) => {
    setDownloading(report.type)
    try {
      await downloadReport(report.type, format, {
        department_id: department || undefined,
        start_date: ['attendance', 'leaves'].includes(report.type) ? startDate || undefined : undefined,
        end_date: ['attendance', 'leaves'].includes(report.type) ? endDate || undefined : undefined,
      }, report.title)
      showToast(`${report.title} downloaded as ${format.toUpperCase()}.`, 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setDownloading('')
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports & Exports</h1>
          <p className="mt-1 text-sm text-slate-500">Download analysis-ready files generated directly from database records.</p>
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {['csv', 'xlsx'].map((value) => (
            <button key={value} onClick={() => setFormat(value)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${format === value ? 'bg-brand-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
              {value === 'csv' ? 'CSV' : 'Excel'}
            </button>
          ))}
        </div>
      </div>

      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={(data || []).map((item) => ({ value: item.id, label: item.name }))} allLabel="All departments" />
          <label><span className="label">From date (attendance & leave)</span><input type="date" className="input" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label><span className="label">To date (attendance & leave)</span><input type="date" className="input" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
        </div>
      </Card>

      {loading ? <Spinner label="Preparing report options…" /> : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((report) => {
            const Icon = report.icon
            return (
              <Card key={report.type} className="flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start justify-between">
                  <div className="rounded-xl bg-gradient-to-br from-blue-50 to-violet-50 p-3 text-brand-600"><Icon size={20} /></div>
                  {format === 'csv' ? <FileText size={18} className="text-slate-300" /> : <FileSpreadsheet size={18} className="text-slate-300" />}
                </div>
                <h3 className="mt-4 font-bold text-slate-900">{report.title}</h3>
                <p className="mt-1 flex-1 text-sm leading-6 text-slate-500">{report.description}</p>
                <button className="btn-primary mt-5 w-full" disabled={downloading === report.type} onClick={() => download(report)}>
                  <Download size={16} /> {downloading === report.type ? 'Preparing…' : `Download ${format === 'csv' ? 'CSV' : 'Excel'}`}
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <div className="mt-5">
        <Card>
          <CardHeader title="Report integrity" subtitle="How exports are generated" />
          <div className="p-5">
            <EmptyState
              title="No placeholder files"
              description="Each export is built on the backend with Pandas from the current SQLite tables. Filters and department selection are applied before the file is written."
            />
          </div>
        </Card>
      </div>
    </div>
  )
}
