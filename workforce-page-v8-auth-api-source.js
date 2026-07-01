'use client'

import {
  useEffect,
  useState
} from 'react'

import Link from 'next/link'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function readStoredJson(key) {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    return JSON.parse(
      localStorage.getItem(key) ||
        'null'
    )
  } catch {
    return null
  }
}

function getAuthToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  return localStorage.getItem('maestroAuthToken') ||
    localStorage.getItem('maestroToken') ||
    localStorage.getItem('token') ||
    ''
}

function getAuthUser() {
  return readStoredJson('maestroAuthUser') ||
    readStoredJson('maestroUser') ||
    readStoredJson('user') ||
    null
}

function authHeaders(json = false) {
  const token =
    getAuthToken()

  return {
    ...(json
      ? {
          'Content-Type':
            'application/json'
        }
      : {}),
    ...(token
      ? {
          Authorization:
            `Bearer ${token}`
        }
      : {})
  }
}

function isInactive(agent) {
  return /inactive|inativo|disabled|desativado/i.test(
    agent?.status || ''
  )
}

function statusLabel(agent) {
  return isInactive(agent)
    ? 'inativo'
    : agent.status || 'online'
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
      success: false,
      error:
        text.slice(0, 220)
    }
  }
}

async function requestAgentAction(agentId, attempts) {
  let lastResult =
    null

  for (const attempt of attempts) {
    try {
      const response =
        await fetch(
          `${API}${attempt.path}`,
          {
            method:
              attempt.method,
            headers:
              authHeaders(Boolean(attempt.body)),
            body:
              attempt.body
                ? JSON.stringify(attempt.body)
                : undefined
          }
        )

      const result =
        await readJsonSafe(response)

      if (response.ok && result.success !== false) {
        return {
          success: true,
          result
        }
      }

      lastResult =
        result
    } catch (error) {
      lastResult = {
        error:
          error.message
      }
    }
  }

  return {
    success: false,
    error:
      lastResult?.error ||
      'Nao foi possivel concluir a acao.'
  }
}

