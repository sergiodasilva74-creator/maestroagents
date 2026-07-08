'use client'

import {
  useEffect,
  useMemo,
  useState
} from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

const TOKEN_KEYS = [
  'maestro_token',
  'maestroToken',
  'token',
  'authToken',
  'accessToken',
  'jwt',
  'maestro.auth.token'
]

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function getToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  for (const key of TOKEN_KEYS) {
    const raw =
      window.localStorage.getItem(key) ||
      window.sessionStorage.getItem(key)

    if (!raw) {
      continue
    }

    try {
      const parsed =
        JSON.parse(raw)

      if (typeof parsed === 'string') {
        return parsed
      }

      if (parsed?.token) {
        return parsed.token
      }

      if (parsed?.accessToken) {
        return parsed.accessToken
      }
    } catch {
      return raw
    }
  }

  return ''
}

function clearTokens() {
  if (typeof window === 'undefined') {
    return
  }

  TOKEN_KEYS.forEach(key => {
    window.localStorage.removeItem(key)
    window.sessionStorage.removeItem(key)
  })
}

async function readJsonSafe(response) {
  const text =
    await response.text()

  if (!text) {
    return {}
  }

  try {
    return JSON.parse(text)
  } catch {
    return {
      success:
        false,
      error:
        text.slice(0, 300)
    }
  }
}

async function fetchCrmLeads(token) {
  const paths =
    [
      '/crm/leads',
      '/crm'
    ]

  let lastError =
    ''

  for (const path of paths) {
    const response =
      await fetch(
        `${API}${path}`,
        {
          cache:
            'no-store',
          headers:
            {
              Authorization:
                `Bearer ${token}`
            }
        }
      )

    const json =
      await readJsonSafe(response)

    if (response.status === 401 || response.status === 403) {
      clearTokens()
      window.location.href =
        `/login?next=${encodeURIComponent('/crm/leads')}`
      return null
    }

    if (response.ok) {
      return json
    }

    lastError =
      json?.error ||
      json?.message ||
      response.statusText
  }

  throw new Error(lastError || 'Nao foi possivel carregar o CRM.')
}

function extractPhone(value) {
  const match =
    String(value || '').match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/)

  return match
    ? match[0].replace(/\D/g, '')
    : ''
}

function extractEmail(value) {
  const match =
    String(value || '').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)

  return match
    ? match[0]
    : ''
}

function invalidName(value) {
  const n =
    normalize(value)

  return (
    !n ||
    n.length < 3 ||
    /^\d+$/.test(n) ||
    /^(oi|ola|boa noite|boa tarde|bom dia|sim|ok|obrigado|obrigada|eu ja enviei|ja enviei|dia|telefone|whatsapp)$/.test(n) ||
    /(qual|quais|preco|valor|horario|sabado|domingo|segunda|terca|quarta|quinta|sexta|agendar|marcar|servico|produto)/.test(n)
  )
}

function cleanName(value) {
  const text =
    String(value || '')
      .replace(/[0-9()+\-\s]{8,}/g, ' ')
      .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/ig, ' ')
      .replace(/[^\p{L}\s.'-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()

  if (invalidName(text)) {
    return ''
  }

  const words =
    text.split(' ').slice(0, 4)

  if (words.length < 2) {
    return ''
  }

  return words
    .map(word =>
      word.charAt(0).toUpperCase() +
      word.slice(1).toLowerCase()
    )
    .join(' ')
}

function parseLeadPayload(raw) {
  if (!raw) {
    return {}
  }

  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return {
        lastUserMessage:
          raw
      }
    }
  }

  return raw
}

function normalizeInterests(value) {
  const list =
    Array.isArray(value)
      ? value
      : String(value || '')
          .split(/,|;/)

  return Array.from(
    new Set(
      list
        .map(item => {
          if (typeof item === 'string') {
            return item.trim()
          }

          return String(item?.label || item?.name || item?.title || '').trim()
        })
        .filter(Boolean)
        .filter(item =>
          !['preco', 'valor', 'interesse'].includes(normalize(item))
        )
    )
  )
}

