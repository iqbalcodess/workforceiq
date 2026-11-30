import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, Download, Eye, Pencil, Plus, Search, Trash2, Users } from 'lucide-react'
import api, { downloadReport, errorMessage } from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { Badge, Card, CardHeader, ConfirmDialog, EmptyState, FilterSelect, Modal, PageHeader, Spinner, currency } from '../components/ui'

const emptyForm = {
  employee_id: '', full_name: '', email: '', phone: '', department_id: '', designation: '',
  joining_date: new Date().toISOString().slice(0, 10), employment_status: 'Active', salary: '',
  gender: 'Prefer not to say', age: '', experience_years: '', education: '', work_location: '',
  job_satisfaction: 3, overtime: false, years_at_company: 0, performance_rating: 3,
}

const statusTone = { Active: 'green', 'On Leave': 'amber', Terminated: 'red' }

export default function Employees() {
  const { showToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [sortBy, setSortBy] = useState('full_name')
  const [sortDir, setSortDir] = useState('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  useEffect(() => {
    setSearch(searchParams.get('search') || '')
  }, [searchParams])

  useEffect(() => {
    setPage(1)
  }, [search, department, status, sortBy, sortDir, pageSize])

  const { data, loading, error, refresh } = useApiData(() => Promise.all([
    api.get('/employees', {
      params: { search, department_id: department || undefined, employment_status: status || undefined, sort_by: sortBy, sort_dir: sortDir, page, page_size: pageSize },
    }),
    api.get('/departments'),
  ]).then(([employees, departments]) => ({ data: { employees: employees.data, departments: departments.data } })),
  [search, department, status, sortBy, sortDir, page, pageSize])

  useEffect(() => {
    const totalPages = data?.employees?.total_pages || 1
    if (page > totalPages) setPage(totalPages)
  }, [data?.employees?.total_pages, page])

  const departmentOptions = (data?.departments || []).map((item) => ({ value: item.id, label: item.name }))

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, department_id: data?.departments?.[0]?.id || '' })
    setFormOpen(true)
  }

  const openEdit = (employee) => {
    setEditing(employee)
    setForm({
      ...emptyForm,
      ...employee,
      department_id: employee.department_id,
      joining_date: employee.joining_date,
    })
    setFormOpen(true)
  }

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  const saveEmployee = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = {
        ...form,
        department_id: Number(form.department_id),
        salary: Number(form.salary),
        age: Number(form.age),
        experience_years: Number(form.experience_years),
        job_satisfaction: Number(form.job_satisfaction),
        years_at_company: Number(form.years_at_company),
        performance_rating: Number(form.performance_rating),
      }
      if (editing) {
        await api.put(`/employees/${editing.id}`, payload)
        showToast('Employee updated successfully.', 'success')
      } else {
        await api.post('/employees', payload)
        showToast('Employee added successfully.', 'success')
      }
      setFormOpen(false)
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    setDeletingBusy(true)
    try {
      await api.delete(`/employees/${deleting.id}`)
      showToast('Employee deleted.', 'success')
      setDeleting(null)
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setDeletingBusy(false)
    }
  }

  const download = async (format) => {
    try {
      await downloadReport('employees', format, { department_id: department || undefined }, 'employee_directory')
      showToast(`Employee directory downloaded as ${format.toUpperCase()}.`, 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    }
  }

  const toggleSort = (column) => {
    if (sortBy === column) setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
    else { setSortBy(column); setSortDir('asc') }
  }

  const headers = useMemo(() => [
    ['employee_id', 'Employee ID'], ['full_name', 'Employee'], ['department', 'Department'],
    ['designation', 'Designation'], ['employment_status', 'Status'], ['salary', 'Salary'],
  ], [])

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Search, filter, add and maintain employee records. All changes persist in SQLite."
        actions={
          <>
            <button className="btn-secondary" onClick={() => download('csv')}><Download size={16} /> CSV</button>
            <button className="btn-secondary" onClick={() => download('xlsx')}><Download size={16} /> Excel</button>
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Add employee</button>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="relative xl:col-span-2">
            <span className="label">Search</span>
            <Search size={16} className="absolute left-3.5 top-[38px] text-slate-400" />
            <input className="input pl-10" value={search} placeholder="Name, employee ID, email or designation" onChange={(event) => { setSearch(event.target.value); if (event.target.value === '') setSearchParams({}) }} />
          </label>
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={departmentOptions} allLabel="All departments" />
          <FilterSelect label="Employment status" value={status} onChange={setStatus} options={['Active', 'On Leave', 'Terminated'].map((value) => ({ value, label: value }))} allLabel="All statuses" />
        </div>
      </Card>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Loading employees…" /> : (
        <Card className="overflow-hidden">
          <CardHeader
            title={`${data?.employees.total || 0} employee records`}
            subtitle={data ? `Showing page ${data.employees.page} of ${data.employees.total_pages}` : ''}
          />
          {data?.employees.items.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse">
                <thead>
                  <tr>
                    {headers.map(([key, label]) => (
                      <th key={key} className="table-head">
                        <button onClick={() => toggleSort(key)} className="inline-flex items-center gap-1 hover:text-slate-800">
                          {label}
                          {sortBy === key && (sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                        </button>
                      </th>
                    ))}
                    <th className="table-head text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.employees.items.map((employee) => (
                    <tr key={employee.id} className="transition hover:bg-slate-50/70">
                      <td className="table-cell font-medium text-slate-800">{employee.employee_id}</td>
                      <td className="table-cell">
                        <p className="font-semibold text-slate-800">{employee.full_name}</p>
                        <p className="text-xs text-slate-400">{employee.email}</p>
                      </td>
                      <td className="table-cell">{employee.department?.name || '—'}</td>
                      <td className="table-cell">{employee.designation}</td>
                      <td className="table-cell"><Badge tone={statusTone[employee.employment_status] || 'slate'}>{employee.employment_status}</Badge></td>
                      <td className="table-cell font-medium">{currency(employee.salary)}</td>
                      <td className="table-cell">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setProfile(employee)} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-brand-600" title="View profile"><Eye size={16} /></button>
                          <button onClick={() => openEdit(employee)} className="rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600" title="Edit employee"><Pencil size={16} /></button>
                          <button onClick={() => setDeleting(employee)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete employee"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="p-5"><EmptyState icon={Users} title="No employees match your filters" description="Try changing filters or add a new employee record." /></div>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              Rows per page
              <select className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                {[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span className="text-xs font-medium text-slate-600">Page {page} / {data?.employees.total_pages || 1}</span>
              <button className="btn-secondary px-3 py-1.5 text-xs" disabled={page >= (data?.employees.total_pages || 1)} onClick={() => setPage((current) => current + 1)}>Next</button>
            </div>
          </div>
        </Card>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit employee' : 'Add employee'} subtitle="Fields marked in the API schema are validated before saving." width="max-w-4xl">
        <form onSubmit={saveEmployee} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['employee_id', 'Employee ID', 'text'], ['full_name', 'Full name', 'text'], ['email', 'Email', 'email'],
            ['phone', 'Phone', 'text'], ['designation', 'Designation', 'text'], ['joining_date', 'Joining date', 'date'],
            ['salary', 'Salary (USD)', 'number'], ['age', 'Age', 'number'], ['experience_years', 'Experience (years)', 'number'],
            ['education', 'Education', 'text'], ['work_location', 'Work location', 'text'], ['years_at_company', 'Years at company', 'number'],
          ].map(([field, label, type]) => (
            <label key={field}>
              <span className="label">{label}</span>
              <input className="input" type={type} required step={type === 'number' ? 'any' : undefined} value={form[field] ?? ''} onChange={(event) => updateField(field, event.target.value)} />
            </label>
          ))}
          <label><span className="label">Department</span><select className="input" required value={form.department_id} onChange={(event) => updateField('department_id', event.target.value)}><option value="">Select department</option>{departmentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label><span className="label">Employment status</span><select className="input" value={form.employment_status} onChange={(event) => updateField('employment_status', event.target.value)}>{['Active', 'On Leave', 'Terminated'].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label><span className="label">Gender</span><select className="input" value={form.gender} onChange={(event) => updateField('gender', event.target.value)}>{['Female', 'Male', 'Non-binary', 'Prefer not to say'].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label><span className="label">Job satisfaction (1-4)</span><input className="input" type="number" min="1" max="4" required value={form.job_satisfaction} onChange={(event) => updateField('job_satisfaction', event.target.value)} /></label>
          <label><span className="label">Performance rating (1-5)</span><input className="input" type="number" min="1" max="5" step="0.1" required value={form.performance_rating} onChange={(event) => updateField('performance_rating', event.target.value)} /></label>
          <label className="flex items-end gap-3 pb-2.5"><input type="checkbox" checked={form.overtime} onChange={(event) => updateField('overtime', event.target.checked)} className="h-4 w-4 accent-brand-600" /><span className="text-sm font-medium text-slate-700">Regular overtime</span></label>
          <div className="flex items-end justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add employee'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(profile)} onClose={() => setProfile(null)} title={profile?.full_name || 'Employee profile'} subtitle={profile ? `${profile.employee_id} · ${profile.designation}` : ''} width="max-w-3xl">
        {profile && (
          <div>
            <div className="mb-5 flex flex-wrap gap-2">
              <Badge tone={statusTone[profile.employment_status] || 'slate'}>{profile.employment_status}</Badge>
              <Badge tone={profile.department ? 'blue' : 'slate'}>{profile.department?.name || 'No department'}</Badge>
              {profile.attrition && <Badge tone="red">Historical attrition label</Badge>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['Email', profile.email], ['Phone', profile.phone], ['Department', profile.department?.name],
                ['Joining date', profile.joining_date], ['Salary', currency(profile.salary)], ['Gender', profile.gender],
                ['Age', profile.age], ['Experience', `${profile.experience_years} years`], ['Education', profile.education],
                ['Work location', profile.work_location], ['Job satisfaction', `${profile.job_satisfaction} / 4`], ['Overtime', profile.overtime ? 'Yes' : 'No'],
                ['Years at company', profile.years_at_company], ['Performance rating', `${profile.performance_rating} / 5`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-800">{value ?? '—'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deletingBusy}
        title="Delete employee?"
        message={`This will permanently remove ${deleting?.full_name || 'this employee'} and their related attendance and leave records from the local database.`}
        confirmLabel="Delete employee"
      />
    </div>
  )
}
