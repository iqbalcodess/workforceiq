import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CalendarDays, CircleDollarSign, PieChart as PieIcon, TrendingUp, UserCheck, Users } from 'lucide-react'
import api from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { BarChartView, ChartCard, LineChartView, PieChartView } from '../components/Charts'
import { Badge, Card, CardHeader, EmptyState, FilterSelect, KpiCard, Spinner, currency } from '../components/ui'

export default function Overview() {
  const navigate = useNavigate()
  const [department, setDepartment] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data, loading, error } = useApiData(() => Promise.all([
    api.get('/analytics/overview', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/analytics/departments', { params: { department_id: department || undefined } }),
    api.get('/analytics/hiring-trends', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/analytics/attendance', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/employees', { params: { department_id: department || undefined, sort_by: 'joining_date', sort_dir: 'desc', page_size: 5 } }),
    api.get('/departments'),
  ]).then(([overview, departments, trends, attendance, employees, allDepartments]) => ({
    data: {
      overview: overview.data,
      departments: departments.data,
      departmentOptions: allDepartments.data,
      trends: trends.data,
      attendance: attendance.data,
      employees: employees.data.items,
    },
  })), [department, startDate, endDate])

  const attendancePie = useMemo(() => {
    if (!data?.attendance?.totals) return []
    return Object.entries(data.attendance.totals)
      .filter(([, value]) => value > 0)
      .map(([name, count]) => ({ name, count }))
  }, [data])

  const departmentOptions = (data?.departmentOptions || []).map((item) => ({ value: item.id, label: item.name }))

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Good to see you.</h1>
          <p className="mt-1 text-sm text-slate-500">Here is what is happening across your workforce right now.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={departmentOptions} allLabel="All departments" />
          <label className="block"><span className="label">From</span><input type="date" className="input" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label className="block"><span className="label">To</span><input type="date" className="input" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Loading dashboard…" /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <KpiCard label="Total employees" value={data.overview.total_employees} icon={Users} tone="blue" hint="All records in database" />
            <KpiCard label="Active employees" value={data.overview.active_employees} icon={UserCheck} tone="emerald" hint="Currently active status" />
            <KpiCard label="Departments" value={data.overview.departments} icon={PieIcon} tone="violet" hint="Organisational units" />
            <KpiCard label="Attrition rate" value={`${data.overview.attrition_rate}%`} icon={TrendingUp} tone="rose" hint="Historical labelled records" />
            <KpiCard label="Average salary" value={currency(data.overview.average_salary)} icon={CircleDollarSign} tone="amber" hint="Computed from employee records" />
            <KpiCard label="New hires" value={data.overview.new_hires} icon={CalendarDays} tone="blue" hint={`In selected period (${data.overview.period.start} to ${data.overview.period.end})`} />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ChartCard title="Employee distribution by department" subtitle="Headcount from live employee records" data={data.departments}>
                <BarChartView data={data.departments} xKey="name" series={[{ key: 'employee_count', label: 'Employees', color: '#2f5fe0' }, { key: 'active_count', label: 'Active', color: '#8b5cf6' }]} />
              </ChartCard>
            </div>
            <ChartCard title="Attendance overview" subtitle="Marked attendance records" data={attendancePie}>
              <PieChartView data={attendancePie} />
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <ChartCard title="Monthly hiring trends" subtitle="Joining dates grouped by month" data={data.trends}>
                <LineChartView data={data.trends} xKey="month" series={[{ key: 'hires', label: 'Hires', color: '#2f5fe0' }]} />
              </ChartCard>
            </div>
            <Card>
              <CardHeader title="Recently joined" subtitle="Five latest joining dates" action={<button onClick={() => navigate('/employees')} className="text-xs font-semibold text-brand-600 hover:underline">View all</button>} />
              <div className="divide-y divide-slate-100">
                {data.employees.length ? data.employees.map((employee) => (
                  <div key={employee.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{employee.full_name}</p>
                      <p className="truncate text-xs text-slate-500">{employee.designation}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-slate-600">{employee.joining_date}</p>
                      <Badge tone={employee.employment_status === 'Active' ? 'green' : 'slate'}>{employee.employment_status}</Badge>
                    </div>
                  </div>
                )) : <EmptyState title="No employees found" />}
              </div>
            </Card>
          </div>
          <p className="mt-5 text-xs text-slate-400">{data.overview.data_source} · Metrics recalculate from SQLite on every request.</p>
        </>
      )}
    </div>
  )
}
