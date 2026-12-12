import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true) // true until we know if someone is logged in

  useEffect(() => {
    let cancelled = false
    api.get('/users/me')
      .then((res) => !cancelled && setUser(res.data.user))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [])

  const register = useCallback(async (input) => {
    const res = await api.post('/auth/register', input)
    setUser(res.data.user)
  }, [])

  const login = useCallback(async (input) => {
    const res = await api.post('/auth/login', input)
    setUser(res.data.user)
  }, [])

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout') } finally { setUser(null) }
  }, [])

  const updateProfile = useCallback(async (input) => {
    const res = await api.patch('/users/me', input)
    setUser(res.data.user)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, register, login, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
