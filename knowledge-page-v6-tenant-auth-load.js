'use client'

import {
  useEffect,
  useMemo,
  useState
} from 'react'

import Link from 'next/link'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function field(value) {
  return value || ''
}

function getToken() {
  if (typeof window === 'undefined') {
    return ''
  }

  return (
    window.localStorage.getItem('maestroToken') ||
    window.localStorage.getItem('maestro_token') ||
    ''
  )
}

function getLoggedUser() {
  if (typeof window === 'undefined') {
    return null
  }

  const raw =
    window.localStorage.getItem('maestroUser') ||
    window.localStorage.getItem('maestro_user')

  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function authHeaders(extra = {}) {
  const token =
    getToken()

  if (!token) {
    return extra
  }

  return {
    ...extra,
    Authorization:
      `Bearer ${token}`
  }
}

function toText(value) {
  if (!value) {
    return ''
  }

  if (typeof value === 'string') {
    return value
  }

  if (Array.isArray(value)) {
    return value
      .map((item, index) => {
        if (!item || typeof item !== 'object') {
          return String(item || '').trim()
        }

        const name =
          item.name ||
          item.title ||
          item.procedimento ||
          item.product ||
          item.service ||
          `Item ${index + 1}`

        const price =
          item.price ||
          item.preco ||
          item.value ||
          item.valor ||
          item.priceRange ||
          item.faixaPreco ||
          item.faixa_de_preco ||
          ''

        const duration =
          item.duration ||
          item.duracao ||
          item.time ||
          ''

        const description =
          item.description ||
          item.descricao ||
          item.details ||
          item.detalhes ||
          ''

        const promotion =
          item.promotion ||
          item.promocao ||
          item.promocaoComum ||
          ''

        return [
          `${index + 1}. ${name}`,
          price ? `Preco: ${price}` : '',
          duration ? `Duracao: ${duration}` : '',
          description ? `Descricao: ${description}` : '',
          promotion ? `Promocao: ${promotion}` : ''
        ]
          .filter(Boolean)
          .join(' | ')
      })
      .filter(Boolean)
      .join('\n')
  }

  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2)
  }

  return String(value || '')
}

function normalizeEmployee(agentRecord, employeeRecord) {
  const source =
    employeeRecord ||
    agentRecord ||
    {}

  const profile =
    employeeRecord?.profile ||
    agentRecord?.profile ||
    source.profile ||
    {}

  const personality =
    employeeRecord?.personality ||
    agentRecord?.personality ||
    source.personality ||
    {}

  const knowledgeBase =
    employeeRecord?.knowledgeBase ||
    agentRecord?.knowledgeBase ||
    source.knowledgeBase ||
    {}

  const company =
    source.company ||
    agentRecord?.company ||
    employeeRecord?.company ||
    {}

  const assembledInformation =
    [
      toText(knowledgeBase.information),
      toText(source.operation),
      toText(source.rules)
    ]
      .filter(Boolean)
      .join('\n\n')

  return {
    ...source,
    id:
      source.id ||
      agentRecord?.id ||
      employeeRecord?.id,
    name:
      field(source.name || profile.agentName),
    role:
      field(source.role || profile.role),
    objective:
      field(source.objective || profile.objective),
    profile: {
      ...profile,
      companyName:
        field(
          profile.companyName ||
          source.businessName ||
          source.companyName ||
          company.name
        ),
      segment:
        field(
          profile.segment ||
          source.segment ||
          company.segment
        ),
      description:
        field(
          profile.description ||
          source.description ||
          source.prompt
        )
    },
    personality: {
      ...personality,
      style:
        field(personality.style || source.personalityStyle),
      behavior:
        field(personality.behavior || source.personalityBehavior),
      customInstructions:
        field(
          personality.customInstructions ||
          source.customInstructions ||
          source.rules
        )
    },
    knowledgeBase: {
      ...knowledgeBase,
      products:
        toText(
          knowledgeBase.products ||
          source.products ||
          source.services
        ),
      faq:
        toText(
          knowledgeBase.faq ||
          source.faq
        ),
      information:
        stripTechnicalDna(assembledInformation),
      links:
        toText(
          knowledgeBase.links ||
          source.links ||
          source.sources
        )
    }
  }
}

