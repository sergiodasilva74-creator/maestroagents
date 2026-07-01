'use client'

import {
  useState
} from 'react'

import Link from 'next/link'
import {
  useRouter
} from 'next/navigation'

import {
  login
} from '../lib/auth'

export default function LoginPage() {
  const router =
    useRouter()

  const [email, setEmail] =
    useState('cliente-teste@maestroagents.com')

  const [password, setPassword] =
    useState('123456')

  const [loading, setLoading] =
    useState(false)

  const [error, setError] =
    useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await login(email, password)
      router.push('/workforce')
    } catch (err) {
      setError(
        err?.message ||
          'Nao foi possivel entrar.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#020617] px-5 py-8 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full gap-8 lg:grid-cols-[1fr_0.86fr]">
          <section className="flex flex-col justify-center">
            <Link
              href="/"
              className="mb-10 inline-flex w-fit items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-black">
                M
              </span>
              <span className="font-bold">
                Maestro Agents
              </span>
            </Link>

            <p className="text-sm font-semibold text-blue-400">
              Area do cliente
            </p>

            <h1 className="mt-4 max-w-2xl text-5xl font-black leading-tight md:text-6xl">
              Entre para gerenciar seus funcionarios digitais.
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-300">
              Acesse sua equipe, treine agentes, acompanhe leads e continue os testes sem perder historico.
            </p>
          </section>

          <section className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 shadow-2xl shadow-blue-950/20">
            <h2 className="text-3xl font-black">
              Login
            </h2>

            <p className="mt-2 text-gray-400">
              Use o acesso da empresa.
            </p>

            {error ? (
              <div className="mt-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-200">
                {error}
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className="mt-7 space-y-4"
            >
              <label className="block">
                <span className="text-sm text-gray-300">
                  E-mail
                </span>
                <input
                  value={email}
                  onChange={event =>
                    setEmail(event.target.value)
                  }
                  type="email"
                  required
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
                />
              </label>

              <label className="block">
                <span className="text-sm text-gray-300">
                  Senha
                </span>
                <input
                  value={password}
                  onChange={event =>
                    setPassword(event.target.value)
                  }
                  type="password"
                  required
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
                />
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-blue-600 px-6 py-4 font-bold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? 'Entrando...'
                  : 'Entrar'}
              </button>
            </form>

            <div className="mt-6 rounded-2xl bg-white/[0.04] p-4 text-sm text-gray-300">
              Ainda nao tem empresa cadastrada?{' '}
              <Link
                href="/register"
                className="font-bold text-blue-300 hover:text-blue-200"
              >
                Criar conta
              </Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

