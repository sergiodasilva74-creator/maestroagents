'use client'

import {
  useState
} from 'react'

import Link from 'next/link'
import {
  useRouter
} from 'next/navigation'

import {
  registerCompany
} from '../lib/auth'

export default function RegisterPage() {
  const router =
    useRouter()

  const [form, setForm] =
    useState({
      companyName: '',
      segment: '',
      name: '',
      email: '',
      password: ''
    })

  const [loading, setLoading] =
    useState(false)

  const [error, setError] =
    useState('')

  function updateField(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await registerCompany(form)
      router.push('/workforce')
    } catch (err) {
      setError(
        err?.message ||
          'Nao foi possivel criar a conta.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#020617] px-5 py-8 text-white">
      <div className="mx-auto max-w-5xl">
        <nav className="mb-10 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-white/5 px-5 py-3"
          >
            Inicio
          </Link>

          <Link
            href="/login"
            className="rounded-xl border border-white/10 bg-white/5 px-5 py-3"
          >
            Login
          </Link>
        </nav>

        <section className="rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 md:p-8">
          <p className="text-sm font-semibold text-blue-400">
            Nova empresa
          </p>

          <h1 className="mt-3 text-4xl font-black md:text-5xl">
            Criar acesso ao Maestro Agents
          </h1>

          <p className="mt-4 max-w-2xl text-gray-300">
            Cada empresa tera seu proprio ambiente, agentes, conversas, leads e base de conhecimento.
          </p>

          {error ? (
            <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-200">
              {error}
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="mt-8 grid gap-4 md:grid-cols-2"
          >
            <label className="block">
              <span className="text-sm text-gray-300">
                Nome da empresa
              </span>
              <input
                value={form.companyName}
                onChange={event =>
                  updateField('companyName', event.target.value)
                }
                required
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block">
              <span className="text-sm text-gray-300">
                Segmento
              </span>
              <input
                value={form.segment}
                onChange={event =>
                  updateField('segment', event.target.value)
                }
                required
                placeholder="Ex: Saude e Beleza"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block">
              <span className="text-sm text-gray-300">
                Seu nome
              </span>
              <input
                value={form.name}
                onChange={event =>
                  updateField('name', event.target.value)
                }
                required
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block">
              <span className="text-sm text-gray-300">
                E-mail
              </span>
              <input
                value={form.email}
                onChange={event =>
                  updateField('email', event.target.value)
                }
                type="email"
                required
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block md:col-span-2">
              <span className="text-sm text-gray-300">
                Senha
              </span>
              <input
                value={form.password}
                onChange={event =>
                  updateField('password', event.target.value)
                }
                type="password"
                minLength={6}
                required
                className="mt-2 w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 outline-none focus:border-blue-500"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 rounded-2xl bg-blue-600 px-6 py-4 font-bold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2"
            >
              {loading
                ? 'Criando...'
                : 'Criar minha area'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}

