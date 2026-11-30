import { useState } from 'react'
import { Activity, CircleDollarSign, TrendingUp, UserCheck, Users, VenetianMask } from 'lucide-react'
import api from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { BarChartView, ChartCard, LineChartView, PieChartView } from '../components/Charts'
import { Card, CardHeader, EmptyState, FilterSelect, KpiCard, Spinner, currency } from '../components/ui'

export default function Analytics() {
  const [department, setDepartment] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const { data, loading, error } = useApiData(() => Promise.all([
    api.get('/analytics/overview', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/analytics/departments', { params: { department_id: department || undefined } }),
    api.get('/analytics/hiring-trends', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/analytics/attrition', { params: { department_id: department || undefined } }),
    api.get('/analytics/salary', { params: { department_id: department || undefined } }),
    api.get('/analytics/distributions', { params: { department_id: department || undefined } }),
    api.get('/analytics/attendance', { params: { department_id: department || undefined, start_date: startDate || undefined, end_date: endDate || undefined } }),
    api.get('/departments'),
  ]).then(([overview, departments, trends, attrition, salary, distributions, attendance, allDepartments]) => ({
    data: {
      overview: overview.data, departments: departments.data, departmentOptions: allDepartments.data, trends: trends.data,
      attrition: attrition.data, salary: salary.data, distributions: distributions.data, attendance: attendance.data,
    },
  })), [department, startDate, endDate])

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Workforce Analytics</h1>
          <p className="mt-1 text-sm text-slate-500">Every metric below is computed from live SQLite records—never hardcoded.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={(data?.departmentOptions || []).map((item) => ({ value: item.id, label: item.name }))} allLabel="All departments" />
          <label><span className="label">From</span><input type="date" className="input" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label><span className="label">To</span><input type="date" className="input" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Calculating analytics…" /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <KpiCard label="Total employees" value={data.overview.total_employees} icon={Users} tone="blue" />
            <KpiCard label="Active employees" value={data.overview.active_employees} icon={UserCheck} tone="emerald" />
            <KpiCard label="Attrition rate" value={`${data.overview.attrition_rate}%`} icon={TrendingUp} tone="rose" />
            <KpiCard label="Average salary" value={currency(data.overview.average_salary)} icon={CircleDollarSign} tone="amber" />
            <KpiCard label="Median salary" value={currency(data.salary.summary.median_salary)} icon={CircleDollarSign} tone="violet" />
            <KpiCard label="Attendance rate" value={`${data.attendance.attendance_rate}%`} icon={Activity} tone="blue" />
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <ChartCard title="Employee distribution by department" subtitle="Headcount and active employees" data={data.departments}>
              <BarChartView data={data.departments} xKey="name" series={[{ key: 'employee_count', label: 'Employees', color: '#2f5fe0' }, { key: 'active_count', label: 'Active', color: '#8b5cf6' }]} />
            </ChartCard>
            <ChartCard title="Monthly hiring trends" subtitle="Employee joining dates by month" data={data.trends}>
              <LineChartView data={data.trends} xKey="month" series={[{ key: 'hires', label: 'Hires', color: '#2f5fe0' }]} />
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <ChartCard title="Attrition by tenure" subtitle="Historical labelled records" data={data.attrition.by_tenure_band}>
              <BarChartView data={data.attrition.by_tenure_band} xKey="band" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#f43f5e' }]} />
            </ChartCard>
            <ChartCard title="Salary distribution" subtitle="Employee counts by salary band" data={data.salary.distribution}>
              <BarChartView data={data.salary.distribution} xKey="band" series={[{ key: 'count', label: 'Employees', color: '#8b5cf6' }]} />
            </ChartCard>
            <ChartCard title="Gender distribution" subtitle="Descriptive workforce composition" data={data.distributions.gender}>
              <PieChartView data={data.distributions.gender} />
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <ChartCard title="Employment status" subtitle="Current employee statuses" data={data.distributions.employment_status}>
              <PieChartView data={data.distributions.employment_status} />
            </ChartCard>
            <div className="xl:col-span-2">
              <ChartCard title="Attendance overview" subtitle="Daily marked records (last 30 days)" data={data.attendance.daily_trend}>
                <LineChartView data={data.attendance.daily_trend} xKey="date" series={[{ key: 'count', label: 'Records', color: '#2f5fe0' }, { key: 'present', label: 'Present', color: '#10b981' }]} />
              </ChartCard>
            </div>
          </div>

          <Card className="mt-5">
            <CardHeader title="Department salary analysis" subtitle="Budget utilisation and compensation by team" />
            {data.departments.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead><tr><th className="table-head">Department</th><th className="table-head">Employees</th><th className="table-head">Avg salary</th><th className="table-head">Total payroll</th><th className="table-head">Budget</th><th className="table-head">Utilisation</th><th className="table-head">Attrition</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.departments.map((department) => (
                      <tr key={department.id} className="hover:bg-slate-50/70">
                        <td className="table-cell font-semibold text-slate-800">{department.name}</td>
                        <td className="table-cell">{department.employee_count}</td>
                        <td className="table-cell">{currency(department.average_salary)}</td>
                        <td className="table-cell">{currency(department.total_salary)}</td>
                        <td className="table-cell">{currency(department.budget)}</td>
                        <td className="table-cell">{department.budget_utilization}%</td>
                        <td className="table-cell">{department.attrition_rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="p-5"><EmptyState icon={VenetianMask} title="No department data" /></div>}
          </Card>
          <p className="mt-4 text-xs text-slate-400">Source: {data.overview.data_source}. Filters update every API request.</p>
        </>
      )}
    </div>
  )
}
