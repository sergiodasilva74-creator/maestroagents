'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

const STATUS_OPTIONS = [
  {
    value: 'novo',
    label: 'Novo'
  },
  {
    value: 'agendado',
    label: 'Agendado'
  },
  {
    value: 'precisa_humano',
    label: 'Precisa humano'
  },
  {
    value: 'incompleto',
    label: 'Incompleto'
  },
  {
    value: 'finalizado',
    label: 'Finalizado'
  },
  {
    value: 'perdido',
    label: 'Perdido'
  }
]

function readAuthToken() {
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

function logout() {
  localStorage.removeItem('maestroAuthToken')
  localStorage.removeItem('maestroToken')
  localStorage.removeItem('maestroUser')
  localStorage.removeItem('token')
  window.location.href = '/login'
}

function statusLabel(value) {
  return STATUS_OPTIONS.find(option => option.value === value)?.label || value
}

function formatDate(value) {
  if (!value) {
    return ''
  }

  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(new Date(value))
  } catch {
    return String(value)
  }
}

async function readJson(response) {
  const text = await response.text()

  if (!text) {
    return {}
  }

  try {
    return JSON.parse(text)
  } catch {
    return {
      success: false,
      error: text.slice(0, 220)
    }
  }
}

function MetricCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <strong className="mt-2 block text-3xl text-white">{value}</strong>
    </div>
  )
}

function LeadCard({ lead, onSave }) {
  const [status, setStatus] = useState(lead.bucket || lead.status || 'novo')
  const [notes, setNotes] = useState(lead.notes || '')
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)

    await onSave(lead.id, {
      status,
      notes
    })

    setSaving(false)
  }

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-950/70 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">{lead.name}</h2>
          <p className="mt-1 text-sm text-slate-400">
            {lead.phone ? `WhatsApp/telefone: ${lead.phone}` : 'Telefone nao informado'}
          </p>
          <p className="text-sm text-slate-400">
            {lead.email ? `E-mail: ${lead.email}` : 'E-mail opcional, nao informado'}
          </p>
        </div>

        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm text-emerald-300">
          {statusLabel(status)}
        </span>
      </div>

      <div className="mt-4 space-y-2 text-sm">
        {lead.agentName && (
          <p className="text-slate-300">
            <span className="text-slate-500">Agente:</span> {lead.agentName}
          </p>
        )}

        {lead.preference && (
          <p className="text-slate-300">
            <span className="text-slate-500">Preferencia:</span> {lead.preference}
          </p>
        )}

        {lead.interests?.length > 0 && (
          <div>
            <p className="text-slate-500">Interesses:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {lead.interests.map(interest => (
                <span
                  className="rounded-full bg-blue-500/15 px-3 py-1 text-blue-200"
                  key={interest}
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>
        )}

        {lead.lastMessage && (
          <p className="rounded-lg bg-slate-900 p-3 text-slate-300">
            {lead.lastMessage}
          </p>
        )}
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-[220px_1fr_auto]">
        <select
          className="h-12 rounded-lg border border-slate-800 bg-slate-950 px-4 text-white outline-none"
          onChange={event => setStatus(event.target.value)}
          value={status}
        >
          {STATUS_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <input
          className="h-12 rounded-lg border border-slate-800 bg-slate-950 px-4 text-white outline-none"
          onChange={event => setNotes(event.target.value)}
          placeholder="Observacao interna. Ex: retornar hoje as 16h."
          value={notes}
        />

        <button
          className="h-12 rounded-lg bg-blue-600 px-5 font-semibold text-white disabled:opacity-60"
          disabled={saving}
          onClick={save}
          type="button"
        >
          {saving ? 'Salvando...' : 'Salvar'}
        </button>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Criado em {formatDate(lead.createdAt)}
      </p>
    </article>
  )
}

export default function CrmLeadsPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [leads, setLeads] = useState([])
  const [summary, setSummary] = useState({})
  const [filter, setFilter] = useState('todos')

  async function loadLeads() {
    const token = readAuthToken()

    if (!token) {
      window.location.href = '/login'
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch(`${API}/crm/leads`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (response.status === 401) {
        window.location.href = '/login'
        return
      }

      const data = await readJson(response)

      if (!response.ok || data.success === false) {
        throw new Error(data.error || 'Erro ao carregar leads.')
      }

      setLeads(data.leads || [])
      setSummary(data.summary || {})
    } catch (caught) {
      setError(caught.message || 'Erro ao carregar leads.')
    } finally {
      setLoading(false)
    }
  }

  async function saveLead(leadId, payload) {
    const token = readAuthToken()

    const response = await fetch(`${API}/crm/leads/${leadId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    const data = await readJson(response)

    if (!response.ok || data.success === false) {
      alert(data.error || 'Erro ao salvar lead.')
      return
    }

    await loadLeads()
  }

  useEffect(() => {
    loadLeads()
  }, [])

  const visibleLeads = useMemo(() => {
    if (filter === 'todos') {
      return leads
    }

    return leads.filter(lead => lead.bucket === filter || lead.status === filter)
  }, [filter, leads])

  return (
    <main className="min-h-screen bg-[#050917] px-6 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <nav className="flex flex-wrap gap-3">
          <Link className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm" href="/">
            Inicio
          </Link>
          <Link className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm" href="/workforce">
            Area do cliente
          </Link>
          <Link className="rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold" href="/hire?new=1">
            Criar com Maya
          </Link>
          <button className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm" onClick={logout} type="button">
            Sair
          </button>
        </nav>

        <header className="mt-10">
          <p className="text-blue-400">Maestro CRM</p>
          <h1 className="mt-2 text-5xl font-bold tracking-normal">Leads capturados</h1>
          <p className="mt-4 max-w-2xl text-slate-300">
            Acompanhe pessoas interessadas, contatos coletados, preferencias e proximas acoes comerciais.
          </p>
        </header>

        {error && (
          <div className="mt-8 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-red-100">
            {error}
          </div>
        )}

        <section className="mt-8 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <MetricCard label="Total" value={summary.total || 0} />
          <MetricCard label="Novos" value={summary.novo || 0} />
          <MetricCard label="Agendados" value={summary.agendado || 0} />
          <MetricCard label="Incompletos" value={summary.incompleto || 0} />
          <MetricCard label="Humano" value={summary.precisa_humano || 0} />
          <MetricCard label="Finalizados" value={summary.finalizado || 0} />
        </section>

        <div className="mt-8 flex flex-wrap gap-2">
          {[
            ['todos', 'Todos'],
            ['novo', 'Novos'],
            ['agendado', 'Agendados'],
            ['incompleto', 'Incompletos'],
            ['precisa_humano', 'Precisa humano'],
            ['finalizado', 'Finalizados']
          ].map(([value, label]) => (
            <button
              className={`rounded-lg px-4 py-3 text-sm ${
                filter === value
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-slate-300'
              }`}
              key={value}
              onClick={() => setFilter(value)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        <section className="mt-8 space-y-4">
          {loading && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-8 text-slate-300">
              Carregando leads...
            </div>
          )}

          {!loading && visibleLeads.length === 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-8">
              <h2 className="text-2xl font-semibold">Nenhum lead nesta visao</h2>
              <p className="mt-2 text-slate-400">
                Quando os funcionarios digitais capturarem contato, interesse ou agendamento, eles aparecem aqui.
              </p>
            </div>
          )}

          {!loading && visibleLeads.map(lead => (
            <LeadCard key={`${lead.id}-${lead.updatedAt || ''}`} lead={lead} onSave={saveLead} />
          ))}
        </section>
      </div>
    </main>
  )
}
