'use client'

import {
  useEffect,
  useState
} from 'react'

import Link from 'next/link'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

export default function WorkforcePage() {
  const [agents, setAgents] =
    useState([])

  const [loading, setLoading] =
    useState(true)

  useEffect(() => {
    loadAgents()
  }, [])

  async function loadAgents() {
    try {
      const response =
        await fetch(
          `${API}/agents`
        )

      const data =
        await response.json()

      setAgents(
        Array.isArray(data)
          ? data
          : []
      )
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-10">
          <div>
            <p className="text-blue-400">
              Maestro Workforce
            </p>

            <h1 className="text-4xl md:text-5xl font-bold mt-2">
              Minha Equipe Digital
            </h1>

            <p className="text-gray-400 mt-4">
              Gerencie, teste e melhore seus funcionarios digitais.
            </p>
          </div>

          <Link
            href="/hire"
            className="bg-blue-600 hover:bg-blue-500 rounded-xl px-5 py-3 font-semibold"
          >
            Criar com Maya
          </Link>
        </div>

        {loading && (
          <div>
            Carregando...
          </div>
        )}

        {!loading && agents.length === 0 && (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8">
            <h2 className="text-2xl font-bold">
              Nenhum funcionario criado ainda
            </h2>

            <p className="mt-2 text-gray-400">
              Use a Maya para criar o primeiro funcionario digital.
            </p>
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

                <span className="bg-emerald-500/20 text-emerald-400 px-3 py-1 rounded-xl text-sm">
                  {agent.status}
                </span>
              </div>

              <div className="space-y-2 text-gray-300 min-h-[72px]">
                <p>
                  <strong>Objetivo:</strong>{' '}
                  {agent.objective}
                </p>
              </div>

              <div className="mt-8 flex flex-col gap-3">
                <Link
                  href={`/agent-dashboard?id=${agent.id}`}
                  className="bg-emerald-600 hover:bg-emerald-500 text-center py-3 rounded-xl font-semibold"
                >
                  Painel do agente
                </Link>

                <Link
                  href={`/employee-test/${agent.id}`}
                  className="bg-blue-600 hover:bg-blue-500 text-center py-3 rounded-xl"
                >
                  Testar atendimento
                </Link>

                <Link
                  href={`/workforce/knowledge?agentId=${agent.id}`}
                  className="bg-white/10 hover:bg-white/15 py-3 rounded-xl text-center"
                >
                  Editar conhecimento
                </Link>

                <Link
                  href="/hire"
                  className="bg-white/10 hover:bg-white/15 py-3 rounded-xl text-center"
                >
                  Melhorar com Maya
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
