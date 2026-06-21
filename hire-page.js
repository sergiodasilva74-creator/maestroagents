'use client'

import { useMemo, useState } from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function createSessionId() {
  return `maya-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

function getCompanyPayload(dna, workforce) {
  const companyContext =
    dna?.companyContext || {}

  return {
    companyId:
      1,

    companyName:
      companyContext.companyName ||
      workforce.companyName ||
      'Empresa',

    segment:
      companyContext.segment ||
      workforce.segment ||
      'Geral',

    description:
      companyContext.description ||
      workforce.description ||
      '',

    phone:
      '',

    agentName:
      dna?.agentName ||
      'Funcionario Digital',

    role:
      dna?.role ||
      'Consultor Digital',

    objective:
      companyContext.objective ||
      workforce.objective ||
      'Atendimento ao cliente',

    personality: {
      style:
        dna?.personality ||
        'Consultiva',

      behavior:
        'Atender com clareza, cordialidade e foco em resolver a necessidade do cliente.',

      customInstructions:
        Array.isArray(dna?.rules)
          ? dna.rules.join('\n')
          : ''
    },

    knowledgeBase:
      dna?.knowledgeBase || {},

    dna
  }
}

export default function HirePage() {

  const sessionId =
    useMemo(
      () => createSessionId(),
      []
    )

  const [messages, setMessages] =
    useState([
      {
        sender: 'maya',
        text:
          'Ola. Sou Maya, Diretora de RH Digital.\n\nVou ajudar voce a criar um funcionario digital treinado para sua empresa.\n\nQual e o nome da sua empresa?'
      }
    ])

  const [input, setInput] =
    useState('')

  const [loading, setLoading] =
    useState(false)

  const [creating, setCreating] =
    useState(false)

  const [createdAgentId, setCreatedAgentId] =
    useState(null)

  const [workforce, setWorkforce] =
    useState({})

  function appendMessage(sender, text) {
    setMessages(prev => [
      ...prev,
      {
        sender,
        text
      }
    ])
  }

  function updateWorkforce(data) {
    if (data.analysis) {
      setWorkforce(prev => ({
        ...prev,
        segment:
          data.analysis.segment,
        employees:
          data.analysis.employees
      }))
    }

    if (data.diagnosis) {
      setWorkforce(prev => ({
        ...prev,
        diagnosis:
          data.diagnosis
      }))
    }

    if (data.dna) {
      localStorage.setItem(
        'maestroEmployeeDNA',
        JSON.stringify(data.dna)
      )

      setWorkforce(prev => ({
        ...prev,
        dna:
          data.dna,
        companyName:
          data.dna.companyContext?.companyName,
        segment:
          data.dna.companyContext?.segment,
        description:
          data.dna.companyContext?.description,
        objective:
          data.dna.companyContext?.objective
      }))
    }
  }

  async function createDigitalEmployee(data) {
    if (!data.completed || !data.dna) {
      return
    }

    try {
      setCreating(true)

      const payload =
        getCompanyPayload(
          data.dna,
          workforce
        )

      const response =
        await fetch(
          `${API}/digital-employee`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json'
            },
            body:
              JSON.stringify(payload)
          }
        )

      const created =
        await response.json()

      if (!created.success) {
        appendMessage(
          'maya',
          created.error ||
            'O funcionario foi treinado, mas nao consegui salva-lo no banco.'
        )
        return
      }

      setCreatedAgentId(created.agentId)

      localStorage.setItem(
        'currentAgentId',
        String(created.agentId)
      )

      appendMessage(
        'maya',
        `Funcionario salvo com sucesso.\n\nAgora voce pode testar o atendimento antes de publicar.`
      )
    } catch (error) {
      console.error(error)

      appendMessage(
        'maya',
        'O funcionario foi treinado, mas ocorreu um erro ao salvar no banco.'
      )
    } finally {
      setCreating(false)
    }
  }

  async function sendMessage() {
    if (
      !input.trim() ||
      loading ||
      creating
    ) {
      return
    }

    const userMessage =
      input.trim()

    appendMessage(
      'user',
      userMessage
    )

    setInput('')

    try {
      setLoading(true)

      const response =
        await fetch(
          `${API}/maya/chat`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json'
            },
            body:
              JSON.stringify({
                sessionId,
                message:
                  userMessage
              })
          }
        )

      const data =
        await response.json()

      appendMessage(
        'maya',
        data.reply ||
          'Continuando...'
      )

      updateWorkforce(data)

      await createDigitalEmployee(data)
    } catch (error) {
      console.error(error)

      appendMessage(
        'maya',
        'Desculpe, ocorreu um erro ao conversar com a Maya.'
      )
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      sendMessage()
    }
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
        <div className="grid lg:grid-cols-[1.35fr_0.85fr] gap-6">
          <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
            <div className="border-b border-white/10 p-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-xl font-bold">
                  M
                </div>

                <div>
                  <h1 className="text-2xl font-bold">
                    Maya
                  </h1>

                  <p className="text-gray-400">
                    Diretora de RH Digital
                  </p>
                </div>
              </div>
            </div>

            <div className="h-[600px] overflow-y-auto p-6 space-y-4">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.sender === 'user'
                      ? 'justify-end'
                      : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl px-5 py-4 whitespace-pre-line leading-relaxed ${
                      message.sender === 'user'
                        ? 'bg-blue-600'
                        : 'bg-white/10'
                    }`}
                  >
                    {message.text}
                  </div>
                </div>
              ))}

              {(loading || creating) && (
                <div className="flex justify-start">
                  <div className="bg-white/10 rounded-3xl px-5 py-4">
                    {creating
                      ? 'Salvando funcionario digital...'
                      : 'Maya esta analisando...'}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 p-4">
              <div className="flex gap-3">
                <input
                  value={input}
                  onChange={(event) =>
                    setInput(event.target.value)
                  }
                  onKeyDown={handleKeyDown}
                  placeholder="Digite sua resposta..."
                  className="flex-1 bg-black/20 border border-white/10 rounded-2xl px-4 py-3 outline-none"
                />

                <button
                  onClick={sendMessage}
                  disabled={loading || creating}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-60 transition px-6 rounded-2xl font-semibold"
                >
                  Enviar
                </button>
              </div>
            </div>
          </section>

          <aside className="bg-white/5 border border-white/10 rounded-3xl p-6">
            <h2 className="text-2xl font-bold mb-6">
              Funcionario Digital
            </h2>

            {!workforce.segment && !workforce.dna && (
              <div className="text-gray-500">
                Aguardando a Maya entender sua empresa.
              </div>
            )}

            {workforce.segment && (
              <div className="bg-white/5 rounded-2xl p-4 mb-4">
                <p className="text-gray-400 text-sm mb-2">
                  Segmento
                </p>

                <p className="font-semibold">
                  {workforce.segment}
                </p>
              </div>
            )}

            {workforce.diagnosis && (
              <div className="bg-white/5 rounded-2xl p-4 mb-4">
                <p className="text-gray-400 text-sm mb-2">
                  Diagnostico
                </p>

                <p className="text-sm text-gray-200">
                  Maturidade: {workforce.diagnosis.maturity}
                </p>
              </div>
            )}

            {workforce.employees?.length > 0 && (
              <div className="space-y-3 mb-4">
                {workforce.employees.map((employee, index) => (
                  <div
                    key={index}
                    className="bg-white/5 rounded-2xl p-4"
                  >
                    <p className="font-semibold">
                      {employee.name || employee.agentName || 'Funcionario'}
                    </p>

                    <p className="text-gray-400">
                      {employee.role}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {workforce.dna && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-5">
                <h3 className="font-bold text-emerald-400 mb-4">
                  DNA Criado
                </h3>

                <div className="space-y-3 text-sm">
                  <div>
                    <strong>Nome:</strong> {workforce.dna.agentName}
                  </div>

                  <div>
                    <strong>Cargo:</strong> {workforce.dna.role}
                  </div>

                  <div>
                    <strong>Personalidade:</strong> {workforce.dna.personality}
                  </div>

                  <div>
                    <strong>Tom:</strong> {workforce.dna.tone}
                  </div>

                  <div>
                    <strong>Regra:</strong> {workforce.dna.rules?.[0]}
                  </div>
                </div>

                {createdAgentId && (
                  <div className="mt-6 space-y-3">
                    <a
                      href={`/employee-test/${createdAgentId}`}
                      className="block text-center bg-emerald-600 hover:bg-emerald-500 transition rounded-2xl py-4 font-semibold"
                    >
                      Testar funcionario
                    </a>

                    <a
                      href="/workforce"
                      className="block text-center bg-white/10 hover:bg-white/15 transition rounded-2xl py-4 font-semibold"
                    >
                      Ver workforce
                    </a>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  )

}