export default function WorkforcePage() {
  const [agents, setAgents] =
    useState([])

  const [user, setUser] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  useEffect(() => {
    const token =
      getAuthToken()

    if (!token) {
      window.location.href =
        '/login'
      return
    }

    setUser(
      getAuthUser()
    )

    loadAgents()
  }, [])

  async function loadAgents() {
    try {
      setError('')

      const response =
        await fetch(
          `${API}/agents`,
          {
            cache:
              'no-store',
            headers:
              authHeaders()
          }
        )

      if (response.status === 401) {
        window.location.href =
          '/login'
        return
      }

      const data =
        await response.json()

      setAgents(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      console.error(err)
      setError(
        'Nao consegui carregar os funcionarios digitais desta empresa.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function deactivateAgent(agent) {
    const confirmed =
      window.confirm(
        `Desativar o funcionario ${agent.name}? Ele continuara no painel com conversas, leads e conhecimento preservados.`
      )

    if (!confirmed) {
      return
    }

    const action =
      await requestAgentAction(
        agent.id,
        [
          {
            method:
              'POST',
            path:
              `/employee/${agent.id}/deactivate`
          },
          {
            method:
              'PUT',
            path:
              `/employee/${agent.id}`,
            body: {
              status:
                'inactive'
            }
          },
          {
            method:
              'PUT',
            path:
              `/agents/${agent.id}`,
            body: {
              status:
                'inactive'
            }
          }
        ]
      )

    if (!action.success) {
      window.alert(
        'Erro ao desativar funcionario.'
      )
      return
    }

    await loadAgents()
  }

  async function activateAgent(agent) {
    const action =
      await requestAgentAction(
        agent.id,
        [
          {
            method:
              'POST',
            path:
              `/employee/${agent.id}/activate`
          },
          {
            method:
              'PUT',
            path:
              `/employee/${agent.id}`,
            body: {
              status:
                'online'
            }
          },
          {
            method:
              'PUT',
            path:
              `/agents/${agent.id}`,
            body: {
              status:
                'online'
            }
          }
        ]
      )

    if (!action.success) {
      window.alert(
        'Erro ao reativar funcionario.'
      )
      return
    }

    await loadAgents()
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
        <nav className="mb-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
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
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4 mb-10">
          <div>
            <p className="text-blue-400">
              Maestro Workforce
            </p>

            <h1 className="text-4xl md:text-5xl font-bold mt-2">
              Minha Equipe Digital
            </h1>

            <p className="text-gray-400 mt-4">
              Gerencie, teste e melhore apenas os funcionarios digitais da sua empresa.
            </p>

            {user?.company && (
              <div className="mt-5 inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-300">
                {user.company.name}
                {user.company.segment
                  ? ` - ${user.company.segment}`
                  : ''}
              </div>
            )}
          </div>

          <Link
            href="/hire?new=1"
            className="bg-blue-600 hover:bg-blue-500 rounded-xl px-5 py-3 font-semibold"
          >
            Nova configuracao
          </Link>
        </div>

        {loading && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            Carregando funcionarios digitais...
          </div>
        )}

        {!loading && error && (
          <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-red-100">
            {error}
          </div>
        )}

        {!loading && !error && agents.length === 0 && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-bold">
              Nenhum funcionario ativo ainda
            </h2>

            <p className="mt-2 max-w-2xl text-gray-400">
              Crie seu primeiro funcionario digital com a Maya. Ele ficara salvo no perfil desta empresa e aparecera aqui sempre que o cliente fizer login.
            </p>

            <Link
              href="/hire?new=1"
              className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-500"
            >
              Criar funcionario com Maya
            </Link>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {agents.map(agent => (
            <div
              key={agent.id}
              className="bg-white/5 border border-white/10 rounded-3xl p-6"
            >
              <div className="flex justify-between items-start gap-4 mb-4">
                <div>
                  <h2 className="text-2xl font-bold">
                    {agent.name}
                  </h2>

                  <p className="text-blue-400 mt-2">
                    {agent.role}
                  </p>
                </div>

                <span className={`px-3 py-1 rounded-xl text-sm ${
                  isInactive(agent)
                    ? 'bg-white/10 text-gray-300'
                    : 'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {statusLabel(agent)}
                </span>
              </div>

              <div className="space-y-2 text-gray-300 min-h-[72px]">
                <p>
                  <strong>Objetivo:</strong>{' '}
                  {agent.objective || 'Nao informado'}
                </p>
              </div>

              <div className="mt-8 flex flex-col gap-3">
                <Link
                  href={`/agent-dashboard?id=${agent.id}`}
                  className="bg-emerald-600 hover:bg-emerald-500 text-center py-3 rounded-xl font-semibold"
                >
                  Painel do agente
                </Link>

                {isInactive(agent) ? (
                  <button
                    type="button"
                    disabled
                    className="cursor-not-allowed bg-white/5 text-gray-500 text-center py-3 rounded-xl"
                  >
                    Teste indisponivel
                  </button>
                ) : (
                  <Link
                    href={`/employee-test/${agent.id}`}
                    className="bg-blue-600 hover:bg-blue-500 text-center py-3 rounded-xl"
                  >
                    Testar atendimento
                  </Link>
                )}

                <Link
                  href={`/workforce/knowledge?agentId=${agent.id}`}
                  className="bg-white/10 hover:bg-white/15 py-3 rounded-xl text-center"
                >
                  Editar conhecimento
                </Link>

                <Link
                  href={`/hire?agentId=${agent.id}`}
                  className="bg-white/10 hover:bg-white/15 py-3 rounded-xl text-center"
                >
                  Melhorar com Maya
                </Link>

                {isInactive(agent) ? (
                  <button
                    onClick={() =>
                      activateAgent(agent)
                    }
                    className="bg-emerald-600 hover:bg-emerald-500 py-3 rounded-xl text-center font-semibold"
                  >
                    Reativar agente
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      deactivateAgent(agent)
                    }
                    className="bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-200 py-3 rounded-xl text-center"
                  >
                    Desativar agente
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