function normalizeLead(lead) {
  const payload =
    parseLeadPayload(
      lead?.payload ||
      lead?.data ||
      lead?.content ||
      lead?.metadata
    )

  const combined =
    [
      lead?.name,
      lead?.customerName,
      lead?.phone,
      lead?.email,
      lead?.summary,
      lead?.lastUserMessage,
      payload?.name,
      payload?.phone,
      payload?.email,
      payload?.summary,
      payload?.lastUserMessage
    ].join(' ')

  const name =
    cleanName(
      lead?.name ||
      lead?.customerName ||
      payload?.name ||
      payload?.customerName ||
      ''
    ) ||
    cleanName(payload?.lastUserMessage || lead?.lastUserMessage || '')

  const phone =
    lead?.phone ||
    payload?.phone ||
    extractPhone(combined)

  const email =
    lead?.email ||
    payload?.email ||
    extractEmail(combined)

  const interests =
    normalizeInterests(
      lead?.interests ||
      payload?.interests ||
      lead?.interest ||
      payload?.interest
    )

  const preference =
    lead?.preference ||
    lead?.preferredDate ||
    payload?.preference ||
    payload?.preferredDate ||
    [
      payload?.preferredDate,
      payload?.preferredTime
    ].filter(Boolean).join(' ')

  const status =
    normalize(lead?.status || payload?.status || '').includes('final')
      ? 'finalizado'
      : phone && name
        ? 'lead_capturado'
        : 'lead_incompleto'

  return {
    id:
      lead?.id ||
      payload?.id ||
      `${phone || name || 'lead'}-${String(combined).length}`,
    name:
      name || 'Cliente em atendimento',
    phone:
      phone || '',
    email:
      email || '',
    interests,
    preference:
      preference || '',
    status,
    summary:
      lead?.summary ||
      payload?.summary ||
      payload?.lastUserMessage ||
      lead?.lastUserMessage ||
      '',
    agent:
      lead?.agent?.name ||
      lead?.agentName ||
      payload?.agentName ||
      '',
    company:
      lead?.company?.name ||
      lead?.companyName ||
      payload?.companyName ||
      '',
    createdAt:
      lead?.createdAt ||
      payload?.capturedAt ||
      payload?.createdAt ||
      ''
  }
}

function payloadToLeads(payload) {
  const root =
    payload?.data ||
    payload

  const candidates = [
    root?.leads,
    root?.crmLeads,
    root?.items,
    root?.data,
    Array.isArray(root) ? root : null
  ]

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.map(normalizeLead)
    }
  }

  return []
}

function Badge({ children }) {
  return (
    <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">
      {children}
    </span>
  )
}

function StatCard({
  label,
  value
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 text-3xl font-bold">{value}</p>
    </div>
  )
}

function LeadCard({ lead }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-xl font-bold">{lead.name}</h3>
          <p className="mt-2 text-sm text-slate-400">
            WhatsApp/telefone: {lead.phone || 'nao informado'}
          </p>
          <p className="text-sm text-slate-400">
            E-mail: {lead.email || 'opcional, nao informado'}
          </p>
        </div>
        <Badge>{lead.status}</Badge>
      </div>

      {lead.interests.length > 0 && (
        <div className="mt-4 space-y-1">
          {lead.interests.map((interest, index) => (
            <p key={index} className="text-sm text-blue-300">
              Interesse: {interest}
            </p>
          ))}
        </div>
      )}

      {lead.preference && (
        <p className="mt-3 text-sm text-slate-300">
          Preferencia: {lead.preference}
        </p>
      )}

      {lead.summary && (
        <p className="mt-4 rounded-xl bg-black/20 p-3 text-sm text-slate-300">
          {lead.summary}
        </p>
      )}

      <div className="mt-4 grid gap-1 text-sm text-slate-500 md:grid-cols-2">
        <p>Empresa: {lead.company || '-'}</p>
        <p>Agente: {lead.agent || '-'}</p>
      </div>
    </div>
  )
}

