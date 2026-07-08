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

async function fetchFirstOk(paths, token) {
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
            token
              ? {
                  Authorization:
                    `Bearer ${token}`
                }
              : {}
        }
      )

    const json =
      await readJsonSafe(response)

    if (response.status === 401 || response.status === 403) {
      clearTokens()
      window.location.href =
        `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
      return null
    }

    if (response.ok && json) {
      return json
    }

    lastError =
      json?.error ||
      json?.message ||
      response.statusText
  }

  throw new Error(lastError || 'Nao foi possivel carregar o painel.')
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
    /^(oi|ola|olá|bom dia|boa tarde|boa noite|sim|ok|obrigado|obrigada|eu ja enviei|ja enviei|ja disse|dia|telefone|whatsapp|email|e-mail)$/.test(n) ||
    /(qual|quais|preco|valor|horario|atendem|sabado|domingo|segunda|terca|quarta|quinta|sexta|agendar|marcar|servico|servicos|produto|produtos)/.test(n)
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

function getMessageText(message) {
  return String(
    message?.content ||
    message?.message ||
    message?.text ||
    message?.body ||
    ''
  )
}

function getMessageRole(message) {
  return normalize(
    message?.role ||
    message?.sender ||
    message?.from ||
    message?.type ||
    ''
  )
}

function isClientMessage(message) {
  const role =
    getMessageRole(message)

  return (
    role.includes('user') ||
    role.includes('client') ||
    role.includes('cliente') ||
    role.includes('human')
  )
}

function isAgentMessage(message) {
  const role =
    getMessageRole(message)

  return (
    role.includes('assistant') ||
    role.includes('agent') ||
    role.includes('agente') ||
    role.includes('ia')
  )
}

function listFromKnowledge(knowledge) {
  const items =
    []

  const sources = [
    knowledge?.products,
    knowledge?.services,
    knowledge?.items,
    knowledge?.catalog,
    knowledge?.productServices
  ]

  sources.forEach(source => {
    if (Array.isArray(source)) {
      source.forEach(item => {
        const name =
          item?.name ||
          item?.title ||
          item?.service ||
          item?.product ||
          ''

        if (name) {
          items.push(String(name))
        }
      })
    }
  })

  const textSources = [
    knowledge?.productsText,
    knowledge?.servicesText,
    knowledge?.content,
    knowledge?.raw,
    knowledge?.text
  ]

  textSources.forEach(text => {
    String(text || '')
      .split(/\n|;/)
      .map(line => line.replace(/^\d+[\).]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 80)
      .forEach(line => {
        const name =
          line
            .split('|')[0]
            .replace(/^(procedimento|produto|servico|serviço):/i, '')
            .trim()

        if (name && name.length <= 70) {
          items.push(name)
        }
      })
  })

  return Array.from(
    new Set(
      items
        .map(item => item.trim())
        .filter(item => item.length > 2)
    )
  )
}

function detectInterests(text, catalogNames = []) {
  const normalizedText =
    normalize(text)

  const interests =
    []

  catalogNames.forEach(name => {
    if (normalizedText.includes(normalize(name))) {
      interests.push(name)
    }
  })

  const common =
    [
      'agendamento',
      'orcamento',
      'cotacao',
      'preco',
      'valor'
    ]

  common.forEach(item => {
    if (normalizedText.includes(item)) {
      interests.push(item === 'preco' ? 'preco consultado' : item)
    }
  })

  return Array.from(new Set(interests))
}

function detectAction(text) {
  const n =
    normalize(text)

  if (/finaliz|confirmad|registrad|marcad|agendad/.test(n)) {
    return 'agendamento registrado'
  }

  if (/agenda|agendar|marcar|horario|data/.test(n)) {
    return 'agendamento solicitado'
  }

  if (/preco|valor|custa|quanto/.test(n)) {
    return 'consultou preco'
  }

  return 'interessado'
}

function extractPreference(text) {
  const value =
    String(text || '')

  const date =
    value.match(/\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b/)

  const time =
    value.match(/\b\d{1,2}[:h]\d{0,2}\b/i)

  if (date || time) {
    return [date?.[0], time?.[0]]
      .filter(Boolean)
      .join(' ')
  }

  const weekday =
    value.match(/\b(segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo)\b/i)

  return weekday
    ? weekday[0]
    : ''
}

function messagesOf(session) {
  const candidates = [
    session?.messages,
    session?.conversation,
    session?.history,
    session?.turns
  ]

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate
    }
  }

  return []
}

function summarizeSession(session, catalogNames) {
  const messages =
    messagesOf(session)

  const userTexts =
    messages
      .filter(isClientMessage)
      .map(getMessageText)
      .filter(Boolean)

  const allText =
    [
      session?.summary,
      session?.title,
      session?.lastUserMessage,
      session?.lastAssistantMessage,
      ...messages.map(getMessageText)
    ].join(' ')

  const phone =
    session?.phone ||
    extractPhone(allText)

  const email =
    session?.email ||
    extractEmail(allText)

  let name =
    cleanName(session?.name || session?.customerName || session?.leadName)

  if (!name) {
    for (const text of userTexts) {
      if (extractPhone(text)) {
        name =
          cleanName(text)

        if (name) {
          break
        }
      }
    }
  }

  if (!name) {
    for (const text of userTexts) {
      name =
        cleanName(text)

      if (name) {
        break
      }
    }
  }

  const interests =
    Array.from(
      new Set([
        ...(Array.isArray(session?.interests) ? session.interests : []),
        ...detectInterests(allText, catalogNames)
      ].filter(Boolean))
    )

  const preference =
    session?.preferredDate ||
    session?.preferredTime ||
    session?.preference ||
    extractPreference(allText)

  const action =
    detectAction(allText)

  return {
    id:
      session?.id ||
      session?.sessionId ||
      `${phone || name || 'session'}-${String(allText).length}`,
    name:
      name || 'Cliente em atendimento',
    phone:
      phone || '',
    email:
      email || '',
    interests,
    preference,
    action,
    status:
      phone && name
        ? 'lead capturado'
        : 'lead incompleto',
    messages
  }
}

function mergeLeads(summaries) {
  const map =
    new Map()

  summaries.forEach(item => {
    const key =
      item.phone ||
      `${normalize(item.name)}-${item.id}`

    const previous =
      map.get(key)

    if (!previous) {
      map.set(key, item)
      return
    }

    map.set(key, {
      ...previous,
      name:
        previous.name !== 'Cliente em atendimento'
          ? previous.name
          : item.name,
      email:
        previous.email || item.email,
      phone:
        previous.phone || item.phone,
      preference:
        previous.preference || item.preference,
      status:
        previous.status === 'lead capturado' || item.status === 'lead capturado'
          ? 'lead capturado'
          : 'lead incompleto',
      interests:
        Array.from(new Set([
          ...previous.interests,
          ...item.interests
        ])),
      messages:
        previous.messages.length >= item.messages.length
          ? previous.messages
          : item.messages,
      action:
        previous.action === 'agendamento registrado'
          ? previous.action
          : item.action
    })
  })

  return Array.from(map.values())
}

function buildInsights(leads) {
  const map =
    new Map()

  leads.forEach(lead => {
    const names =
      lead.interests.filter(item =>
        !['agendamento', 'orcamento', 'cotacao', 'preco consultado'].includes(normalize(item))
      )

    names.forEach(name => {
      const key =
        `${normalize(name)}-${lead.action}`

      if (!map.has(key)) {
        map.set(key, {
          title:
            `${name} - ${lead.action}`,
          description:
            lead.name !== 'Cliente em atendimento'
              ? `${lead.name} demonstrou interesse.`
              : 'Cliente demonstrou interesse ou tirou duvida relevante.'
        })
      }
    })
  })

  return Array.from(map.values()).slice(0, 8)
}

function normalizePayload(payload) {
  const root =
    payload?.data ||
    payload?.dashboard ||
    payload

  const agent =
    root?.agent ||
    root?.employee ||
    {}

  const knowledge =
    agent?.knowledgeBase ||
    root?.knowledgeBase ||
    root?.knowledge ||
    {}

  const rawSessions =
    root?.conversations ||
    root?.sessions ||
    root?.recentConversations ||
    root?.conversationSessions ||
    []

  const sessions =
    Array.isArray(rawSessions)
      ? rawSessions
      : []

  const catalogNames =
    listFromKnowledge(knowledge)

  const summaries =
    sessions.map(session =>
      summarizeSession(session, catalogNames)
    )

  const leads =
    mergeLeads(summaries)

  const insights =
    buildInsights(leads)

  const messageCount =
    sessions.reduce(
      (total, session) =>
        total + messagesOf(session).length,
      0
    )

  return {
    agent:
      {
        id:
          agent?.id || root?.agentId || '',
        name:
          agent?.name || 'Funcionario digital',
        role:
          agent?.role || agent?.profile?.role || '',
        company:
          agent?.company?.name ||
          agent?.businessName ||
          root?.company?.name ||
          ''
      },
    metrics:
      {
        sessions:
          sessions.length,
        messages:
          messageCount,
        leads:
          leads.length,
        opportunities:
          insights.length,
        handoffs:
          root?.metrics?.handoffs ||
          root?.handoffs ||
          0,
        base:
          catalogNames.length > 0
            ? 'Base cadastrada'
            : 'Base pendente'
      },
    leads,
    insights,
    sessions:
      sessions.slice(0, 8)
  }
}

function MetricCard({
  label,
  value,
  hint
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 text-3xl font-bold">{value}</p>
      {hint && (
        <p className="mt-2 text-sm text-slate-500">{hint}</p>
      )}
    </div>
  )
}

function LeadCard({ lead }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">{lead.name}</p>
          <p className="mt-1 text-sm text-slate-400">
            WhatsApp/telefone: {lead.phone || 'nao informado'}
          </p>
          <p className="text-sm text-slate-400">
            E-mail: {lead.email || 'opcional, nao informado'}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs ${
          lead.status === 'lead capturado'
            ? 'bg-emerald-500/20 text-emerald-300'
            : 'bg-amber-500/20 text-amber-300'
        }`}>
          {lead.status}
        </span>
      </div>

      {lead.interests.length > 0 && (
        <div className="mt-4 space-y-1 text-sm">
          {lead.interests.slice(0, 6).map((interest, index) => (
            <p key={index} className="text-blue-300">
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
    </div>
  )
}

function ConversationCard({
  session,
  catalogNames
}) {
  const summary =
    summarizeSession(session, catalogNames)

  const messages =
    messagesOf(session).slice(-8)

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            Sessao #{session?.id || session?.sessionId || '-'}
          </p>
          <p className="mt-1 font-semibold">{summary.name}</p>
          <p className="text-sm text-slate-400">
            WhatsApp/telefone: {summary.phone || 'nao informado'}
          </p>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-slate-300">
          {summary.status}
        </span>
      </div>

      {summary.interests.length > 0 && (
        <div className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <p className="font-semibold">Resumo relevante</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {summary.interests.slice(0, 5).map((interest, index) => (
              <li key={index}>
                {interest} - {summary.action}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        {messages.map((message, index) => {
          const agent =
            isAgentMessage(message)
          const label =
            agent ? 'Agente' : 'Cliente'

          return (
            <div
              key={index}
              className={`rounded-xl px-3 py-2 text-sm ${
                agent
                  ? 'bg-white/10 text-slate-100'
                  : 'bg-blue-600/40 text-white'
              }`}
            >
              <strong>{label}: </strong>
              {getMessageText(message)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function AgentDashboardPage() {
  const [agentId, setAgentId] =
    useState('')
  const [data, setData] =
    useState(null)
  const [loading, setLoading] =
    useState(true)
  const [error, setError] =
    useState('')

  useEffect(() => {
    const params =
      new URLSearchParams(window.location.search)

    setAgentId(params.get('id') || '')
  }, [])

  useEffect(() => {
    if (!agentId) {
      return
    }

    const token =
      getToken()

    if (!token) {
      window.location.href =
        `/login?next=${encodeURIComponent(`/agent-dashboard?id=${agentId}`)}`
      return
    }

    fetchFirstOk(
      [
        `/agent-dashboard/${agentId}`,
        `/agent-dashboard?id=${agentId}`,
        `/agents/${agentId}/dashboard`,
        `/dashboard/agent/${agentId}`
      ],
      token
    )
      .then(payload => {
        if (payload) {
          setData(normalizePayload(payload))
        }
      })
      .catch(err => {
        setError(err.message || 'Nao foi possivel carregar o painel.')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [agentId])

  const catalogNames =
    useMemo(
      () =>
        listFromKnowledge(data?.agent?.knowledgeBase || {}),
      [data]
    )

  if (loading) {
    return (
      <main className="min-h-screen bg-[#020617] p-8 text-white">
        Carregando painel...
      </main>
    )
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-[#020617] p-8 text-white">
        {error || 'Painel nao encontrado.'}
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-blue-400">
              Painel do Funcionario Digital
            </p>
            <h1 className="mt-2 text-4xl font-bold md:text-5xl">
              {data.agent.name}
            </h1>
            <p className="mt-3 max-w-3xl text-slate-400">
              {data.agent.role || 'Atendimento'} {data.agent.company ? `- ${data.agent.company}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" href="/">
              Inicio
            </a>
            <a className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" href="/workforce">
              Area do cliente
            </a>
            <a className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold hover:bg-emerald-500" href={`/employee-test/${data.agent.id || agentId}`}>
              Testar
            </a>
            <a className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15" href={`/workforce/knowledge?agentId=${data.agent.id || agentId}`}>
              Editar conhecimento
            </a>
          </div>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          <MetricCard label="Conversas" value={data.metrics.sessions} hint="Sessoes de teste" />
          <MetricCard label="Mensagens" value={data.metrics.messages} hint="Cliente + IA" />
          <MetricCard label="Leads" value={data.metrics.leads} hint="Pessoas identificadas" />
          <MetricCard label="Oportunidades" value={data.metrics.opportunities} hint="Servicos ou produtos citados" />
          <MetricCard label="Transferencias" value={data.metrics.handoffs} hint="Sinais de humano" />
          <MetricCard label="Base" value={data.metrics.base} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-2xl font-bold">Insights da IA</h2>
              <div className="mt-5 grid gap-3">
                {data.insights.length === 0 && (
                  <p className="text-slate-400">
                    Nenhum insight relevante detectado nas conversas recentes.
                  </p>
                )}

                {data.insights.map((insight, index) => (
                  <div key={index} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                    <p className="font-semibold">{insight.title}</p>
                    <p className="mt-2 text-sm text-slate-400">{insight.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-2xl font-bold">Ultimas conversas</h2>
              <div className="mt-5 space-y-4">
                {data.sessions.length === 0 && (
                  <p className="text-slate-400">
                    Nenhuma conversa recente encontrada.
                  </p>
                )}

                {data.sessions.map((session, index) => (
                  <ConversationCard
                    key={session?.id || session?.sessionId || index}
                    session={session}
                    catalogNames={catalogNames}
                  />
                ))}
              </div>
            </div>
          </section>

          <aside className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-2xl font-bold">Leads capturados</h2>
            <p className="mt-2 text-sm text-slate-400">
              Pessoas com contato, interesse ou tentativa real de agendamento.
            </p>

            <div className="mt-5 space-y-4">
              {data.leads.length === 0 && (
                <p className="text-slate-400">
                  Nenhum lead qualificado encontrado.
                </p>
              )}

              {data.leads.map((lead, index) => (
                <LeadCard key={lead.id || index} lead={lead} />
              ))}
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