function appendBlock(current, block) {
  const cleanBlock =
    String(block || '').trim()

  if (!cleanBlock) {
    return current || ''
  }

  return [
    String(current || '').trim(),
    cleanBlock
  ]
    .filter(Boolean)
    .join('\n\n')
}

function stripTechnicalDna(value) {
  return String(value || '')
    .replace(
      /\n*DNA completo:\s*\n\{[\s\S]*$/i,
      ''
    )
    .trim()
}

async function readJsonSafe(response) {
  const text =
    await response.text()

  if (!text) {
    return {}
  }

  try {
    return JSON.parse(text)
  } catch {
    return {
      success: false,
      error:
        text.slice(0, 500)
    }
  }
}

async function requestSaveAgent({
  agentId,
  agentForm
}) {
  const attempts =
    [
      {
        method:
          'POST',
        url:
          `${API}/employee/${agentId}/update`
      },
      {
        method:
          'PATCH',
        url:
          `${API}/employee/${agentId}`
      },
      {
        method:
          'PUT',
        url:
          `${API}/employee/${agentId}`
      },
      {
        method:
          'PATCH',
        url:
          `${API}/agents/${agentId}`
      },
      {
        method:
          'PUT',
        url:
          `${API}/agents/${agentId}`
      }
    ]

  let lastError =
    ''

  for (const attempt of attempts) {
    try {
      const response =
        await fetch(
          attempt.url,
          {
            method:
              attempt.method,
            headers: authHeaders({
              'Content-Type':
                'application/json'
            }),
            body:
              JSON.stringify(agentForm)
          }
        )

      const result =
        await readJsonSafe(response)

      if (
        response.ok &&
        result.success !== false
      ) {
        return {
          success: true,
          result
        }
      }

      lastError =
        `${attempt.method}: ${result.error || response.statusText || response.status}`
    } catch (error) {
      lastError =
        `${attempt.method}: ${error.message}`
    }
  }

  return {
    success: false,
    error:
      lastError || 'Erro ao salvar dados do agente.'
  }
}

export default function KnowledgePage() {
  const [agentId, setAgentId] =
    useState(null)

  const [agent, setAgent] =
    useState(null)

  const [agentForm, setAgentForm] =
    useState({
      name: '',
      role: '',
      objective: '',
      companyName: '',
      segment: '',
      description: '',
      personalityStyle: '',
      personalityBehavior: '',
      customInstructions: ''
    })

  const [knowledge, setKnowledge] =
    useState({
      products: '',
      faq: '',
      information: '',
      links: ''
    })

  const [loading, setLoading] =
    useState(true)

  const [savingAgent, setSavingAgent] =
    useState(false)

  const [savingKnowledge, setSavingKnowledge] =
    useState(false)

  const [uploading, setUploading] =
    useState('')

  const [message, setMessage] =
    useState('')

  useEffect(() => {
    const params =
      new URLSearchParams(
        window.location.search
      )

    setAgentId(
      params.get('agentId')
    )
  }, [])

  useEffect(() => {
    if (agentId) {
      loadData()
    }
  }, [agentId])

  const readiness =
    useMemo(() => {
      const checks = [
        {
          label:
            'Produtos ou servicos cadastrados',
          ok:
            knowledge.products.trim().length > 10
        },
        {
          label:
            'Perguntas frequentes ou orientacoes comerciais',
          ok:
            knowledge.faq.trim().length > 10
        },
        {
          label:
            'Dias e horarios de atendimento',
          ok:
            /dia|segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo|horario|horário|\d{1,2}h|\d{1,2}:\d{2}/i.test(knowledge.information)
        },
        {
          label:
            'Formas de pagamento',
          ok:
            /pix|cartao|cartão|credito|crédito|debito|débito|boleto|dinheiro|parcel/i.test(knowledge.information)
        },
        {
          label:
            'Regras de transferencia para humano',
          ok:
            /humano|atendente|transfer|reclamacao|reclamação|agenda indisponivel|fora da base/i.test(knowledge.information)
        }
      ]

      return checks
    }, [
      knowledge
    ])

  async function loadData() {
    try {
      setLoading(true)
      setMessage('')

      const token =
        getToken()

      if (!token) {
        window.location.href = '/login'
        return
      }

      const loggedUser =
        getLoggedUser()

      let agentRecord =
        null

      let employeeRecord =
        null

      const agentResponse =
        await fetch(
          `${API}/agents/${agentId}`,
          {
            cache: 'no-store',
            headers:
              authHeaders()
          }
        )

      const agentResult =
        await readJsonSafe(agentResponse)

      if (
        agentResponse.status === 401 ||
        agentResponse.status === 403
      ) {
        window.location.href = '/login'
        return
      }

      if (
        agentResponse.ok &&
        agentResult?.success !== false
      ) {
        const rawAgent =
          agentResult.agent ||
          agentResult.data ||
          agentResult

        agentRecord =
          Array.isArray(rawAgent)
            ? rawAgent.find(item => String(item.id) === String(agentId))
            : rawAgent
      }

      const employeeResponse =
        await fetch(
          `${API}/employee/${agentId}`,
          {
            cache: 'no-store',
            headers:
              authHeaders()
          }
        )

      const employee =
        await readJsonSafe(employeeResponse)

      if (
        employeeResponse.ok &&
        employee?.success !== false
      ) {
        employeeRecord =
          employee.employee ||
          employee.agent ||
          employee.data ||
          employee
      }

      const normalized =
        normalizeEmployee(
          agentRecord,
          employeeRecord
        )

      if (!normalized?.id) {
        setMessage(
          'Funcionario nao encontrado neste ambiente.'
        )
        return
      }

      const currentCompanyId =
        Number(
          loggedUser?.companyId ||
          loggedUser?.company?.id ||
          0
        )

      const agentCompanyId =
        Number(
          normalized.companyId ||
          normalized.company?.id ||
          agentRecord?.companyId ||
          employeeRecord?.companyId ||
          0
        )

      if (
        currentCompanyId &&
        agentCompanyId &&
        currentCompanyId !== agentCompanyId
      ) {
        setMessage(
          'Funcionario nao pertence a este ambiente.'
        )
        return
      }

      setAgent(normalized)

      setAgentForm({
        name:
          field(normalized.name),
        role:
          field(normalized.role),
        objective:
          field(normalized.objective),
        companyName:
          field(normalized.profile?.companyName),
        segment:
          field(normalized.profile?.segment),
        description:
          field(normalized.profile?.description),
        personalityStyle:
          field(normalized.personality?.style),
        personalityBehavior:
          field(normalized.personality?.behavior),
        customInstructions:
          field(normalized.personality?.customInstructions)
      })

      setKnowledge({
        products:
          field(normalized.knowledgeBase?.products),
        faq:
          field(normalized.knowledgeBase?.faq),
        information:
          stripTechnicalDna(normalized.knowledgeBase?.information),
        links:
          field(normalized.knowledgeBase?.links)
      })
    } catch (error) {
      console.error(error)
      setMessage(
        'Erro ao carregar dados do funcionario.'
      )
    } finally {
      setLoading(false)
    }
  }

  function updateAgentForm(fieldName, value) {
    setAgentForm(prev => ({
      ...prev,
      [fieldName]:
        value
    }))
  }

  function updateKnowledge(fieldName, value) {
    setKnowledge(prev => ({
      ...prev,
      [fieldName]:
        value
    }))
  }

  async function saveAgent() {
    setMessage('')

    if (!agentId) {
      setMessage(
        'AgentId nao informado.'
      )
      return
    }

    try {
      setSavingAgent(true)

      const saveResult =
        await requestSaveAgent({
          agentId,
          agentForm
        })

      if (!saveResult.success) {
        setMessage(
          saveResult.error ||
          'Erro ao salvar dados do agente.'
        )
        return
      }

      setMessage(
        'Dados do agente salvos com sucesso.'
      )

      await loadData()
    } catch (error) {
      console.error(error)
      setMessage(
        'Erro ao salvar dados do agente.'
      )
    } finally {
      setSavingAgent(false)
    }
  }

  async function saveKnowledge() {
    setMessage('')

    if (!agentId) {
      setMessage(
        'AgentId nao informado.'
      )
      return
    }

    try {
      setSavingKnowledge(true)

      const response =
        await fetch(
          `${API}/knowledge/${agentId}`,
          {
            method: 'POST',
            headers: authHeaders({
              'Content-Type':
                'application/json'
            }),
            body:
              JSON.stringify({
                ...knowledge,
                information:
                  stripTechnicalDna(knowledge.information)
              })
          }
        )

      const result =
        await readJsonSafe(response)

      if (
        !response.ok ||
        result.success === false
      ) {
        setMessage(
          result.error ||
          'Erro ao salvar conhecimento.'
        )
        return
      }

      setMessage(
        'Conhecimento atualizado. Teste o funcionario novamente.'
      )

      await loadData()
    } catch (error) {
      console.error(error)
      setMessage(
        'Erro ao salvar conhecimento.'
      )
    } finally {
      setSavingKnowledge(false)
    }
  }

  async function handleFileUpload(event, targetField) {
    const file =
      event.target.files?.[0]

    if (!file) {
      return
    }

    try {
      setUploading(targetField)
      setMessage('')

      const formData =
        new FormData()

      formData.append(
        'file',
        file
      )

      const response =
        await fetch(
          `${API}/knowledge/extract-file`,
          {
            method: 'POST',
            headers:
              authHeaders(),
            body:
              formData
          }
        )

      const result =
        await readJsonSafe(response)

      if (!response.ok || !result.success) {
        setMessage(
          result.error ||
          'Nao consegui ler o arquivo.'
        )
        return
      }

      const block =
        [
          `Arquivo anexado: ${result.fileName}`,
          result.extractedText
        ].join('\n')

      setKnowledge(prev => ({
        ...prev,
        [targetField]:
          appendBlock(
            prev[targetField],
            block
          )
      }))

      setMessage(
        'Arquivo lido e adicionado. Revise o texto e clique em Salvar conhecimento.'
      )
    } catch (error) {
      console.error(error)
      setMessage(
        'Erro ao enviar arquivo.'
      )
    } finally {
      setUploading('')
      event.target.value = ''
    }
  }

  async function deleteAgent() {
    if (!agentId) {
      return
    }

    const confirmed =
      window.confirm(
        'Desativar este funcionario digital? Ele ficara inativo, mas conversas, leads e conhecimento serao preservados.'
      )

    if (!confirmed) {
      return
    }

    try {
      setMessage('')

      const response =
        await fetch(
          `${API}/employee/${agentId}`,
          {
            method: 'DELETE',
            headers:
              authHeaders()
          }
        )

      const result =
        await readJsonSafe(response)

      if (!response.ok || !result.success) {
        setMessage(
          result.error ||
          'Erro ao desativar funcionario.'
        )
        return
      }

      window.location.href = '/workforce'
    } catch (error) {
      console.error(error)
      setMessage(
        'Erro ao desativar funcionario.'
      )
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#020617] text-white p-8">
        Carregando treinamento...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <nav className="mb-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
          >
            Inicio
          </Link>

          <Link
            href="/workforce"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10"
          >
            Area do cliente
          </Link>

          <Link
            href={agentId ? `/agent-dashboard?id=${agentId}` : '/workforce'}
            className="rounded-xl border border-emerald-500/30 bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500"
          >
            Painel do agente
          </Link>

          <Link
            href={agentId ? `/employee-test/${agentId}` : '/workforce'}
            className="rounded-xl border border-blue-500/30 bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-500"
          >
            Testar funcionario
          </Link>
        </nav>

        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-blue-400">
              Maestro Knowledge Center
            </p>

            <h1 className="mt-2 text-4xl font-bold md:text-5xl">
              Editar funcionario digital
            </h1>

            <p className="mt-4 max-w-3xl text-gray-400">
              Altere dados do agente, precos, horarios, regras e catalogos sem precisar recriar tudo pela Maya.
            </p>
          </div>

          <button
            onClick={deleteAgent}
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-3 font-semibold text-red-200 hover:bg-red-500/20"
          >
            Desativar agente
          </button>
        </div>

        {message && (
          <div className="mb-6 rounded-2xl border border-white/10 bg-white/10 p-4 text-gray-100">
            {message}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-2xl font-bold">
                Dados do agente
              </h2>

              <p className="mt-2 text-sm text-gray-400">
                Estes campos sao a fonte principal do agente. O DNA tecnico antigo fica oculto para nao conflitar com as edicoes atuais.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <input
                  value={agentForm.name}
                  onChange={(event) =>
                    updateAgentForm('name', event.target.value)
                  }
                  placeholder="Nome do agente"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />

                <input
                  value={agentForm.role}
                  onChange={(event) =>
                    updateAgentForm('role', event.target.value)
                  }
                  placeholder="Cargo ou funcao"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />

                <input
                  value={agentForm.companyName}
                  onChange={(event) =>
                    updateAgentForm('companyName', event.target.value)
                  }
                  placeholder="Nome da empresa"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />

                <input
                  value={agentForm.segment}
                  onChange={(event) =>
                    updateAgentForm('segment', event.target.value)
                  }
                  placeholder="Segmento"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />

                <input
                  value={agentForm.personalityStyle}
                  onChange={(event) =>
                    updateAgentForm('personalityStyle', event.target.value)
                  }
                  placeholder="Personalidade. Ex: Consultivo"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />

                <input
                  value={agentForm.objective}
                  onChange={(event) =>
                    updateAgentForm('objective', event.target.value)
                  }
                  placeholder="Objetivo do agente"
                  className="rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
                />
              </div>

              <textarea
                value={agentForm.description}
                onChange={(event) =>
                  updateAgentForm('description', event.target.value)
                }
                placeholder="Descricao da empresa e do contexto do atendimento."
                className="mt-4 min-h-28 w-full rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
              />

              <textarea
                value={agentForm.customInstructions}
                onChange={(event) =>
                  updateAgentForm('customInstructions', event.target.value)
                }
                placeholder="Instrucoes especiais de comportamento do agente."
                className="mt-4 min-h-28 w-full rounded-xl border border-white/10 bg-[#020617] px-4 py-3 outline-none"
              />

              <button
                onClick={saveAgent}
                disabled={savingAgent}
                className="mt-5 rounded-xl bg-emerald-600 px-5 py-3 font-semibold hover:bg-emerald-500 disabled:opacity-60"
              >
                {savingAgent ? 'Salvando...' : 'Salvar dados do agente'}
              </button>
            </div>

            <EditorBlock
              title="Produtos, servicos, precos e catalogos"
              description="Edite aqui precos, descricoes, duracao, promocoes e observacoes. Voce tambem pode anexar um novo Excel, CSV, TXT ou PDF."
              value={knowledge.products}
              onChange={(value) =>
                updateKnowledge('products', value)
              }
              uploadLabel={
                uploading === 'products'
                  ? 'Lendo arquivo...'
                  : 'Anexar catalogo'
              }
              onUpload={(event) =>
                handleFileUpload(event, 'products')
              }
            />

            <EditorBlock
              title="Perguntas frequentes"
              description="Cadastre perguntas e respostas reais. Use este campo para respostas fechadas que o agente deve priorizar."
              value={knowledge.faq}
              onChange={(value) =>
                updateKnowledge('faq', value)
              }
              uploadLabel={
                uploading === 'faq'
                  ? 'Lendo arquivo...'
                  : 'Anexar FAQ'
              }
              onUpload={(event) =>
                handleFileUpload(event, 'faq')
              }
            />

            <EditorBlock
              title="Operacao, horarios, pagamento e regras"
              description="Altere dias, horarios, formas de pagamento, regras de agenda, regioes atendidas e transferencia para humano."
              value={knowledge.information}
              onChange={(value) =>
                updateKnowledge('information', value)
              }
              uploadLabel={
                uploading === 'information'
                  ? 'Lendo arquivo...'
                  : 'Anexar regras'
              }
              onUpload={(event) =>
                handleFileUpload(event, 'information')
              }
            />

            <EditorBlock
              title="Links e fontes"
              description="Inclua site, catalogo, Instagram, documentos de referencia ou observacoes sobre fontes."
              value={knowledge.links}
              onChange={(value) =>
                updateKnowledge('links', value)
              }
              uploadLabel={
                uploading === 'links'
                  ? 'Lendo arquivo...'
                  : 'Anexar fonte'
              }
              onUpload={(event) =>
                handleFileUpload(event, 'links')
              }
            />
          </section>

          <aside className="h-fit rounded-3xl border border-white/10 bg-white/5 p-6 lg:sticky lg:top-6">
            <h2 className="text-2xl font-bold">
              Pronto para testar?
            </h2>

            <p className="mt-3 text-gray-400">
              Estes pontos ajudam o funcionario a atender melhor.
            </p>

            <div className="mt-6 space-y-3">
              {readiness.map(item => (
                <div
                  key={item.label}
                  className={`rounded-2xl border p-4 ${
                    item.ok
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                  }`}
                >
                  {item.ok ? 'OK: ' : 'Pendente: '}
                  {item.label}
                </div>
              ))}
            </div>

            <button
              onClick={saveKnowledge}
              disabled={savingKnowledge}
              className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-4 font-bold hover:bg-blue-500 disabled:opacity-60"
            >
              {savingKnowledge ? 'Salvando...' : 'Salvar conhecimento'}
            </button>

            <Link
              href={agentId ? `/employee-test/${agentId}` : '/workforce'}
              className="mt-3 block rounded-xl bg-emerald-600 px-5 py-4 text-center font-bold hover:bg-emerald-500"
            >
              Testar funcionario
            </Link>

            <Link
              href="/workforce"
              className="mt-3 block rounded-xl bg-white/10 px-5 py-4 text-center font-semibold hover:bg-white/15"
            >
              Voltar para workforce
            </Link>
          </aside>
        </div>
      </div>
    </main>
  )
}

function EditorBlock({
  title,
  description,
  value,
  onChange,
  uploadLabel,
  onUpload
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            {title}
          </h2>

          <p className="mt-2 max-w-2xl text-sm text-gray-400">
            {description}
          </p>
        </div>

        <label className="cursor-pointer rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/15">
          {uploadLabel}
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.txt,.md,.pdf"
            onChange={onUpload}
            className="hidden"
          />
        </label>
      </div>

      <textarea
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder="Edite o conteudo treinado aqui."
        className="mt-5 min-h-[260px] w-full rounded-2xl border border-white/10 bg-[#020617] px-4 py-4 leading-relaxed outline-none"
      />
    </div>
  )
}
