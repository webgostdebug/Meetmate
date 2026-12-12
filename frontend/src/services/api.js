import axios from 'axios'

// One configured API client for the whole app. Components never call axios directly.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true, // send the login cookie
  headers: { 'Content-Type': 'application/json' },
})

/** Turns any API failure into { message, fields } that forms can show. */
export function errorInfo(err) {
  const data = err?.response?.data
  if (data) return { message: data.error || 'Something went wrong.', fields: data.fields || {} }
  return { message: 'Cannot reach the server. Is the backend running?', fields: {} }
}
