'use client'

import {
  useEffect,
  useMemo,
  useState
} from 'react'

import Link from 'next/link'
import {
  useRouter
} from 'next/navigation'

import {
  apiFetch,
  clearAuthSession,
  getAuthToken,
  getAuthUser
} from '../lib/auth'

function agentIsInactive(agent) {
  return /inactive|inativo|disabled|desativado/i.test(
    agent?.status || ''
  )
}

function getAgentText(agent, field, fallback = '') {
  return (
    agent?.[field] ||
    agent?.profile?.[field] ||
    agent?.knowledgeBase?.[field] ||
    fallback
  )
}

export default function WorkforcePage() {
  const router =
    useRouter()

  const [user, setUser] =
    useState(null)

  const [agents, setAgents] =
    useState([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  const activeAgents =
    useMemo(
      () =>
        agents.filter(agent => !agentIsInactive(agent)),
      [agents]
    )

  const inactiveAgents =
    useMemo(
      () =>
        agents.filter(agent => agentIsInactive(agent)),
      [agents]
    )

  async function loadAgents() {
    setError('')
    setLoading(true)

    try {
      const token =
        getAuthToken()

      if (!token) {
        router.push('/login')
        return
      }

      setUser(getAuthUser())

      const data =
        await apiFetch('/agents', {
          cache: 'no-store'
        })

      setAgents(Array.isArray(data) ? data : data?.agents || [])
    } catch (err) {
      setError(
        err?.message ||
          'Nao foi possivel carregar seus agentes.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAgents()
  }, [])

  function logout() {
    clearAuthSession()
    router.push('/login')
  }

  async function deactivateAgent(agent) {
    const confirmed =
      window.confirm(
        `Desativar o funcionario ${agent.name}? Ele continuara no painel com conversas, leads e conhecimento preservados.`
      )

    if (!confirmed) {
      return
    }

    try {
      await apiFetch(`/agents/${agent.id}/deactivate`, {
        method: 'PATCH'
      })

      await loadAgents()
    } catch {
      try {
        await apiFetch(`/agents/${agent.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            ...agent,
            status: 'inactive'
          })
        })

        await loadAgents()
      } catch (err) {
        alert(
          err?.message ||
            'Erro ao desativar funcionario.'
        )
      }
    }
  }

  function renderAgentCard(agent) {
    const inactive =
      agentIsInactive(agent)

    const role =
      getAgentText(agent, 'role', 'Funcionario digital')

    const objective =
      getAgentText(agent, 'objective', 'Atendimento')

    return (
      <article
        key={agent.id}
        className={`rounded-[1.5rem] border p-6 ${
          inactive
            ? 'border-white/10 bg-white/[0.025] opacity-70'
            : 'border-white/10 bg-white/[0.05]'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black">
              {agent.name}
            </h2>

            <p className="mt-3 leading-relaxed text-blue-300">
              {role}
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-sm ${
              inactive
                ? 'bg-gray-500/15 text-gray-300'
                : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {inactive ? 'inativo' : agent.status || 'online'}
          </span>
        </div>

        <p className="mt-6 text-gray-200">
          <strong>Objetivo:</strong>{' '}
          {objective}
        </p>

        <div className="mt-8 grid gap-3">
          <Link
            href={`/agent-dashboard?id=${agent.id}`}
            className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold hover:bg-emerald-500"
          >
            Painel do agente
          </Link>

          <Link
            href={`/employee-test/${agent.id}`}
            className="rounded-xl bg-blue-600 px-5 py-3 text-center font-bold hover:bg-blue-500"
          >
            Testar atendimento
          </Link>

          <Link
            href={`/workforce/knowledge?agentId=${agent.id}`}
            className="rounded-xl bg-white/10 px-5 py-3 text-center font-semibold hover:bg-white/15"
          >
            Editar conhecimento
          </Link>

          <Link
            href={`/hire?agentId=${agent.id}`}
            className="rounded-xl bg-white/10 px-5 py-3 text-center font-semibold hover:bg-white/15"
          >
            Melhorar com Maya
          </Link>

          {!inactive ? (
            <button
              type="button"
              onClick={() => deactivateAgent(agent)}
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 font-semibold text-red-200 hover:bg-red-500/20"
            >
              Desativar agente
            </button>
          ) : null}
        </div>
      </article>
    )
  }

  return (
    <main className="min-h-screen bg-[#020617] px-5 py-8 text-white">
      <div className="mx-auto max-w-7xl">
        <nav className="mb-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-xl border border-white/10 bg-white/5 px-5 py-3"
            >
              Inicio
            </Link>

            <Link
              href="/hire"
              className="rounded-xl bg-blue-600 px-5 py-3 font-bold hover:bg-blue-500"
            >
              Criar com Maya
            </Link>
          </div>

          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-white/10 bg-white/5 px-5 py-3 hover:bg-white/10"
          >
            Sair
          </button>
        </nav>

        <header className="mb-10">
          <p className="text-blue-400">
            Maestro Workforce
          </p>

          <h1 className="mt-3 text-5xl font-black">
            Minha Equipe Digital
          </h1>

          <p className="mt-4 max-w-3xl text-gray-300">
            Gerencie, teste e melhore apenas os funcionarios digitais da sua empresa.
          </p>

          {user?.company ? (
            <div className="mt-5 inline-flex rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3 text-sm text-gray-300">
              {user.company.name} - {user.company.segment}
            </div>
          ) : null}
        </header>

        {error ? (
          <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-red-200">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.05] p-8 text-gray-300">
            Carregando sua equipe...
          </div>
        ) : null}

        {!loading && activeAgents.length === 0 ? (
          <section className="rounded-[1.5rem] border border-white/10 bg-white/[0.05] p-8">
            <h2 className="text-2xl font-black">
              Nenhum funcionario ativo ainda
            </h2>

            <p className="mt-3 max-w-2xl text-gray-300">
              Crie seu primeiro funcionario digital com a Maya ou use o teste tecnico para validar a empresa.
            </p>

            <Link
              href="/hire"
              className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold hover:bg-blue-500"
            >
              Criar com Maya
            </Link>
          </section>
        ) : null}

        {activeAgents.length > 0 ? (
          <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {activeAgents.map(renderAgentCard)}
          </section>
        ) : null}

        {inactiveAgents.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-3xl font-black">
              Agentes inativos
            </h2>

            <p className="mt-2 text-gray-400">
              Mantidos para historico, conversas, leads e auditoria.
            </p>

            <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {inactiveAgents.map(renderAgentCard)}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}

