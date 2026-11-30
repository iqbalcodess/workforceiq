import { useState } from 'react'
import { Building2, Download, Pencil, Plus, Trash2, Users } from 'lucide-react'
import api, { downloadReport, errorMessage } from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { BarChartView, ChartCard } from '../components/Charts'
import { Card, CardHeader, ConfirmDialog, EmptyState, Modal, PageHeader, Spinner, currency } from '../components/ui'

const emptyForm = { name: '', manager: '', budget: '' }

export default function Departments() {
  const { showToast } = useToast()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [deletingBusy, setDeletingBusy] = useState(false)
  const [selected, setSelected] = useState(null)
  const [detailEmployees, setDetailEmployees] = useState([])

  const { data, loading, error, refresh } = useApiData(() => api.get('/departments'))

  const openCreate = () => { setEditing(null); setForm(emptyForm); setFormOpen(true) }
  const openEdit = (department) => { setEditing(department); setForm({ name: department.name, manager: department.manager, budget: department.budget }); setFormOpen(true) }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const payload = { name: form.name, manager: form.manager, budget: Number(form.budget) }
      if (editing) await api.put(`/departments/${editing.id}`, payload)
      else await api.post('/departments', payload)
      showToast(editing ? 'Department updated.' : 'Department created.', 'success')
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
      await api.delete(`/departments/${deleting.id}`)
      showToast('Department deleted.', 'success')
      setDeleting(null)
      await refresh()
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setDeletingBusy(false)
    }
  }

  const openDetails = async (department) => {
    setSelected(department)
    setDetailEmployees([])
    try {
      const response = await api.get('/employees', { params: { department_id: department.id, page_size: 100 } })
      setDetailEmployees(response.data.items)
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    }
  }

  const download = async (format) => {
    try {
      await downloadReport('departments', format, {}, 'department_summary')
      showToast(`Department summary downloaded as ${format.toUpperCase()}.`, 'success')
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    }
  }

  return (
    <div>
      <PageHeader
        title="Departments"
        subtitle="Manage teams, managers, budgets and department-level compensation."
        actions={
          <>
            <button className="btn-secondary" onClick={() => download('csv')}><Download size={16} /> CSV</button>
            <button className="btn-secondary" onClick={() => download('xlsx')}><Download size={16} /> Excel</button>
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Add department</button>
          </>
        }
      />

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading ? <Spinner label="Loading departments…" /> : data?.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((department) => (
            <Card key={department.id} className="p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-gradient-to-br from-blue-50 to-violet-50 p-2.5 text-brand-600"><Building2 size={19} /></div>
                  <div><h3 className="font-bold text-slate-900">{department.name}</h3><p className="text-xs text-slate-500">{department.manager}</p></div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(department)} className="rounded-lg p-2 text-slate-400 hover:bg-violet-50 hover:text-violet-600" title="Edit"><Pencil size={15} /></button>
                  <button onClick={() => setDeleting(department)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Employees</p><p className="mt-1 text-lg font-bold text-slate-900">{department.employee_count}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">Avg. salary</p><p className="mt-1 text-lg font-bold text-slate-900">{currency(department.average_salary)}</p></div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500"><span>Budget</span><span>{currency(department.budget)}</span></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, department.budget_utilization)}%` }} />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">{department.budget_utilization}% of budget used by payroll</p>
              </div>
              <button onClick={() => openDetails(department)} className="btn-secondary mt-5 w-full py-2 text-xs"><Users size={15} /> View department details</button>
            </Card>
          ))}
        </div>
      ) : <EmptyState icon={Building2} title="No departments yet" description="Create your first department to organise employees." />}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit department' : 'Add department'} width="max-w-lg">
        <form onSubmit={save} className="space-y-4">
          <label className="block"><span className="label">Department name</span><input className="input" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="block"><span className="label">Department manager</span><input className="input" required value={form.manager} onChange={(event) => setForm({ ...form, manager: event.target.value })} /></label>
          <label className="block"><span className="label">Annual budget (USD)</span><input className="input" type="number" min="0" step="any" required value={form.budget} onChange={(event) => setForm({ ...form, budget: event.target.value })} /></label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save department'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name || 'Department details'} subtitle={selected ? `Managed by ${selected.manager}` : ''} width="max-w-4xl">
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[['Employees', selected.employee_count], ['Active', selected.active_count], ['Total salary', currency(selected.total_salary)], ['Attrition', `${selected.attrition_rate}%`]].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-800">{value}</p></div>
              ))}
            </div>
            <ChartCard title="Employee distribution" subtitle={`Designations in ${selected.name}`} data={detailEmployees}>
              <BarChartView
                data={Object.entries(detailEmployees.reduce((acc, employee) => ({ ...acc, [employee.designation]: (acc[employee.designation] || 0) + 1 }), {})).map(([name, count]) => ({ name, count }))}
                xKey="name"
              />
            </ChartCard>
            <Card>
              <CardHeader title="Employees in this department" subtitle={`${detailEmployees.length} records shown`} />
              <div className="max-h-64 overflow-y-auto">
                {detailEmployees.length ? detailEmployees.map((employee) => (
                  <div key={employee.id} className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5 text-sm last:border-0">
                    <div><p className="font-semibold text-slate-800">{employee.full_name}</p><p className="text-xs text-slate-500">{employee.designation}</p></div>
                    <p className="font-medium text-slate-700">{currency(employee.salary)}</p>
                  </div>
                )) : <EmptyState title="No employees in this department" />}
              </div>
            </Card>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deletingBusy}
        title="Delete department?"
        message={`Delete ${deleting?.name || 'this department'}? This is only allowed when no employees are assigned to it.`}
        confirmLabel="Delete department"
      />
    </div>
  )
}
