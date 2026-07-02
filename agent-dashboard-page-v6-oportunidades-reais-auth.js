'use client'

import {
  useEffect,
  useState
} from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function getAuthToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  return (
    localStorage.getItem('maestroAuthToken') ||
    localStorage.getItem('maestroToken') ||
    localStorage.getItem('token') ||
    ''
  )
}

function authHeaders(extra = {}) {
  const token =
    getAuthToken()

  return token
    ? {
        ...extra,
        Authorization:
          `Bearer ${token}`
      }
    : extra
}

function extractPhoneFromText(value) {
  const text =
    String(value || '')

  const match =
    text.match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/)

  return match
    ? match[0].replace(/\D/g, '')
    : ''
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function cleanLeadName(value) {
  const name =
    String(value || '').trim()

  const normalized =
    normalize(name)

  if (
    !name ||
    /^\d/.test(name) ||
    /^(dia|sim|ok|obrigado|obrigada|segunda|terca|quarta|quinta|sexta|sabado|domingo|oi|ola)$/.test(normalized) ||
    /qual|quais|preco|valor|sabado|horario|atendem|nome|telefone/.test(normalized)
  ) {
    return ''
  }

  return name
}

function filteredInterests(lead) {
  if (!Array.isArray(lead.interests)) {
    return []
  }

  return lead.interests
    .map(item => {
      if (typeof item === 'string') {
        return {
          label:
            item,
          status:
            ''
        }
      }

      return {
        label:
          String(item?.label || '').trim(),
        status:
          String(item?.status || '').trim()
      }
    })
    .filter(item =>
      item.label
    )
    .filter(item =>
      !['preco', 'interesse'].includes(
        normalize(item.label)
      )
    )
}

function formatInterest(item) {
  return item.status
    ? `${item.label} - ${item.status}`
    : item.label
}

function leadPreference(lead) {
  return lead.preference ||
    [
      lead.preferredDate,
      lead.preferredTime
    ]
      .filter(Boolean)
      .join(' ')
}

function leadStatusLabel(lead, isComplete) {
  if (lead.status === 'agendamento_solicitado') {
    return 'agendamento'
  }

  if (lead.status === 'lead capturado') {
    return 'lead capturado'
  }

  return isComplete
    ? lead.status || 'lead capturado'
    : 'lead incompleto'
}

