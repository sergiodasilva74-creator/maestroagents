'use client'

import {
  useEffect,
  useState
} from 'react'

import {
  useParams
} from 'next/navigation'

import Link from 'next/link'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function hasAuthToken() {
  if (typeof window === 'undefined') {
    return false
  }

  return Boolean(
    localStorage.getItem('maestroAuthToken') ||
    localStorage.getItem('maestroToken') ||
    localStorage.getItem('token')
  )
}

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

function mapMessages(messages) {
  return (messages || []).map(message => ({
    sender:
      message.role === 'assistant'
        ? 'assistant'
        : 'user',
    text:
      message.content
  }))
}

export default function EmployeeTestPage() {

  const params =
    useParams()

  const agentId =
    Number(params.id)

  const [employee, setEmployee] =
    useState(null)

  const [sessionId, setSessionId] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const [authChecked, setAuthChecked] =
    useState(false)

  const [sending, setSending] =
    useState(false)

  const [message, setMessage] =
    useState('')

  const [messages, setMessages] =
    useState([])

  useEffect(() => {
    if (!hasAuthToken()) {
      window.location.href =
        '/login'
      return
    }

    setAuthChecked(true)

    if (agentId) {
      loadEmployee()
      loadLatestSession()
    }
  }, [agentId])

  async function loadEmployee() {
    try {
      const response =
        await fetch(
          `${API}/employee/${agentId}`,
          {
            headers:
              authHeaders(),
            cache: 'no-store'
          }
        )

      const data =
        await response.json()

      setEmployee(data)
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  async function loadLatestSession() {
    try {
      const response =
        await fetch(
          `${API}/employee-test/${agentId}/latest`,
          {
            headers:
              authHeaders(),
            cache: 'no-store'
          }
        )

      const data =
        await response.json()

      if (data.success) {
        setSessionId(data.sessionId)
        setMessages(
          mapMessages(data.messages)
        )
      }
    } catch (error) {
      console.error(error)
    }
  }

  async function resetSession() {
    try {
      setSending(true)

      const response =
        await fetch(
          `${API}/employee-test/${agentId}/reset`,
          {
            method: 'POST',
            headers:
              authHeaders()
          }
        )

      const data =
        await response.json()

      if (data.success) {
        setSessionId(data.sessionId)
        setMessages([])
      }
    } catch (error) {
      console.error(error)
    } finally {
      setSending(false)
    }
  }

  async function sendMessage() {
    if (
      !message.trim() ||
      sending
    ) {
      return
    }

    const userText =
      message.trim()

    setMessages(prev => [
      ...prev,
      {
        sender: 'user',
        text: userText
      }
    ])

    setMessage('')

    try {
      setSending(true)

      const response =
        await fetch(
          `${API}/employee-test/chat`,
          {
            method: 'POST',
            headers:
              authHeaders({
                'Content-Type':
                  'application/json'
              }),
            body:
              JSON.stringify({
                agentId,
                sessionId,
                message:
                  userText
              })
          }
        )

      const data =
        await response.json()

      if (!data.success) {
        setMessages(prev => [
          ...prev,
          {
            sender: 'assistant',
            text:
              data.error ||
              'Ocorreu um erro no teste.'
          }
        ])
        return
      }

      setSessionId(data.sessionId)

      if (data.messages) {
        setMessages(
          mapMessages(data.messages)
        )
      } else {
        setMessages(prev => [
          ...prev,
          {
            sender: 'assistant',
            text:
              data.answer
          }
        ])
      }
    } catch (error) {
      console.error(error)

      setMessages(prev => [
        ...prev,
        {
          sender: 'assistant',
          text:
            'Nao consegui responder agora. Tente novamente em alguns instantes.'
        }
      ])
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      sendMessage()
    }
  }

  if (!authChecked || loading) {
    return (
      <main className="min-h-screen bg-[#020617] text-white flex items-center justify-center">
        Carregando...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <nav className="flex flex-wrap items-center gap-3 mb-8">
          <Link
            href="/workforce"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-200 hover:bg-white/10"
          >
            Inicio
          </Link>

          <Link
            href="/workforce"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-200 hover:bg-white/10"
          >
            Area do cliente
          </Link>

          <Link
            href={`/agent-dashboard?id=${agentId}`}
            className="rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500"
          >
            Painel do agente
          </Link>

          <Link
            href={`/workforce/knowledge?agentId=${agentId}`}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-gray-200 hover:bg-white/10"
          >
            Editar conhecimento
          </Link>

        </nav>

        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold">
              Teste do Funcionario Digital
            </h1>

            <p className="text-gray-400 mt-3">
              A conversa fica salva para voce continuar o teste depois.
            </p>
          </div>

          <button
            onClick={resetSession}
            disabled={sending}
            className="bg-white/10 hover:bg-white/15 disabled:opacity-60 border border-white/10 px-5 py-3 rounded-xl"
          >
            Novo teste
          </button>
        </div>

        <section className="bg-white/5 rounded-3xl border border-white/10 p-6 mb-8">
          <h2 className="text-3xl font-bold">
            {employee?.profile?.companyName || employee?.name}
          </h2>

          <p className="text-gray-400 mt-2">
            Segmento: {employee?.profile?.segment || 'Nao informado'}
          </p>

          <p className="text-gray-500 mt-1">
            Funcionario: {employee?.name} - {employee?.role}
          </p>
        </section>

        <section className="bg-white/5 rounded-3xl border border-white/10 p-5 h-[520px] flex flex-col">
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {messages.length === 0 && (
              <div className="text-gray-500">
                Envie uma primeira mensagem para testar o atendimento.
              </div>
            )}

            {messages.map((msg, index) => (
              <div
                key={index}
                className={
                  msg.sender === 'user'
                    ? 'text-right'
                    : 'text-left'
                }
              >
                <div
                  className={`inline-block max-w-[82%] rounded-2xl px-4 py-3 whitespace-pre-line leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-blue-600'
                      : 'bg-white/10'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {sending && (
              <div className="text-left">
                <div className="inline-block bg-white/10 rounded-2xl px-4 py-3 text-gray-300">
                  Respondendo...
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3 mt-5">
            <input
              value={message}
              onChange={(event) =>
                setMessage(event.target.value)
              }
              onKeyDown={handleKeyDown}
              placeholder="Digite uma pergunta..."
              className="flex-1 p-4 rounded-xl bg-black/20 border border-white/10 outline-none"
            />

            <button
              onClick={sendMessage}
              disabled={sending}
              className="px-6 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60"
            >
              Enviar
            </button>
          </div>
        </section>
      </div>
    </main>
  )

}
