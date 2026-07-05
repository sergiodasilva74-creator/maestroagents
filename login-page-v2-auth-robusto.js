'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function clearSession() {
  localStorage.removeItem('maestroToken')
  localStorage.removeItem('maestroUser')
  localStorage.removeItem('maestroCompany')
  localStorage.removeItem('maestro_token')
  localStorage.removeItem('maestro_user')
  localStorage.removeItem('currentAgentId')
  localStorage.removeItem('maestroTenantAgentIds')
  localStorage.removeItem('maestroMayaHireState')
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
      message: text
    }
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    clearSession()
  }, [])

  async function handleLogin(event) {
    event.preventDefault()

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail || !password) {
      setError('Informe e-mail e senha para entrar.')
      return
    }

    setLoading(true)
    setError('')
    clearSession()

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: cleanEmail,
          password
        })
      })

      const data = await readJsonSafe(response)

      if (!response.ok || !data?.token) {
        const message =
          data?.error ||
          data?.message ||
          (response.status === 401
            ? 'Senha invalida ou usuario nao encontrado.'
            : `Erro ao entrar. Codigo ${response.status}.`)

        setError(message)
        return
      }

      localStorage.setItem('maestroToken', data.token)
      localStorage.setItem('maestroUser', JSON.stringify(data.user || {}))

      if (data.user?.company) {
        localStorage.setItem(
          'maestroCompany',
          JSON.stringify(data.user.company)
        )
      }

      window.location.href = '/workforce'
    } catch (err) {
      console.error(err)
      setError(
        'Nao foi possivel conectar com a API. Verifique se o backend esta online e tente novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#030712] text-white">
      <section className="mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 items-center gap-12 px-6 py-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-10">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-2xl border border-white/12 bg-white/6 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-black">
              M
            </span>
            <span>Maestro Agents</span>
          </Link>

          <div className="space-y-6">
            <p className="text-sm font-semibold text-blue-400">
              Area do cliente
            </p>

            <h1 className="max-w-2xl text-5xl font-black leading-[1.08] tracking-normal text-white md:text-6xl">
              Entre para gerenciar seus funcionarios digitais.
            </h1>

            <p className="max-w-xl text-lg leading-8 text-slate-300">
              Acesse sua equipe, treine agentes, acompanhe leads e continue os
              testes sem perder historico.
            </p>
          </div>
        </div>

        <div className="rounded-[28px] border border-white/12 bg-white/[0.055] p-6 shadow-2xl shadow-black/30 md:p-8">
          <div className="mb-7">
            <h2 className="text-3xl font-black text-white">Login</h2>
            <p className="mt-2 text-sm text-slate-400">
              Use o acesso da empresa.
            </p>
          </div>

          {error ? (
            <div className="mb-6 rounded-2xl border border-rose-500/45 bg-rose-950/45 px-4 py-4 text-sm text-rose-100">
              {error}
            </div>
          ) : null}

          <form onSubmit={handleLogin} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-14 w-full rounded-2xl border border-white/10 bg-[#020817] px-4 text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500"
                placeholder="cliente@empresa.com"
                autoComplete="email"
                required
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Senha</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-14 w-full rounded-2xl border border-white/10 bg-[#020817] px-4 text-white outline-none transition placeholder:text-slate-600 focus:border-blue-500"
                placeholder="Sua senha"
                autoComplete="current-password"
                required
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="h-14 w-full rounded-2xl bg-blue-600 px-6 font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <div className="mt-5 rounded-2xl bg-white/6 px-4 py-4 text-sm text-slate-300">
            Ainda nao tem empresa cadastrada?{' '}
            <Link href="/register" className="font-bold text-blue-300">
              Criar conta
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
