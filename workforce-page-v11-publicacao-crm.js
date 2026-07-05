'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useState
} from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function readToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  return localStorage.getItem('maestroToken') || ''
}

function readCompany() {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return JSON.parse(localStorage.getItem('maestroCompany') || 'null')
  } catch {
    return null
  }
}

function authHeaders(hasBody = false) {
  const token = readToken()

  return {
    ...(hasBody
      ? {
          'Content-Type': 'application/json'
        }
      : {}),
    ...(token
      ? {
          Authorization: `Bearer ${token}`
        }
      : {})
  }
}

async function readJsonSafe(response) {
  const text = await response.text()

  if (!text) {
    return {}
  }

  try {
    return JSON.parse(text)
  } catch {
    return {
      success: false,
      error: text.slice(0, 240)
    }
  }
}

function isInactive(agent) {
  return /inactive|inativo|disabled|desativado/i.test(agent?.status || '')
}

function isPublished(agent) {
  return /published|publicado|production|producao/i.test(agent?.status || '')
}

function statusLabel(agent) {
  if (isInactive(agent)) {
    return 'inativo'
  }

  if (isPublished(agent)) {
    return 'publicado'
  }

  return 'em teste'
}

function statusClass(agent) {
  if (isInactive(agent)) {
    return 'bg-white/10 text-gray-300'
  }

  if (isPublished(agent)) {
    return 'bg-emerald-500/20 text-emerald-300'
  }

  return 'bg-blue-500/20 text-blue-300'
}

function clearSession() {
  if (typeof window === 'undefined') {
    return
  }

  localStorage.removeItem('maestroToken')
  localStorage.removeItem('maestroUser')
  localStorage.removeItem('maestroCompany')
  localStorage.removeItem('currentAgentId')
  localStorage.removeItem('maestroTenantAgentIds')
  localStorage.removeItem('maestroMayaHireState')
}

