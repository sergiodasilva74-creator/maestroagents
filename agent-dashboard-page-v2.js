'use client'

import {
  useEffect,
  useState
} from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function extractPhoneFromText(value) {
  const text =
    String(value || '')

  const match =
    text.match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/)

  return match
    ? match[0].replace(/\D/g, '')
    : ''
}

function cleanLeadName(value) {
  const name =
    String(value || '').trim()

  if (
    !name ||
    /^(dia|sim|ok|obrigado|obrigada|segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo)$/i.test(name) ||
    /^\d/.test(name)
  ) {
    return 'Cliente em atendimento'
  }

  return name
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
  const fallbackPhone =
    extractPhoneFromText(
      `${lead.phone || ''} ${lead.lastUserMessage || ''} ${lead.rawText || ''}`
    )

  const interests =
    Array.isArray(lead.interests)
      ? lead.interests.join(', ')
      : ''

  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">
            {cleanLeadName(lead.name)}
          </p>

          <p className="text-sm text-gray-400">
            {fallbackPhone || 'Telefone nao capturado'}
          </p>

          {(lead.preferredDate || lead.preferredTime) && (
            <p className="mt-1 text-sm text-gray-500">
              Preferencia: {lead.preferredDate || 'dia nao definido'} {lead.preferredTime || ''}
            </p>
          )}
        </div>

        <span className="rounded-xl bg-emerald-500/15 px-3 py-1 text-sm text-emerald-300">
          {lead.status || 'lead'}
        </span>
      </div>

      {interests && (
        <p className="mt-3 text-sm text-blue-300">
          Interesse: {interests}
        </p>
      )}

      {lead.lastUserMessage && (
        <p className="mt-3 text-sm text-gray-300">
          {lead.lastUserMessage}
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
    const params =
      new URLSearchParams(
        window.location.search
      )

    setAgentId(
      params.get('id')
    )
  }, [])

  useEffect(() => {
    if (!agentId) {
      return
    }

    loadDashboard()
  }, [agentId])

  async function loadDashboard() {
    try {
      setLoading(true)

      const response =
        await fetch(
          `${API}/agent-dashboard/${agentId}`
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
      <main className="min-h-screen bg-[#020617] text-white p-8">
        Carregando painel...
      </main>
    )
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-[#020617] text-white p-8">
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

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div>
            <p className="text-blue-400">
              Painel do Funcionario Digital
            </p>

            <h1 className="mt-2 text-4xl md:text-5xl font-bold">
              {agent.name}
            </h1>

            <p className="mt-3 text-gray-400 max-w-3xl">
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
              Treinar
            </a>

            <a
              href="/hire"
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500"
            >
              Melhorar com Maya
            </a>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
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
            value={metrics.leads}
            hint="Oportunidades capturadas"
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

        <div className="grid lg:grid-cols-[1fr_0.9fr] gap-6">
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
                  <div
                    key={conversation.id}
                    className="rounded-2xl border border-white/10 bg-black/20 p-4"
                  >
                    <p className="text-sm text-gray-500 mb-3">
                      Sessao #{conversation.id}
                    </p>

                    <div className="space-y-2">
                      {conversation.messages.map(message => (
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
                ))}
              </div>
            </div>
          </section>

          <aside className="rounded-3xl border border-white/10 bg-white/5 p-6 h-fit">
            <h2 className="text-2xl font-bold">
              Leads capturados
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              Contatos e interesses detectados nas conversas.
            </p>

            <div className="mt-5 space-y-3">
              {leads.length === 0 && (
                <p className="text-gray-500">
                  Nenhum lead capturado ainda.
                </p>
              )}

              {leads.map(lead => (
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
