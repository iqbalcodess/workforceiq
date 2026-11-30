import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('workforceiq_token')
    if (!token) {
      setLoading(false)
      return
    }
    api.get('/auth/me')
      .then((response) => setUser(response.data))
      .catch(() => {
        localStorage.removeItem('workforceiq_token')
        localStorage.removeItem('workforceiq_user')
      })
      .finally(() => setLoading(false))
  }, [])

  const logout = useCallback(() => {
    if (localStorage.getItem('workforceiq_token')) {
      api.post('/auth/logout').catch(() => {})
    }
    localStorage.removeItem('workforceiq_token')
    localStorage.removeItem('workforceiq_user')
    setUser(null)
  }, [])

  useEffect(() => {
    window.addEventListener('workforceiq:logout', logout)
    return () => window.removeEventListener('workforceiq:logout', logout)
  }, [logout])

  const login = useCallback(async (email, password) => {
    const response = await api.post('/auth/login', { email, password })
    const { access_token, user: authenticatedUser } = response.data
    localStorage.setItem('workforceiq_token', access_token)
    localStorage.setItem('workforceiq_user', JSON.stringify(authenticatedUser))
    setUser(authenticatedUser)
    return authenticatedUser
  }, [])

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