function ConversationCard({
  conversation
}) {
  const interests =
    filteredInterests(conversation)

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">
            Sessao #{conversation.id}
          </p>

          <p className="mt-2 font-semibold">
            {cleanLeadName(conversation.name) || 'Cliente em atendimento'}
          </p>

          <p className="mt-1 text-sm text-gray-400">
            WhatsApp/telefone: {conversation.phone || 'nao informado'}
          </p>
        </div>

        <span className="rounded-xl bg-white/10 px-3 py-1 text-sm text-gray-300">
          {conversation.status || 'conversa'}
        </span>
      </div>

      {interests.length > 0 && (
        <div className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-100">
          <p className="font-semibold">
            Resumo relevante
          </p>

          <ul className="mt-2 list-disc space-y-1 pl-5">
            {interests.map((item, index) => (
              <li key={`${item.label}-${index}`}>
                {formatInterest(item)}
              </li>
            ))}
          </ul>

          {conversation.preference && (
            <p className="mt-2 text-gray-300">
              Preferencia: {conversation.preference}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        {(conversation.messages || []).map(message => (
          <div
            key={message.id}
            className={`rounded-xl px-3 py-2 text-sm ${
              message.role === 'user'
                ? 'bg-blue-600/30 text-blue-100'
                : 'bg-white/10 text-gray-200'
            }`}
          >
            <strong>
              {message.role === 'user'
                ? 'Cliente'
                : 'Agente'}
              :
            </strong>{' '}
            {message.content}
          </div>
        ))}
      </div>
    </div>
  )
}

function uniqueLeads(leads) {
  const seen =
    new Set()

  return (leads || [])
    .filter(lead => {
      const key =
        lead.phone ||
        lead.email ||
        lead.name ||
        String(lead.id)

      if (seen.has(key)) {
        return false
      }

      seen.add(key)

      return true
    })
}

function getLeadCompleteness(lead) {
  const phone =
    extractPhoneFromText(
      `${lead.phone || ''} ${lead.lastUserMessage || ''} ${lead.rawText || ''}`
    )

  const name =
    cleanLeadName(
      lead.name ||
      lead.clientName ||
      ''
    )

  return {
    phone,
    name,
    isComplete:
      Boolean(name && phone)
  }
}

function filteredLeadList(leads) {
  return uniqueLeads(leads)
    .filter(isQualifiedLead)
    .sort((a, b) => {
      const leadA =
        getLeadCompleteness(a)

      const leadB =
        getLeadCompleteness(b)

      return Number(leadB.isComplete) -
        Number(leadA.isComplete)
    })
}

function isQualifiedLead(lead) {
  const phone =
    extractPhoneFromText(
      `${lead.phone || ''} ${lead.lastUserMessage || ''} ${lead.rawText || ''}`
    )

  const name =
    cleanLeadName(
      lead.name ||
      lead.clientName ||
      ''
    )

  const interests =
    filteredInterests(lead)

  const message =
    normalize(lead.lastUserMessage)

  const hasCommercialMessage =
    /quero|gostaria|agendar|marcar|interesse|whatsapp|telefone|consulta|orcamento/.test(message)

  return Boolean(
    phone ||
    name ||
    interests.length ||
    lead.preferredDate ||
    lead.preferredTime ||
    hasCommercialMessage
  )
}

function MetricCard({
  label,
  value,
  hint
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <p className="text-sm text-gray-400">
        {label}
      </p>

      <div className="mt-3 text-3xl font-bold">
        {value}
      </div>

      {hint && (
        <p className="mt-2 text-sm text-gray-500">
          {hint}
        </p>
      )}
    </div>
  )
}

function LeadCard({
  lead
}) {
  const phone =
    extractPhoneFromText(
      `${lead.phone || ''} ${lead.lastUserMessage || ''} ${lead.rawText || ''}`
    )

  const name =
    cleanLeadName(lead.name)

  const email =
    lead.email || ''

  const interests =
    filteredInterests(lead)

  const isComplete =
    Boolean(name && phone)

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            {name || 'Cliente sem nome informado'}
          </p>

          <p className="mt-1 text-sm text-gray-400">
            WhatsApp/telefone: {phone || 'nao informado'}
          </p>

          <p className="mt-1 text-sm text-gray-400">
            E-mail: {email || 'opcional, nao informado'}
          </p>
        </div>

        <span className={`rounded-xl px-3 py-1 text-sm ${
          isComplete
            ? 'bg-emerald-500/15 text-emerald-300'
            : 'bg-amber-500/15 text-amber-200'
        }`}>
          {leadStatusLabel(lead, isComplete)}
        </span>
      </div>

      {interests.length > 0 && (
        <div className="mt-3 space-y-1 text-sm text-blue-300">
          {interests.map((item, index) => (
            <p key={`${item.label}-${index}`}>
              Interesse: {formatInterest(item)}
            </p>
          ))}
        </div>
      )}

      {leadPreference(lead) && (
        <p className="mt-2 text-sm text-gray-300">
          Preferencia: {leadPreference(lead)}
        </p>
      )}

      {lead.lastUserMessage && (
        <p className="mt-3 rounded-xl bg-white/5 p-3 text-sm text-gray-300">
          Resumo do atendimento: {lead.lastUserMessage}
        </p>
      )}
    </div>
  )
}

export default function AgentDashboardPage() {
  const [agentId, setAgentId] =
    useState(null)

  const [data, setData] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  useEffect(() => {
    if (!getAuthToken()) {
      window.location.href = '/login'
      return
    }

    const params =
      new URLSearchParams(
        window.location.search
      )

    setAgentId(
      params.get('id')
    )
  }, [])

  useEffect(() => {
    if (agentId) {
      loadDashboard()
    }
  }, [agentId])

  async function loadDashboard() {
    try {
      setLoading(true)

      const response =
        await fetch(
          `${API}/agent-dashboard/${agentId}`,
          {
            headers:
              authHeaders(),
            cache: 'no-store'
          }
        )

      const result =
        await response.json()

      if (!response.ok || !result.success) {
        setError(
          result.error ||
          'Nao foi possivel carregar o painel.'
        )
        return
      }

      setData(result)
    } catch (err) {
      console.error(err)
      setError(
        'Erro ao carregar painel.'
      )
    } finally {
      setLoading(false)
    }
  }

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

  const {
    agent,
    metrics,
    leads,
    insights,
    conversations
  } = data

  const qualifiedLeads =
    filteredLeadList(leads)

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-blue-400">
              Painel do Funcionario Digital
            </p>

            <h1 className="mt-2 text-4xl font-bold md:text-5xl">
              {agent.name}
            </h1>

            <p className="mt-3 max-w-3xl text-gray-400">
              {agent.role} - {agent.companyName || 'Empresa'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/"
              className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15"
            >
              Inicio
            </a>

            <a
              href="/workforce"
              className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15"
            >
              Area do cliente
            </a>

            <a
              href={`/employee-test/${agent.id}`}
              className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold hover:bg-emerald-500"
            >
              Testar
            </a>

            <a
              href={`/workforce/knowledge?agentId=${agent.id}`}
              className="rounded-xl bg-white/10 px-5 py-3 hover:bg-white/15"
            >
              Editar conhecimento
            </a>
          </div>
        </div>

        <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
          <MetricCard
            label="Conversas"
            value={metrics.sessions}
            hint="Sessoes de teste"
          />

          <MetricCard
            label="Mensagens"
            value={metrics.messages}
            hint="Cliente + IA"
          />

          <MetricCard
            label="Leads"
            value={qualifiedLeads.length}
            hint="Pessoas identificadas"
          />

          <MetricCard
            label="Oportunidades"
            value={metrics.opportunities || 0}
            hint="Servicos ou produtos citados"
          />

          <MetricCard
            label="Transferencias"
            value={metrics.handoffs}
            hint="Sinais de humano"
          />

          <MetricCard
            label="Base"
            value={metrics.knowledgeHealth}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-2xl font-bold">
                Insights da IA
              </h2>

              <div className="mt-5 grid gap-3">
                {insights.map((insight, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <p className="font-semibold">
                      {insight.title}
                    </p>

                    <p className="mt-2 text-sm text-gray-400">
                      {insight.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-2xl font-bold">
                Ultimas conversas
              </h2>

              <div className="mt-5 space-y-4">
                {conversations.length === 0 && (
                  <p className="text-gray-500">
                    Nenhuma conversa registrada.
                  </p>
                )}

                {conversations.map(conversation => (
                  <ConversationCard
                    key={conversation.id}
                    conversation={conversation}
                  />
                ))}
              </div>
            </div>
          </section>

          <aside className="h-fit rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-2xl font-bold">
              Leads capturados
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              Pessoas com contato, interesse ou tentativa real de agendamento.
            </p>

            <div className="mt-5 space-y-3">
              {qualifiedLeads.length === 0 && (
                <p className="text-gray-500">
                  Nenhum lead qualificado ainda.
                </p>
              )}

              {qualifiedLeads.map(lead => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                />
              ))}
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
