'use client'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

const TOKEN_KEY =
  'maestroAuthToken'

const USER_KEY =
  'maestroAuthUser'

export function getApiUrl() {
  return API
}

export function getAuthToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  return localStorage.getItem(TOKEN_KEY) || ''
}

export function getAuthUser() {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return JSON.parse(
      localStorage.getItem(USER_KEY) || 'null'
    )
  } catch {
    return null
  }
}

export function setAuthSession(data) {
  if (typeof window === 'undefined') {
    return
  }

  if (data?.token) {
    localStorage.setItem(TOKEN_KEY, data.token)
  }

  if (data?.user) {
    localStorage.setItem(
      USER_KEY,
      JSON.stringify(data.user)
    )
  }
}

export function clearAuthSession() {
  if (typeof window === 'undefined') {
    return
  }

  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function authHeaders(extra = {}) {
  const token =
    getAuthToken()

  return {
    ...extra,
    ...(token
      ? {
          Authorization:
            `Bearer ${token}`
        }
      : {})
  }
}

export async function apiFetch(path, options = {}) {
  const headers =
    authHeaders(options.headers || {})

  const response =
    await fetch(`${API}${path}`, {
      ...options,
      headers
    })

  const text =
    await response.text()

  let data =
    {}

  if (text) {
    try {
      data =
        JSON.parse(text)
    } catch {
      data = {
        error: text
      }
    }
  }

  if (!response.ok) {
    const message =
      data?.error ||
      data?.message ||
      'Erro na API'

    throw new Error(message)
  }

  return data
}

export async function login(email, password) {
  const data =
    await apiFetch('/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        password
      })
    })

  setAuthSession(data)

  return data
}

export async function registerCompany(payload) {
  const data =
    await apiFetch('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

  setAuthSession(data)

  return data
}

