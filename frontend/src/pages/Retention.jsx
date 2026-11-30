import { useState } from 'react'
import { AlertTriangle, BrainCircuit, CheckCircle2, Info, Play } from 'lucide-react'
import api, { errorMessage } from '../services/api'
import { useApiData } from '../hooks/useApiData'
import { useToast } from '../context/ToastContext'
import { BarChartView, ChartCard, PieChartView } from '../components/Charts'
import { Badge, Card, CardHeader, EmptyState, FilterSelect, Spinner } from '../components/ui'

const emptyPrediction = {
  department: 'Engineering', designation: 'Software Engineer', work_location: 'Remote',
  salary: 85000, experience_years: 5, job_satisfaction: 3, overtime: false,
  years_at_company: 3, performance_rating: 3.5,
}

const riskTone = { Low: 'green', Moderate: 'amber', High: 'red' }

export default function Retention() {
  const { showToast } = useToast()
  const [department, setDepartment] = useState('')
  const [form, setForm] = useState(emptyPrediction)
  const [prediction, setPrediction] = useState(null)
  const [predicting, setPredicting] = useState(false)

  const { data, loading, error } = useApiData(() => Promise.all([
    api.get('/analytics/attrition', { params: { department_id: department || undefined } }),
    api.get('/analytics/departments', { params: { department_id: department || undefined } }),
    api.get('/ml/model-metrics'),
    api.get('/departments'),
  ]).then(([attrition, departments, metrics, allDepartments]) => ({
    data: { attrition: attrition.data, departments: departments.data, departmentOptions: allDepartments.data, metrics: metrics.data },
  })), [department])

  const submitPrediction = async (event) => {
    event.preventDefault()
    setPredicting(true)
    try {
      const response = await api.post('/ml/predict-attrition', {
        ...form,
        salary: Number(form.salary),
        experience_years: Number(form.experience_years),
        job_satisfaction: Number(form.job_satisfaction),
        years_at_company: Number(form.years_at_company),
        performance_rating: Number(form.performance_rating),
      })
      setPrediction(response.data)
    } catch (caught) {
      showToast(errorMessage(caught), 'error')
    } finally {
      setPredicting(false)
    }
  }

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Retention Intelligence</h1>
          <p className="mt-1 text-sm text-slate-500">Explore attrition patterns and review an ethical machine learning demonstration.</p>
        </div>
        <div className="max-w-xs">
          <FilterSelect label="Department" value={department} onChange={setDepartment} options={(data?.departmentOptions || []).map((item) => ({ value: item.id, label: item.name }))} allLabel="All departments" />
        </div>
      </div>

      <div className="mb-5 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <p><strong>Analytical demonstration only.</strong> Risk scores are statistical estimates, not facts. Gender and age are excluded from the model. Predictions must never be used to fire, reject or penalise employees.</p>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {loading && !data ? <Spinner label="Analysing retention data…" /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5"><p className="text-xs font-semibold uppercase text-slate-500">Labelled records</p><p className="mt-2 text-2xl font-bold">{data.attrition.summary.total_records}</p></Card>
            <Card className="p-5"><p className="text-xs font-semibold uppercase text-slate-500">Attrition cases</p><p className="mt-2 text-2xl font-bold text-rose-600">{data.attrition.summary.attrition_count}</p></Card>
            <Card className="p-5"><p className="text-xs font-semibold uppercase text-slate-500">Overall attrition rate</p><p className="mt-2 text-2xl font-bold">{data.attrition.summary.attrition_rate}%</p></Card>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <ChartCard title="Department vs attrition" subtitle="Attrition rate by department" data={data.attrition.by_department}>
              <BarChartView data={data.attrition.by_department} xKey="name" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#2f5fe0' }]} />
            </ChartCard>
            <ChartCard title="Salary vs attrition" subtitle="Attrition rate by salary band" data={data.attrition.by_salary_band}>
              <BarChartView data={data.attrition.by_salary_band} xKey="band" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#8b5cf6' }]} />
            </ChartCard>
            <ChartCard title="Overtime vs attrition" subtitle="Grouped by overtime flag" data={data.attrition.by_overtime}>
              <PieChartView data={data.attrition.by_overtime.map((item) => ({ name: item.group ? 'Overtime' : 'No overtime', count: item.attrition_count }))} />
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <ChartCard title="Experience vs attrition" data={data.attrition.by_experience_band}>
              <BarChartView data={data.attrition.by_experience_band} xKey="band" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#0ea5e9' }]} />
            </ChartCard>
            <ChartCard title="Job satisfaction vs attrition" data={data.attrition.by_job_satisfaction}>
              <BarChartView data={data.attrition.by_job_satisfaction.map((item) => ({ ...item, score: `Score ${item.score}` }))} xKey="score" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#f59e0b' }]} />
            </ChartCard>
            <ChartCard title="Years at company vs attrition" data={data.attrition.by_tenure_band}>
              <BarChartView data={data.attrition.by_tenure_band} xKey="band" series={[{ key: 'attrition_rate', label: 'Attrition rate %', color: '#f43f5e' }]} />
            </ChartCard>
          </div>

          <Card className="mt-5">
            <CardHeader title="What the data suggests" subtitle="Descriptive associations calculated from labelled records" />
            <div className="grid gap-3 p-5 md:grid-cols-2">
              {data.attrition.insights.map((insight, index) => (
                <div key={index} className="flex gap-3 rounded-xl bg-slate-50 p-4">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-brand-600" />
                  <p className="text-sm leading-6 text-slate-700">{insight}</p>
                </div>
              ))}
            </div>
            <p className="border-t border-slate-100 px-5 py-4 text-xs leading-5 text-slate-500">{data.attrition.ethics_note}</p>
          </Card>

          <div className="mt-5 grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Model evaluation" subtitle={`${data.metrics.model_type} · trained on ${data.metrics.total_labelled_rows} labelled rows`} />
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['Accuracy', data.metrics.accuracy], ['Precision', data.metrics.precision],
                    ['Recall', data.metrics.recall], ['F1 score', data.metrics.f1_score],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3 text-center">
                      <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">{(value * 100).toFixed(1)}%</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5">
                  <p className="mb-2 text-xs font-bold uppercase text-slate-500">Confusion matrix</p>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                    <div />
                    <div className="rounded-lg bg-slate-100 py-2 font-semibold text-slate-600">Predicted stay</div>
                    <div className="rounded-lg bg-slate-100 py-2 font-semibold text-slate-600">Predicted leave</div>
                    <div className="rounded-lg bg-slate-100 py-2 font-semibold text-slate-600">Actual stay</div>
                    <div className="rounded-lg bg-emerald-50 py-3 text-lg font-bold text-emerald-700">{data.metrics.confusion_matrix[0]?.[0]}</div>
                    <div className="rounded-lg bg-rose-50 py-3 text-lg font-bold text-rose-700">{data.metrics.confusion_matrix[0]?.[1]}</div>
                    <div className="rounded-lg bg-slate-100 py-2 font-semibold text-slate-600">Actual leave</div>
                    <div className="rounded-lg bg-rose-50 py-3 text-lg font-bold text-rose-700">{data.metrics.confusion_matrix[1]?.[0]}</div>
                    <div className="rounded-lg bg-emerald-50 py-3 text-lg font-bold text-emerald-700">{data.metrics.confusion_matrix[1]?.[1]}</div>
                  </div>
                </div>
                <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                  <div className="flex items-center gap-2 font-semibold"><Info size={14} /> Methodology</div>
                  Trained on {data.metrics.training_rows} rows and tested on {data.metrics.testing_rows} unseen rows. Source: {data.metrics.data_source}. Features: {data.metrics.features.join(', ')}. Excluded: {data.metrics.protected_attributes_excluded.join(', ')}.
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Estimate attrition risk" subtitle="Enter non-protected employee information for a demonstration estimate" icon={BrainCircuit} />
              <div className="p-5">
                <form onSubmit={submitPrediction} className="grid gap-3 sm:grid-cols-2">
                  <label className="sm:col-span-2"><span className="label">Department</span><select className="input" value={form.department} onChange={(event) => updateField('department', event.target.value)}>{(data.departments.length ? data.departments.map((item) => item.name) : [form.department]).map((name) => <option key={name}>{name}</option>)}</select></label>
                  <label className="sm:col-span-2"><span className="label">Designation</span><input className="input" required value={form.designation} onChange={(event) => updateField('designation', event.target.value)} /></label>
                  <label className="sm:col-span-2"><span className="label">Work location</span><input className="input" required value={form.work_location} onChange={(event) => updateField('work_location', event.target.value)} /></label>
                  {[
                    ['salary', 'Salary (USD)', 'number'], ['experience_years', 'Experience (years)', 'number'],
                    ['years_at_company', 'Years at company', 'number'], ['performance_rating', 'Performance (1-5)', 'number'],
                  ].map(([field, label, type]) => (
                    <label key={field}><span className="label">{label}</span><input className="input" type={type} step="any" required value={form[field]} onChange={(event) => updateField(field, event.target.value)} /></label>
                  ))}
                  <label><span className="label">Job satisfaction (1-4)</span><input className="input" type="number" min="1" max="4" required value={form.job_satisfaction} onChange={(event) => updateField('job_satisfaction', event.target.value)} /></label>
                  <label className="flex items-end gap-2 pb-2.5"><input type="checkbox" className="h-4 w-4 accent-brand-600" checked={form.overtime} onChange={(event) => updateField('overtime', event.target.checked)} /><span className="text-sm font-medium text-slate-700">Regular overtime</span></label>
                  <div className="sm:col-span-2"><button className="btn-primary w-full" disabled={predicting}><Play size={16} /> {predicting ? 'Estimating…' : 'Estimate risk'}</button></div>
                </form>
                {prediction && (
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <div><p className="text-xs font-bold uppercase text-slate-500">Estimated attrition risk</p><p className="mt-1 text-3xl font-bold text-slate-900">{(prediction.attrition_risk * 100).toFixed(1)}%</p></div>
                      <Badge tone={riskTone[prediction.risk_level] || 'slate'}>{prediction.risk_level} risk</Badge>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-brand-600" style={{ width: `${prediction.attrition_risk * 100}%` }} /></div>
                    <p className="mt-3 text-xs leading-5 text-slate-500">{prediction.disclaimer}</p>
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
