import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('workforceiq_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login') && !error.config?.url?.includes('/auth/logout')) {
      localStorage.removeItem('workforceiq_token')
      localStorage.removeItem('workforceiq_user')
      window.dispatchEvent(new Event('workforceiq:logout'))
    }
    return Promise.reject(error)
  },
)

export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') =>
  error?.response?.data?.detail || error?.response?.data?.errors?.[0]?.message || error?.message || fallback

export const downloadReport = async (reportType, format, params = {}, filename = reportType) => {
  const response = await api.get(`/reports/${reportType}`, { params: { format, ...params }, responseType: 'blob' })
  const url = window.URL.createObjectURL(new Blob([response.data]))
  const link = document.createElement('a')
  link.href = url
  const disposition = response.headers['content-disposition'] || ''
  const suggested = disposition.match(/filename="?([^"]+)"?/)?.[1]
  link.download = suggested || `${filename}.${format === 'csv' ? 'csv' : 'xlsx'}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export default api