export default function WorkforcePage() {
  const router = useRouter()
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionId, setActionId] = useState(null)
  const [error, setError] = useState('')
  const [company, setCompany] = useState(null)

  const loadAgents = useCallback(async () => {
    const token = readToken()

    if (!token) {
      router.replace('/login')
      return
    }

    setLoading(true)
    setError('')
    setCompany(readCompany())

    try {
      const response = await fetch(`${API}/agents`, {
        headers: authHeaders(),
        cache: 'no-store'
      })

      if (response.status === 401 || response.status === 403) {
        clearSession()
        router.replace('/login')
        return
      }

      const result = await readJsonSafe(response)

      if (!response.ok) {
        throw new Error(result.error || 'Erro ao carregar agentes.')
      }

      setAgents(Array.isArray(result) ? result : result.agents || [])
    } catch (loadError) {
      setError(loadError.message || 'Erro ao carregar sua equipe digital.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadAgents()
  }, [loadAgents])

  const activeAgents = useMemo(() => {
    return agents.filter(Boolean)
  }, [agents])

  async function requestAgentAction(agent, action) {
    const agentId = Number(agent?.id)

    if (!agentId) {
      return {
        success: false,
        error: 'Agente invalido.'
      }
    }

    const attemptsByAction = {
      publish: [
        {
          method: 'POST',
          path: `/agent-publication/${agentId}/publish`
        },
        {
          method: 'PUT',
          path: `/employee/${agentId}`,
          body: {
            status: 'published'
          }
        },
        {
          method: 'POST',
          path: `/employee/${agentId}/update`,
          body: {
            status: 'published'
          }
        }
      ],
      unpublish: [
        {
          method: 'POST',
          path: `/agent-publication/${agentId}/unpublish`
        },
        {
          method: 'PUT',
          path: `/employee/${agentId}`,
          body: {
            status: 'online'
          }
        },
        {
          method: 'POST',
          path: `/employee/${agentId}/update`,
          body: {
            status: 'online'
          }
        }
      ],
      deactivate: [
        {
          method: 'POST',
          path: `/agent-publication/${agentId}/deactivate`
        },
        {
          method: 'POST',
          path: `/employee/${agentId}/deactivate`
        },
        {
          method: 'DELETE',
          path: `/employee/${agentId}`
        }
      ],
      activate: [
        {
          method: 'POST',
          path: `/agent-publication/${agentId}/activate`
        },
        {
          method: 'POST',
          path: `/employee/${agentId}/activate`
        },
        {
          method: 'PUT',
          path: `/employee/${agentId}`,
          body: {
            status: 'online'
          }
        }
      ]
    }

    let lastError = ''

    for (const attempt of attemptsByAction[action] || []) {
      try {
        const response = await fetch(`${API}${attempt.path}`, {
          method: attempt.method,
          headers: authHeaders(Boolean(attempt.body)),
          body: attempt.body
            ? JSON.stringify(attempt.body)
            : undefined
        })

        const result = await readJsonSafe(response)

        if (response.ok && result.success !== false) {
          return {
            success: true,
            result
          }
        }

        lastError = result.error || `Falha em ${attempt.path}`
      } catch (requestError) {
        lastError = requestError.message
      }
    }

    return {
      success: false,
      error: lastError || 'Nao foi possivel executar a acao.'
    }
  }

  async function runAgentAction(agent, action) {
    const labels = {
      publish: 'publicar',
      unpublish: 'voltar para teste',
      deactivate: 'desativar',
      activate: 'reativar'
    }

    if (action === 'deactivate') {
      const confirmed = window.confirm(
        `Desativar o funcionario ${agent.name}? Ele continuara no painel com conversas, leads e conhecimento preservados.`
      )

      if (!confirmed) {
        return
      }
    }

    setActionId(`${agent.id}-${action}`)
    setError('')

    const result = await requestAgentAction(agent, action)

    setActionId(null)

    if (!result.success) {
      setError(`Erro ao ${labels[action] || 'atualizar'} agente: ${result.error}`)
      return
    }

    await loadAgents()
  }

  function logout() {
    clearSession()
    router.replace('/login')
  }

  const hasAgents = activeAgents.length > 0

  return (
    <main className="min-h-screen bg-[#020617] text-white px-6 py-10">
      <div className="max-w-6xl mx-auto">
        <nav className="flex flex-wrap items-center justify-between gap-3 mb-10">
          <div className="flex flex-wrap gap-3">
            <Link
              href="/workforce"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
            >
              Inicio
            </Link>

            <Link
              href="/hire?new=1"
              className="rounded-xl border border-blue-500/30 bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-500"
            >
              Criar com Maya
            </Link>

            <Link
              href="/crm/leads"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
            >
              CRM de leads
            </Link>
          </div>

          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
          >
            Sair
          </button>
        </nav>

        <div className="mb-10">
          <p className="text-blue-400">
            Maestro Workforce
          </p>

          <h1 className="mt-2 text-4xl font-bold md:text-5xl">
            Minha Equipe Digital
          </h1>

          <p className="mt-4 max-w-3xl text-gray-400">
            Gerencie, teste, publique e acompanhe apenas os funcionarios digitais deste ambiente.
          </p>

          {company && (
            <div className="mt-5 inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-300">
              {company.name}
              {company.segment ? ` - ${company.segment}` : ''}
            </div>
          )}
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-100">
            {error}
          </div>
        )}

        {loading && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-gray-300">
            Carregando sua equipe digital...
          </div>
        )}

        {!loading && !hasAgents && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-bold">
              Nenhum funcionario ativo ainda
            </h2>

            <p className="mt-3 max-w-2xl text-gray-400">
              Crie o primeiro funcionario digital com a Maya. Ele ficara salvo neste ambiente e podera ser testado, treinado e publicado quando estiver pronto.
            </p>

            <Link
              href="/hire?new=1"
              className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500"
            >
              Criar com Maya
            </Link>
          </div>
        )}

        {!loading && hasAgents && (
          <div className="grid gap-6 lg:grid-cols-3">
            {activeAgents.map(agent => {
              const inactive = isInactive(agent)
              const published = isPublished(agent)

              return (
                <div
                  key={agent.id}
                  className={`rounded-3xl border p-6 ${
                    inactive
                      ? 'border-white/10 bg-white/[0.03] opacity-80'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold">
                        {agent.name}
                      </h2>

                      <p className="mt-2 text-blue-400">
                        {agent.role || 'Funcionario digital'}
                      </p>
                    </div>

                    <span className={`rounded-xl px-3 py-1 text-sm ${statusClass(agent)}`}>
                      {statusLabel(agent)}
                    </span>
                  </div>

                  <div className="min-h-[88px] space-y-2 text-gray-300">
                    <p>
                      <strong>Objetivo:</strong>{' '}
                      {agent.objective || 'Nao informado'}
                    </p>
                  </div>

                  <div className="mt-8 flex flex-col gap-3">
                    <Link
                      href={`/agent-dashboard?id=${agent.id}`}
                      className="rounded-xl bg-emerald-600 py-3 text-center font-semibold hover:bg-emerald-500"
                    >
                      Painel do agente
                    </Link>

                    {inactive ? (
                      <button
                        type="button"
                        disabled
                        className="cursor-not-allowed rounded-xl bg-white/5 py-3 text-gray-500"
                      >
                        Teste indisponivel
                      </button>
                    ) : (
                      <Link
                        href={`/employee-test/${agent.id}`}
                        className="rounded-xl bg-blue-600 py-3 text-center font-semibold hover:bg-blue-500"
                      >
                        Testar atendimento
                      </Link>
                    )}

                    <Link
                      href={`/workforce/knowledge?agentId=${agent.id}`}
                      className="rounded-xl bg-white/10 py-3 text-center hover:bg-white/15"
                    >
                      Editar conhecimento
                    </Link>

                    {!inactive && !published && (
                      <button
                        type="button"
                        onClick={() => runAgentAction(agent, 'publish')}
                        disabled={actionId === `${agent.id}-publish`}
                        className="rounded-xl bg-emerald-600 py-3 font-semibold hover:bg-emerald-500 disabled:opacity-60"
                      >
                        {actionId === `${agent.id}-publish`
                          ? 'Publicando...'
                          : 'Publicar agente'}
                      </button>
                    )}

                    {!inactive && published && (
                      <button
                        type="button"
                        onClick={() => runAgentAction(agent, 'unpublish')}
                        disabled={actionId === `${agent.id}-unpublish`}
                        className="rounded-xl bg-white/10 py-3 hover:bg-white/15 disabled:opacity-60"
                      >
                        {actionId === `${agent.id}-unpublish`
                          ? 'Atualizando...'
                          : 'Voltar para teste'}
                      </button>
                    )}

                    {inactive ? (
                      <button
                        type="button"
                        onClick={() => runAgentAction(agent, 'activate')}
                        disabled={actionId === `${agent.id}-activate`}
                        className="rounded-xl bg-emerald-600 py-3 font-semibold hover:bg-emerald-500 disabled:opacity-60"
                      >
                        {actionId === `${agent.id}-activate`
                          ? 'Reativando...'
                          : 'Reativar agente'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => runAgentAction(agent, 'deactivate')}
                        disabled={actionId === `${agent.id}-deactivate`}
                        className="rounded-xl border border-red-500/20 bg-red-500/10 py-3 text-red-100 hover:bg-red-500/20 disabled:opacity-60"
                      >
                        {actionId === `${agent.id}-deactivate`
                          ? 'Desativando...'
                          : 'Desativar agente'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
