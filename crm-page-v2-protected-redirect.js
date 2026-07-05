'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

export default function CRMRedirectPage() {
  const [message, setMessage] = useState('Verificando acesso...')

  useEffect(() => {
    const token = localStorage.getItem('maestroToken')

    if (!token) {
      setMessage('Redirecionando para o login...')
      window.location.replace('/login')
      return
    }

    setMessage('Abrindo CRM da empresa...')
    window.location.replace('/crm/leads')
  }, [])

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#030712] px-6 text-white">
      <div className="w-full max-w-xl rounded-[28px] border border-white/12 bg-white/[0.055] p-8 text-center shadow-2xl shadow-black/30">
        <p className="text-sm font-semibold text-blue-400">Maestro CRM</p>
        <h1 className="mt-3 text-3xl font-black">Area protegida</h1>
        <p className="mt-4 text-slate-300">{message}</p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="rounded-2xl border border-white/12 bg-white/8 px-5 py-3 text-sm font-semibold text-white hover:bg-white/12"
          >
            Ir para login
          </Link>

          <Link
            href="/workforce"
            className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Area do cliente
          </Link>
        </div>
      </div>
    </main>
  )
}
