const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

export async function login(data) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  })

  return response.json()
}

export async function register(data) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  })

  return response.json()
}

export function getSession() {
  if (typeof window === 'undefined') {
    return {
      token: null,
      user: null,
      companyId: null
    }
  }

  const token = localStorage.getItem('maestro_token')
  const rawUser = localStorage.getItem('maestro_user')
  const user = rawUser ? JSON.parse(rawUser) : null

  return {
    token,
    user,
    companyId: user && user.companyId ? Number(user.companyId) : null
  }
}

export function authHeaders() {
  const session = getSession()

  return {
    'Content-Type': 'application/json',
    ...(session.token
      ? {
          Authorization: `Bearer ${session.token}`
        }
      : {}),
    ...(session.companyId
      ? {
          'x-company-id': String(session.companyId)
        }
      : {})
  }
}
