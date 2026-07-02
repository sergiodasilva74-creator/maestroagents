'use client'

import {
  useEffect,
  useState
} from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

const STORAGE_KEY =
  'maestroMayaHireState'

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

function getAuthUser() {
  if (typeof window === 'undefined') {
    return null
  }

  const candidates = [
    'maestroAuthUser',
    'maestroUser',
    'user'
  ]

  for (const key of candidates) {
    try {
      const value =
        localStorage.getItem(key)

      if (value) {
        return JSON.parse(value)
      }
    } catch {}
  }

  return null
}

function getCompanyId() {
  const user =
    getAuthUser()

  return (
    user?.companyId ||
    user?.company?.id ||
    null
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
      success:
        false,
      error:
        text.slice(0, 500)
    }
  }
}

function shouldStartNewFlow() {
  if (typeof window === 'undefined') {
    return false
  }

  const params =
    new URLSearchParams(
      window.location.search
    )

  return params.get('new') === '1'
}

function clearMayaDraft() {
  if (typeof window === 'undefined') {
    return
  }

  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem('maestroEmployeeDNA')
  localStorage.removeItem('currentAgentId')
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

const QUICK_ACTION_GROUPS = [
  {
    id: 'channels',
    match:
      'Quais canais voces usam para atendimento',
    label:
      'Canais de atendimento',
    type:
      'multi',
    options: [
      'WhatsApp',
      'Instagram',
      'Telefone',
      'Site',
      'Email'
    ]
  },
  {
    id: 'objective',
    match:
      'Qual e o principal objetivo da empresa',
    label:
      'Objetivo principal',
    type:
      'multi',
    options: [
      'Vendas',
      'Atendimento',
      'Agendamento',
      'Suporte',
      'Cobranca',
      'Qualificacao de leads'
    ]
  },
  {
    id: 'mainChannel',
    match:
      'Qual canal gera mais contatos hoje',
    label:
      'Canais que mais geram contatos',
    type:
      'multi',
    options: [
      'WhatsApp',
      'Instagram',
      'Telefone',
      'Site',
      'Email'
    ]
  },
  {
    id: 'problem',
    match:
      'Qual e o maior problema operacional atualmente',
    label:
      'Problema operacional',
    type:
      'multi',
    options: [
      'Demora para responder',
      'Perda de leads',
      'Falta de equipe',
      'Preciso de mais bracos',
      'Quero automatizar atendimento',
      'Quero reduzir custos',
      'Muitos contatos repetidos',
      'Agendamento manual',
      'Cobrança manual',
      'Clientes sem retorno',
      'Nao tenho problema claro ainda'
    ]
  },
  {
    id: 'automation',
    match:
      'Qual atividade voce gostaria de automatizar primeiro',
    label:
      'Automatizar primeiro',
    type:
      'multi',
    options: [
      'Responder duvidas',
      'Agendar clientes',
      'Vender',
      'Qualificar leads',
      'Cobrar clientes',
      'Transferir para humano'
    ]
  },
  {
    id: 'personality',
    match:
      'Como',
    secondaryMatch:
      'deve atender',
    label:
      'Personalidade',
    type:
      'single',
    options: [
      'Consultivo',
      'Tecnico',
      'Premium',
      'Humanizado'
    ]
  },
  {
    id: 'tone',
    match:
      'Qual tom de voz deseja',
    label:
      'Tom de voz',
    type:
      'single',
    options: [
      'Profissional',
      'Formal',
      'Amigavel',
      'Executivo'
    ]
  },
  {
    id: 'review',
    match:
      'Digite SIM para continuar',
    label:
      'Revisao',
    type:
      'single',
    options: [
      'SIM',
      'EDITAR'
    ]
  },
  {
    id: 'handoff',
    match:
      'Quando este funcionario deve transferir para um humano',
    label:
      'Transferir para humano quando',
    type:
      'multi',
    options: [
      'Cliente pedir humano',
      'Duvida tecnica complexa',
      'Cliente pronto para comprar',
      'Reclamacao',
      'Financeiro',
      'Fora da base de conhecimento'
    ]
  },
  {
    id: 'rules',
    match:
      'Existe alguma regra importante que este funcionario deve seguir',
    label:
      'Regras obrigatorias',
    type:
      'multi',
    options: [
      'Nunca inventar preco',
      'Coletar telefone antes de cotacao',
      'Transferir duvidas tecnicas para humano',
      'Sempre registrar interesse do cliente',
      'Confirmar dados antes de agendar',
      'Nao prometer disponibilidade sem confirmar'
    ]
  }
]

function getLastMayaMessage(messages) {
  return [...messages]
    .reverse()
    .find(message =>
      message.sender === 'maya'
    )?.text || ''
}

function getQuickActionGroup(messages) {
  const lastMessage =
    getLastMayaMessage(messages)

  if (!lastMessage) {
    return null
  }

  const normalizedLastMessage =
    normalizeText(lastMessage)

  return QUICK_ACTION_GROUPS.find(group => {
    const hasMainMatch =
      normalizedLastMessage.includes(
        normalizeText(group.match)
      )

    const hasSecondaryMatch =
      group.secondaryMatch
        ? normalizedLastMessage.includes(
            normalizeText(group.secondaryMatch)
          )
        : true

    return hasMainMatch && hasSecondaryMatch
  }) || null
}

function getGuidedComposer(messages) {
  const lastMessage =
    getLastMayaMessage(messages)

  if (!lastMessage) {
    return null
  }

  const normalizedLastMessage =
    normalizeText(lastMessage)

  if (
    normalizedLastMessage.includes('informe uma lista real de produtos') ||
    normalizedLastMessage.includes('quais produtos ou servicos')
  ) {
    return {
      id: 'products',
      title:
        'Cadastre produtos ou servicos',
      description:
        'Adicione todos os itens antes de enviar para a Maya.'
    }
  }

  if (
    normalizedLastMessage.includes('quais duvidas os clientes mais fazem')
  ) {
    return {
      id: 'faq',
      title:
        'Cadastre perguntas frequentes',
      description:
        'Inclua perguntas e respostas. Envie somente quando a lista estiver pronta.'
    }
  }

  if (
    normalizedLastMessage.includes('existe alguma informacao obrigatoria') ||
    normalizedLastMessage.includes('horario de funcionamento')
  ) {
    return {
      id: 'mustKnow',
      title:
        'Dados obrigatorios do atendimento',
      description:
        'Preencha horarios, pagamento e regras basicas antes de continuar.'
    }
  }

  return null
}

function emptyProductRow() {
  return {
    name: '',
    price: '',
    description: '',
    duration: ''
  }
}

function emptyFaqRow() {
  return {
    question: '',
    answer: ''
  }
}

function createSessionId() {
  return `maya-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

function initialMessages() {
  return [
    {
      sender: 'maya',
      text:
        'Ola. Sou Maya, Diretora de RH Digital.\n\nVou ajudar voce a criar um funcionario digital treinado para sua empresa.\n\nQual e o nome da sua empresa?'
    }
  ]
}

function createInitialState() {
  return {
    sessionId:
      createSessionId(),
    messages:
      initialMessages(),
    workforce: {},
    createdAgentId:
      null
  }
}

function loadSavedState() {
  if (typeof window === 'undefined') {
    return createInitialState()
  }

  try {
    const saved =
      localStorage.getItem(STORAGE_KEY)

    if (!saved) {
      return createInitialState()
    }

    const parsed =
      JSON.parse(saved)

    return {
      sessionId:
        parsed.sessionId || createSessionId(),
      messages:
        parsed.messages?.length
          ? parsed.messages
          : initialMessages(),
      workforce:
        parsed.workforce || {},
      createdAgentId:
        parsed.createdAgentId || null
    }
  } catch {
    return createInitialState()
  }
}

function getCompanyPayload(dna, workforce) {
  const companyContext =
    dna?.companyContext || {}

  return {
    companyId:
      getCompanyId(),

    companyName:
      companyContext.companyName ||
      workforce.companyName ||
      getAuthUser()?.company?.name ||
      'Empresa',

    segment:
      companyContext.segment ||
      workforce.segment ||
      getAuthUser()?.company?.segment ||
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

  const [state, setState] =
    useState(createInitialState)

  const [ready, setReady] =
    useState(false)

  const [input, setInput] =
    useState('')

  const [loading, setLoading] =
    useState(false)

  const [creating, setCreating] =
    useState(false)

  const [selectedQuickActions, setSelectedQuickActions] =
    useState([])

  const [productRows, setProductRows] =
    useState([
      emptyProductRow()
    ])

  const [productSource, setProductSource] =
    useState({
      site: '',
      fileName: '',
      extractedText: '',
      uploadStatus: ''
    })

  const [faqRows, setFaqRows] =
    useState([
      emptyFaqRow()
    ])

  const [mustKnow, setMustKnow] =
    useState({
      days: '',
      hours: '',
      payment: '',
      areas: '',
      policies: ''
    })

  const currentMayaQuestion =
    getLastMayaMessage(state.messages)

  useEffect(() => {
    if (!getAuthToken()) {
      window.location.href = '/login'
      return
    }

    if (shouldStartNewFlow()) {
      clearMayaDraft()
      setState(createInitialState())
      setReady(true)
      return
    }

    setState(loadSavedState())
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) {
      return
    }

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    )
  }, [state, ready])

  useEffect(() => {
    setSelectedQuickActions([])
  }, [
    currentMayaQuestion
  ])

  function updateState(patch) {
    setState(prev => ({
      ...prev,
      ...patch
    }))
  }

  function appendMessage(sender, text) {
    setState(prev => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          sender,
          text
        }
      ]
    }))
  }

  function updateWorkforce(data) {
    if (data.analysis) {
      setState(prev => ({
        ...prev,
        workforce: {
          ...prev.workforce,
          segment:
            data.analysis.segment,
          employees:
            data.analysis.employees
        }
      }))
    }

    if (data.diagnosis) {
      setState(prev => ({
        ...prev,
        workforce: {
          ...prev.workforce,
          diagnosis:
            data.diagnosis
        }
      }))
    }

    if (data.dna) {
      localStorage.setItem(
        'maestroEmployeeDNA',
        JSON.stringify(data.dna)
      )

      setState(prev => ({
        ...prev,
        workforce: {
          ...prev.workforce,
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
        }
      }))
    }
  }

  async function createDigitalEmployee(data) {
    if (!data.completed || !data.dna) {
      return
    }

    if (state.createdAgentId) {
      return
    }

    try {
      setCreating(true)

      if (!getCompanyId()) {
        appendMessage(
          'maya',
          'Nao encontrei a empresa do usuario logado. Faca login novamente para salvar o funcionario.'
        )
        return
      }

      const payload =
        getCompanyPayload(
          data.dna,
          state.workforce
        )

      const response =
        await fetch(
          `${API}/digital-employee`,
          {
            method: 'POST',
            headers:
              authHeaders({
                'Content-Type':
                  'application/json'
              }),
            body:
              JSON.stringify(payload)
          }
        )

      const created =
        await readJsonSafe(response)

      if (!response.ok || !created.success) {
        appendMessage(
          'maya',
          created.error ||
            'O funcionario foi treinado, mas nao consegui salva-lo no banco.'
        )
        return
      }

      updateState({
        createdAgentId:
          created.agentId
      })

      appendMessage(
        'maya',
        'Funcionario salvo com sucesso.\n\nAgora voce pode testar o atendimento, editar a base de conhecimento ou acessar sua workforce.'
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
                sessionId:
                  state.sessionId,
                message:
                  userMessage
              })
          }
        )

      const data =
        await readJsonSafe(response)

      if (!response.ok || data.success === false) {
        appendMessage(
          'maya',
          data.error ||
            `Nao consegui conversar com a Maya. Erro ${response.status}.`
        )
        return
      }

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

  function toggleQuickAction(option) {
    const group =
      getQuickActionGroup(state.messages)

    if (!group) {
      return
    }

    if (group.type === 'single') {
      setSelectedQuickActions([option])
      return
    }

    setSelectedQuickActions(prev => {
      if (prev.includes(option)) {
        return prev.filter(item => item !== option)
      }

      return [
        ...prev,
        option
      ]
    })
  }

  function sendQuickActions() {
    if (!selectedQuickActions.length) {
      return
    }

    const response =
      selectedQuickActions.join(', ')

    setInput(response)
    setSelectedQuickActions([])

    appendMessage(
      'user',
      response
    )

    setInput('')

    sendMessageFromText(response)
  }

  function updateProductRow(index, field, value) {
    setProductRows(prev =>
      prev.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [field]: value
            }
          : row
      )
    )
  }

  function addProductRow() {
    setProductRows(prev => [
      ...prev,
      emptyProductRow()
    ])
  }

  function removeProductRow(index) {
    setProductRows(prev =>
      prev.length === 1
        ? [
            emptyProductRow()
          ]
        : prev.filter((_, rowIndex) =>
            rowIndex !== index
          )
    )
  }

  function sendProducts() {
    const validRows =
      productRows.filter(row =>
        row.name.trim()
      )

    if (
      !validRows.length &&
      !productSource.site.trim() &&
      !productSource.fileName.trim() &&
      !productSource.extractedText.trim()
    ) {
      return
    }

    const rowsText =
      validRows
        .map((row, index) => {
          return [
            `${index + 1}. ${row.name.trim()}`,
            row.price.trim()
              ? `Preco: ${row.price.trim()}`
              : 'Preco: cadastrar depois',
            row.duration.trim()
              ? `Duracao: ${row.duration.trim()}`
              : '',
            row.description.trim()
              ? `Descricao: ${row.description.trim()}`
              : 'Descricao: cadastrar depois'
          ]
            .filter(Boolean)
            .join(' | ')
        })
        .join('\n')

    const sourceText = [
      productSource.site.trim()
        ? `Fonte/site/catalogo: ${productSource.site.trim()}`
        : '',
      productSource.fileName.trim()
        ? `Arquivo informado pelo cliente: ${productSource.fileName.trim()}`
        : '',
      productSource.extractedText.trim()
        ? `Conteudo extraido do arquivo:\n${productSource.extractedText.trim()}`
        : ''
    ]
      .filter(Boolean)
      .join('\n')

    const response = [
      rowsText,
      sourceText
    ]
      .filter(Boolean)
      .join('\n\n')

    setProductRows([
      emptyProductRow()
    ])

    setProductSource({
      site: '',
      fileName: '',
      extractedText: '',
      uploadStatus: ''
    })

    appendMessage(
      'user',
      response
    )

    sendMessageFromText(response)
  }

  async function handleProductFile(file) {
    if (!file) {
      return
    }

    setProductSource(prev => ({
      ...prev,
      fileName:
        file.name,
      uploadStatus:
        'Lendo arquivo...'
    }))

    try {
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

      const data =
        await readJsonSafe(response)

      if (!response.ok || !data.success) {
        setProductSource(prev => ({
          ...prev,
          extractedText: '',
          uploadStatus:
            data.error ||
            'Nao consegui ler este arquivo.'
        }))
        return
      }

      setProductSource(prev => ({
        ...prev,
        fileName:
          data.fileName || file.name,
        extractedText:
          data.extractedText || '',
        uploadStatus:
          'Arquivo lido com sucesso.'
      }))
    } catch (error) {
      console.error(error)

      setProductSource(prev => ({
        ...prev,
        extractedText: '',
        uploadStatus:
          'Erro ao enviar arquivo.'
      }))
    }
  }

  function updateFaqRow(index, field, value) {
    setFaqRows(prev =>
      prev.map((row, rowIndex) =>
        rowIndex === index
          ? {
              ...row,
              [field]: value
            }
          : row
      )
    )
  }

  function addFaqRow() {
    setFaqRows(prev => [
      ...prev,
      emptyFaqRow()
    ])
  }

  function removeFaqRow(index) {
    setFaqRows(prev =>
      prev.length === 1
        ? [
            emptyFaqRow()
          ]
        : prev.filter((_, rowIndex) =>
            rowIndex !== index
          )
    )
  }

  function sendFaq() {
    const validRows =
      faqRows.filter(row =>
        row.question.trim() ||
        row.answer.trim()
      )

    if (!validRows.length) {
      return
    }

    const response =
      validRows
        .map((row, index) => {
          return [
            `${index + 1}. Pergunta: ${row.question.trim() || 'Cadastrar pergunta depois'}`,
            `Resposta: ${row.answer.trim() || 'Cadastrar resposta depois'}`
          ].join(' | ')
        })
        .join('\n')

    setFaqRows([
      emptyFaqRow()
    ])

    appendMessage(
      'user',
      response
    )

    sendMessageFromText(response)
  }

  function updateMustKnow(field, value) {
    setMustKnow(prev => ({
      ...prev,
      [field]: value
    }))
  }

  function sendMustKnow() {
    if (
      !mustKnow.days.trim() &&
      !mustKnow.hours.trim() &&
      !mustKnow.payment.trim()
    ) {
      return
    }

    const response = [
      `Dias de atendimento: ${mustKnow.days.trim() || 'cadastrar depois'}`,
      `Horario de atendimento: ${mustKnow.hours.trim() || 'cadastrar depois'}`,
      `Formas de pagamento: ${mustKnow.payment.trim() || 'cadastrar depois'}`,
      mustKnow.areas.trim()
        ? `Areas atendidas: ${mustKnow.areas.trim()}`
        : '',
      mustKnow.policies.trim()
        ? `Politicas comerciais: ${mustKnow.policies.trim()}`
        : ''
    ]
      .filter(Boolean)
      .join('\n')

    setMustKnow({
      days: '',
      hours: '',
      payment: '',
      areas: '',
      policies: ''
    })

    appendMessage(
      'user',
      response
    )

    sendMessageFromText(response)
  }

  async function sendMessageFromText(userMessage) {
    if (
      !userMessage.trim() ||
      loading ||
      creating
    ) {
      return
    }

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
                sessionId:
                  state.sessionId,
                message:
                  userMessage.trim()
              })
          }
        )

      const data =
        await readJsonSafe(response)

      if (!response.ok || data.success === false) {
        appendMessage(
          'maya',
          data.error ||
            `Nao consegui conversar com a Maya. Erro ${response.status}.`
        )
        return
      }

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

  function startNewMayaSession() {
    const next =
      createInitialState()

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(next)
    )

    localStorage.removeItem(
      'maestroEmployeeDNA'
    )

    localStorage.removeItem(
      'currentAgentId'
    )

    setState(next)
    setInput('')
  }

  const {
    messages,
    workforce,
    createdAgentId
  } = state

  const quickActionGroup =
    getQuickActionGroup(messages)

  const guidedComposer =
    getGuidedComposer(messages)

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-3xl font-bold">
              Area do Cliente
            </h1>

            <p className="text-gray-400 mt-1">
              Configure, edite e teste seus funcionarios digitais.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/workforce"
              className="bg-white/10 hover:bg-white/15 border border-white/10 px-5 py-3 rounded-xl"
            >
              Meus funcionarios
            </a>

            {createdAgentId && (
              <a
                href={`/employee-test/${createdAgentId}`}
                className="bg-emerald-600 hover:bg-emerald-500 px-5 py-3 rounded-xl font-semibold"
              >
                Testar funcionario
              </a>
            )}

            <button
              onClick={startNewMayaSession}
              className="bg-blue-600 hover:bg-blue-500 px-5 py-3 rounded-xl font-semibold"
            >
              Reiniciar Maya
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[1.35fr_0.85fr] gap-6">
          <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
            <div className="border-b border-white/10 p-6">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-600 flex items-center justify-center text-xl font-bold">
                  M
                </div>

                <div>
                  <h2 className="text-2xl font-bold">
                    Maya
                  </h2>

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
              {guidedComposer?.id === 'products' && (
                <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <p className="text-sm text-gray-300 font-semibold">
                        {guidedComposer.title}
                      </p>

                      <p className="text-sm text-gray-500">
                        {guidedComposer.description}
                      </p>
                    </div>

                    <button
                      onClick={addProductRow}
                      className="bg-white/10 hover:bg-white/15 px-4 py-2 rounded-xl text-sm"
                    >
                      Adicionar item
                    </button>
                  </div>

                  <div className="space-y-3">
                    {productRows.map((row, index) => (
                      <div
                        key={index}
                        className="grid md:grid-cols-[1fr_120px_140px_auto] gap-2"
                      >
                        <input
                          value={row.name}
                          onChange={(event) =>
                            updateProductRow(
                              index,
                              'name',
                              event.target.value
                            )
                          }
                          placeholder="Produto ou servico"
                          className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />

                        <input
                          value={row.price}
                          onChange={(event) =>
                            updateProductRow(
                              index,
                              'price',
                              event.target.value
                            )
                          }
                          placeholder="Preco"
                          className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />

                        <input
                          value={row.duration}
                          onChange={(event) =>
                            updateProductRow(
                              index,
                              'duration',
                              event.target.value
                            )
                          }
                          placeholder="Duracao"
                          className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />

                        <button
                          onClick={() =>
                            removeProductRow(index)
                          }
                          className="bg-white/10 hover:bg-white/15 px-3 py-2 rounded-xl text-sm"
                        >
                          Remover
                        </button>

                        <textarea
                          value={row.description}
                          onChange={(event) =>
                            updateProductRow(
                              index,
                              'description',
                              event.target.value
                            )
                          }
                          placeholder="Descricao, como funciona, prazo, garantia ou observacoes"
                          rows={2}
                          className="md:col-span-4 bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid md:grid-cols-2 gap-2 mt-3">
                    <input
                      value={productSource.site}
                      onChange={(event) =>
                        setProductSource(prev => ({
                          ...prev,
                          site:
                            event.target.value
                        }))
                      }
                      placeholder="Site ou catalogo online"
                      className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />

                    <label className="bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl px-3 py-2 text-sm cursor-pointer">
                      {productSource.fileName ||
                        'Selecionar PDF, Excel ou catalogo'}

                      <input
                        type="file"
                        accept=".pdf,.xls,.xlsx,.csv,.txt"
                        className="hidden"
                        onChange={(event) => {
                          const file =
                            event.target.files?.[0]

                          handleProductFile(file)
                        }}
                      />
                    </label>
                  </div>

                  {productSource.uploadStatus && (
                    <div className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-sm text-gray-300">
                      {productSource.uploadStatus}

                      {productSource.extractedText && (
                        <span className="text-emerald-300">
                          {' '}Conteudo sera enviado para o treinamento.
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    onClick={sendProducts}
                    disabled={loading || creating}
                    className="mt-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 rounded-xl text-sm font-semibold"
                  >
                    Enviar lista para Maya
                  </button>
                </div>
              )}

              {guidedComposer?.id === 'faq' && (
                <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <p className="text-sm text-gray-300 font-semibold">
                        {guidedComposer.title}
                      </p>

                      <p className="text-sm text-gray-500">
                        Perguntas de atendimento. Preco e servicos serao buscados na lista cadastrada.
                      </p>
                    </div>

                    <button
                      onClick={addFaqRow}
                      className="bg-white/10 hover:bg-white/15 px-4 py-2 rounded-xl text-sm"
                    >
                      Adicionar pergunta
                    </button>
                  </div>

                  <div className="space-y-3">
                    {faqRows.map((row, index) => (
                      <div
                        key={index}
                        className="grid md:grid-cols-[1fr_auto] gap-2"
                      >
                        <input
                          value={row.question}
                          onChange={(event) =>
                            updateFaqRow(
                              index,
                              'question',
                              event.target.value
                            )
                          }
                          placeholder="Ex: atende sabado, tem garantia, precisa agendar, aceita pix"
                          className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />

                        <button
                          onClick={() =>
                            removeFaqRow(index)
                          }
                          className="bg-white/10 hover:bg-white/15 px-3 py-2 rounded-xl text-sm"
                        >
                          Remover
                        </button>

                        <textarea
                          value={row.answer}
                          onChange={(event) =>
                            updateFaqRow(
                              index,
                              'answer',
                              event.target.value
                            )
                          }
                          placeholder="Resposta que o funcionario deve dar"
                          rows={2}
                          className="md:col-span-2 bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={sendFaq}
                    disabled={loading || creating}
                    className="mt-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 rounded-xl text-sm font-semibold"
                  >
                    Enviar FAQ para Maya
                  </button>
                </div>
              )}

              {guidedComposer?.id === 'mustKnow' && (
                <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="mb-3">
                    <p className="text-sm text-gray-300 font-semibold">
                      {guidedComposer.title}
                    </p>

                    <p className="text-sm text-gray-500">
                      {guidedComposer.description}
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-2">
                    <input
                      value={mustKnow.days}
                      onChange={(event) =>
                        updateMustKnow(
                          'days',
                          event.target.value
                        )
                      }
                      placeholder="Dias. Ex: segunda a sabado"
                      className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />

                    <input
                      value={mustKnow.hours}
                      onChange={(event) =>
                        updateMustKnow(
                          'hours',
                          event.target.value
                        )
                      }
                      placeholder="Horario. Ex: 08:00 as 18:00"
                      className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />

                    <input
                      value={mustKnow.payment}
                      onChange={(event) =>
                        updateMustKnow(
                          'payment',
                          event.target.value
                        )
                      }
                      placeholder="Pagamento. Ex: pix, cartao, dinheiro"
                      className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />

                    <input
                      value={mustKnow.areas}
                      onChange={(event) =>
                        updateMustKnow(
                          'areas',
                          event.target.value
                        )
                      }
                      placeholder="Areas atendidas"
                      className="bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />

                    <textarea
                      value={mustKnow.policies}
                      onChange={(event) =>
                        updateMustKnow(
                          'policies',
                          event.target.value
                        )
                      }
                      placeholder="Politicas: troca, garantia, cancelamento, observacoes"
                      rows={2}
                      className="md:col-span-2 bg-black/20 border border-white/10 rounded-xl px-3 py-2 outline-none text-sm"
                    />
                  </div>

                  <button
                    onClick={sendMustKnow}
                    disabled={loading || creating}
                    className="mt-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 rounded-xl text-sm font-semibold"
                  >
                    Enviar dados para Maya
                  </button>
                </div>
              )}

              {quickActionGroup && (
                <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <p className="text-sm text-gray-400">
                        {quickActionGroup.label}
                      </p>

                      <p className="text-sm text-gray-500">
                        {quickActionGroup.type === 'multi'
                          ? 'Selecione uma ou mais opcoes.'
                          : 'Selecione uma opcao.'}
                      </p>
                    </div>

                    <button
                      onClick={sendQuickActions}
                      disabled={!selectedQuickActions.length || loading || creating}
                      className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 rounded-xl text-sm font-semibold"
                    >
                      Usar selecionados
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {quickActionGroup.options.map(option => {
                      const active =
                        selectedQuickActions.includes(option)

                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            toggleQuickAction(option)
                          }
                          className={`px-4 py-2 rounded-xl border text-sm transition ${
                            active
                              ? 'bg-blue-600 border-blue-500'
                              : 'bg-white/5 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {option}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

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
              Configuracao atual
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

            {workforce.employees?.length > 0 && !workforce.dna && (
              <div className="mb-4">
                <p className="text-gray-400 text-sm mb-3">
                  Equipe sugerida
                </p>

                <div className="space-y-3">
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
                      href={`/workforce/knowledge?agentId=${createdAgentId}`}
                      className="block text-center bg-white/10 hover:bg-white/15 transition rounded-2xl py-4 font-semibold"
                    >
                      Editar conhecimento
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
