import Link from 'next/link'

const stats = [
  {
    label: 'Leads capturados',
    value: '24'
  },
  {
    label: 'Conversas monitoradas',
    value: '138'
  },
  {
    label: 'Status',
    value: 'IA'
  }
]

const features = [
  {
    title: 'Configure com a Maya',
    text:
      'A Maya entrevista sua empresa, cria o DNA do funcionario digital e salva tudo na sua area.'
  },
  {
    title: 'Treine sem depender de codigo',
    text:
      'Edite produtos, servicos, precos, horarios, regras, arquivos e links de referencia.'
  },
  {
    title: 'Acompanhe oportunidades',
    text:
      'Veja conversas, leads, interesses, status do agente e pontos de melhoria da operacao.'
  }
]

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#020617] text-white overflow-hidden">
      <section className="relative min-h-screen px-5 py-8 md:px-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,rgba(37,99,235,0.22),transparent_34%),radial-gradient(circle_at_90%_88%,rgba(16,185,129,0.12),transparent_26%)]" />

        <div className="relative z-10 max-w-7xl mx-auto">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] border border-white/10 bg-white/[0.06] px-6 py-5 backdrop-blur">
            <Link
              href="/"
              className="flex items-center gap-4"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 font-bold">
                M
              </div>

              <div>
                <div className="text-xl font-bold">
                  Maestro Agents
                </div>

                <div className="text-xs text-gray-400">
                  Funcionarios digitais para operacoes reais
                </div>
              </div>
            </Link>

            <nav className="flex flex-wrap items-center gap-3 text-sm">
              <a
                href="#plataforma"
                className="rounded-xl px-4 py-2 text-gray-300 hover:bg-white/10"
              >
                Plataforma
              </a>

              <Link
                href="/login"
                className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 hover:bg-white/15"
              >
                Login
              </Link>

              <Link
                href="/register"
                className="rounded-xl bg-blue-600 px-4 py-2 font-bold hover:bg-blue-500"
              >
                Criar conta
              </Link>
            </nav>
          </header>

          <div className="grid items-center gap-10 pt-20 lg:grid-cols-[0.95fr_1.05fr] lg:pt-28">
            <div>
              <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-gray-200">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                Plataforma para criar, treinar e monitorar funcionarios digitais
              </div>

              <h1 className="mt-8 max-w-4xl text-5xl font-black leading-[0.95] tracking-normal md:text-7xl">
                Funcionarios digitais que atendem, vendem e aprendem com cada conversa.
              </h1>

              <p className="mt-8 max-w-2xl text-xl leading-relaxed text-gray-300">
                Crie um agente treinado para sua empresa, teste o atendimento em tempo real e acompanhe leads, conversas e oportunidades em uma area exclusiva do cliente.
              </p>

              <div className="mt-10 flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="rounded-2xl bg-blue-600 px-7 py-4 font-bold hover:bg-blue-500"
                >
                  Comecar agora
                </Link>

                <Link
                  href="/login"
                  className="rounded-2xl border border-white/10 bg-white/10 px-7 py-4 font-semibold hover:bg-white/15"
                >
                  Acessar area do cliente
                </Link>
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-blue-950/30">
              <div className="rounded-[1.5rem] bg-[#071126] p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-gray-400">
                      Funcionaria digital
                    </p>

                    <h2 className="mt-2 text-4xl font-black">
                      Sophia
                    </h2>
                  </div>

                  <span className="rounded-full bg-emerald-500/15 px-4 py-2 text-emerald-300">
                    online
                  </span>
                </div>

                <div className="mt-10 space-y-5">
                  <div className="max-w-[78%] rounded-2xl bg-white/10 px-5 py-4 text-gray-100">
                    Ola, gostaria de agendar uma limpeza de pele.
                  </div>

                  <div className="ml-auto max-w-[82%] rounded-2xl bg-blue-600 px-5 py-4">
                    Claro. Temos limpeza de pele com higienizacao profunda, duracao media de 2 horas e faixa de R$ 120 a R$ 250. Qual dia funciona melhor?
                  </div>

                  <div className="max-w-[70%] rounded-2xl bg-white/10 px-5 py-4">
                    Segunda as 13h.
                  </div>

                  <div className="ml-auto max-w-[82%] rounded-2xl bg-blue-600 px-5 py-4">
                    Perfeito. Vou registrar seu interesse e confirmar a disponibilidade com a equipe.
                  </div>
                </div>

                <div className="mt-8 grid grid-cols-3 gap-3">
                  {stats.map(item => (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-white/10 p-4"
                    >
                      <p className="text-sm text-gray-400">
                        {item.label}
                      </p>

                      <p className="mt-3 text-3xl font-black">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <section
            id="plataforma"
            className="grid gap-5 py-16 md:grid-cols-3"
          >
            {features.map(feature => (
              <div
                key={feature.title}
                className="rounded-3xl border border-white/10 bg-white/[0.05] p-7"
              >
                <h3 className="text-2xl font-bold">
                  {feature.title}
                </h3>

                <p className="mt-4 leading-relaxed text-gray-400">
                  {feature.text}
                </p>
              </div>
            ))}
          </section>
        </div>
      </section>
    </main>
  )
}