export default function CrmLeadsPage() {
  const [leads, setLeads] =
    useState([])
  const [filter, setFilter] =
    useState('todos')
  const [loading, setLoading] =
    useState(true)
  const [error, setError] =
    useState('')

  useEffect(() => {
    const token =
      getToken()

    if (!token) {
      window.location.href =
        `/login?next=${encodeURIComponent('/crm/leads')}`
      return
    }

    fetchCrmLeads(token)
      .then(payload => {
        if (payload) {
          setLeads(payloadToLeads(payload))
        }
      })
      .catch(err => {
        setError(err.message || 'Erro ao carregar leads.')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const stats =
    useMemo(() => {
      const total =
        leads.length

      return {
        total,
        novos:
          leads.filter(lead => lead.status === 'lead_capturado').length,
        agendados:
          leads.filter(lead => normalize(lead.summary).includes('agend')).length,
        incompletos:
          leads.filter(lead => lead.status === 'lead_incompleto').length,
        humano:
          leads.filter(lead => normalize(lead.summary).includes('humano')).length,
        finalizados:
          leads.filter(lead => lead.status === 'finalizado').length
      }
    }, [leads])

  const filtered =
    leads.filter(lead => {
      if (filter === 'todos') {
        return true
      }

      if (filter === 'agendados') {
        return normalize(lead.summary).includes('agend')
      }

      if (filter === 'humano') {
        return normalize(lead.summary).includes('humano')
      }

      if (filter === 'novos') {
        return lead.status === 'lead_capturado'
      }

      if (filter === 'incompletos') {
        return lead.status === 'lead_incompleto'
      }

      if (filter === 'finalizados') {
        return lead.status === 'finalizado'
      }

      return true
    })

  function logout() {
    clearTokens()
    window.location.href =
      '/login'
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#020617] p-8 text-white">
        Carregando CRM...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <nav className="mb-10 flex flex-wrap gap-3">
          <a className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" href="/">
            Inicio
          </a>
          <a className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" href="/workforce">
            Area do cliente
          </a>
          <a className="rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500" href="/hire?new=1">
            Criar com Maya
          </a>
          <button className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" onClick={logout}>
            Sair
          </button>
        </nav>

        <p className="text-blue-400">
          Maestro CRM
        </p>
        <h1 className="mt-2 text-4xl font-bold md:text-5xl">
          Leads capturados
        </h1>
        <p className="mt-4 max-w-3xl text-slate-400">
          Acompanhe pessoas interessadas, contatos coletados, preferencias e proximas acoes comerciais.
        </p>

        {error && (
          <div className="mt-8 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-100">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Novos" value={stats.novos} />
          <StatCard label="Agendados" value={stats.agendados} />
          <StatCard label="Incompletos" value={stats.incompletos} />
          <StatCard label="Precisa humano" value={stats.humano} />
          <StatCard label="Finalizados" value={stats.finalizados} />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          {[
            ['todos', 'Todos'],
            ['novos', 'Novos'],
            ['agendados', 'Agendados'],
            ['incompletos', 'Incompletos'],
            ['humano', 'Precisa humano'],
            ['finalizados', 'Finalizados']
          ].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`rounded-xl px-5 py-3 ${
                filter === value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-4">
          {filtered.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8">
              <h2 className="text-2xl font-bold">
                Nenhum lead nesta visao
              </h2>
              <p className="mt-3 text-slate-400">
                Quando os funcionarios digitais capturarem contato, interesse ou agendamento, eles aparecem aqui.
              </p>
            </div>
          )}

          {filtered.map((lead, index) => (
            <LeadCard key={lead.id || index} lead={lead} />
          ))}
        </div>
      </div>
    </main>
  )
}
