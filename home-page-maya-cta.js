export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <section className="min-h-screen flex items-center px-6 py-10">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_0.9fr] gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-gray-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Funcionarios digitais com IA para atendimento, vendas e agenda
            </div>

            <h1 className="mt-8 text-5xl md:text-7xl font-bold leading-tight">
              Maestro Agents
            </h1>

            <p className="mt-6 max-w-2xl text-xl leading-relaxed text-gray-400">
              Crie um funcionario digital treinado para sua empresa, teste o atendimento e acompanhe leads, conversas e oportunidades em uma area do cliente.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <a
                href="/hire"
                className="rounded-2xl bg-blue-600 px-7 py-4 font-semibold hover:bg-blue-500"
              >
                Criar funcionario com Maya
              </a>

              <a
                href="/workforce"
                className="rounded-2xl border border-white/10 bg-white/10 px-7 py-4 hover:bg-white/15"
              >
                Acessar area do cliente
              </a>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <div className="rounded-2xl bg-black/20 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">
                    Funcionaria digital
                  </p>

                  <h2 className="mt-1 text-3xl font-bold">
                    Sophia
                  </h2>
                </div>

                <span className="rounded-xl bg-emerald-500/15 px-3 py-1 text-emerald-300">
                  online
                </span>
              </div>

              <div className="mt-8 space-y-4">
                <div className="max-w-[80%] rounded-2xl bg-white/10 p-4">
                  Ola, gostaria de agendar uma limpeza de pele.
                </div>

                <div className="ml-auto max-w-[82%] rounded-2xl bg-blue-600 p-4">
                  Claro. Temos limpeza de pele com higienizacao profunda, duracao media de 2 horas e faixa de R$ 120 a R$ 250. Qual dia funciona melhor?
                </div>

                <div className="max-w-[70%] rounded-2xl bg-white/10 p-4">
                  Segunda as 13h.
                </div>

                <div className="ml-auto max-w-[82%] rounded-2xl bg-blue-600 p-4">
                  Perfeito. Vou registrar seu interesse e confirmar a disponibilidade com a equipe.
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs text-gray-500">
                  Leads
                </p>

                <p className="mt-2 text-2xl font-bold">
                  24
                </p>
              </div>

              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs text-gray-500">
                  Conversas
                </p>

                <p className="mt-2 text-2xl font-bold">
                  138
                </p>
              </div>

              <div className="rounded-2xl bg-white/5 p-4">
                <p className="text-xs text-gray-500">
                  Status
                </p>

                <p className="mt-2 text-2xl font-bold text-emerald-300">
                  IA
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
