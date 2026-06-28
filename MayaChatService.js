const {
  getSession,
  saveSession
} = require('./MayaSessionManager')

const {
  validateStage
} = require('./validators/MayaValidator')

const {
  validateRule,
  validateTone,
  validateMessage
} = require('./security/GuardrailEngine')

const consultant =
  require('./consultant/MayaConsultant')

const consultantValidator =
  require('./consultant/MayaConsultantValidator')

const {
  analyzeBusinessAI
} = require('./OpenAIBusinessAnalyzer')

function cleanText(value) {
  return String(value || '').trim()
}

function normalize(value) {
  return cleanText(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function containsAny(value, terms) {
  const text =
    normalize(value)

  return terms.some(term =>
    text.includes(normalize(term))
  )
}

function isVague(value) {
  const text =
    normalize(value)

  const vagueAnswers = [
    'todos',
    'todas',
    'todos esses',
    'todos estes',
    'tudo',
    'qualquer',
    'qualquer um',
    'nao sei',
    'não sei',
    'nenhum',
    'varios',
    'vários',
    'de tudo',
    'sim'
  ]

  return vagueAnswers.includes(text)
}

function hasMinimumBusinessDetail(value) {
  const text =
    normalize(value)

  return (
    text.length >= 8 &&
    !isVague(text)
  )
}

function inferSegment(session) {
  const text =
    normalize(
      `${session.businessDescription} ${session.segment}`
    )

  if (
    text.includes('oculos') ||
    text.includes('otica') ||
    text.includes('optica') ||
    text.includes('lente')
  ) {
    return 'otica'
  }

  if (
    text.includes('dieta') ||
    text.includes('nutri') ||
    text.includes('aliment')
  ) {
    return 'nutricao'
  }

  if (
    text.includes('lubrificante') ||
    text.includes('oleo') ||
    text.includes('graxa')
  ) {
    return 'b2b-industrial'
  }

  if (
    text.includes('turismo') ||
    text.includes('viagem') ||
    text.includes('pacote')
  ) {
    return 'turismo'
  }

  if (
    text.includes('clinica') ||
    text.includes('estetica') ||
    text.includes('saude')
  ) {
    return 'saude'
  }

  return 'geral'
}

function productExamples(session) {
  const segment =
    inferSegment(session)

  const examples = {
    otica: [
      'Oculos de grau',
      'Oculos de sol',
      'Lentes de contato',
      'Armacao infantil',
      'Lentes multifocais',
      'Manutencao e ajuste de armacoes'
    ],
    nutricao: [
      'Plano alimentar mensal',
      'Lista de compras',
      'Check-in semanal',
      'Reavaliacao a cada 30 dias',
      'Orientacoes nutricionais'
    ],
    'b2b-industrial': [
      'Lubrificantes industriais',
      'Oleos hidraulicos',
      'Graxas especiais',
      'Cotacao tecnica',
      'Prazo de entrega',
      'Suporte para especificacao'
    ],
    turismo: [
      'Pacotes nacionais',
      'Pacotes internacionais',
      'Cruzeiros',
      'Seguro viagem',
      'Passagens',
      'Atendimento corporativo'
    ],
    saude: [
      'Agendamento de consultas',
      'Procedimentos',
      'Retornos',
      'Triagem inicial',
      'Confirmacao de horario'
    ],
    geral: [
      'Produto ou servico principal',
      'Planos ou pacotes',
      'Prazos',
      'Precos ou faixa de preco',
      'Garantias',
      'Politicas comerciais'
    ]
  }

  return examples[segment] || examples.geral
}

function buildProductPrompt(session) {
  return [
    'Agora preciso aprender o que sua empresa vende ou oferece.',
    '',
    'Informe uma lista real de produtos, servicos, planos ou categorias.',
    '',
    'Voce pode responder de uma destas formas:',
    '',
    '- Colar uma lista de produtos/servicos',
    '- Colar o link do site ou catalogo',
    '- Escrever as principais categorias',
    '- Informar que deseja cadastrar manualmente depois',
    '',
    'Exemplos para o seu segmento:',
    '',
    ...productExamples(session).map(item => `- ${item}`)
  ].join('\n')
}

function buildFallbackAnalysis(session) {
  const segment =
    inferSegment(session)

  return {
    segment:
      segment === 'otica'
        ? 'E-commerce de Oculos'
        : segment === 'b2b-industrial'
        ? 'Vendas B2B Industriais'
        : segment === 'nutricao'
        ? 'Nutricao e Acompanhamento'
        : segment === 'turismo'
        ? 'Turismo'
        : segment === 'saude'
        ? 'Saude'
        : 'Geral',

    employees: [
      {
        name: 'Sophia',
        role: 'Consultora de Atendimento Digital',
        objective:
          session.objective || 'Atendimento ao cliente'
      }
    ],

    justification:
      'Analise inicial gerada com base nas informacoes fornecidas.'
  }
}

async function safeAnalyzeBusiness(session) {
  try {
    const analysis =
      await analyzeBusinessAI({
        companyName:
          session.companyName,
        businessDescription:
          session.businessDescription,
        contactChannels:
          session.channels,
        goal:
          session.objective
      })

    return analysis || buildFallbackAnalysis(session)
  } catch (error) {
    console.log('MAYA ANALYSIS FALLBACK')
    console.log(error.message)
    return buildFallbackAnalysis(session)
  }
}

function buildDna(session) {
  return {
    agentName:
      session.currentAgentName,

    role:
      session.currentRole ||
      session.suggestedEmployee?.role ||
      'Consultor Digital',

    personality:
      session.currentPersonality,

    tone:
      session.currentTone,

    rules: [
      session.currentRules
    ],

    companyContext: {
      companyName:
        session.companyName,
      segment:
        session.segment || 'Geral',
      description:
        session.businessDescription,
      objective:
        session.objective,
      channels:
        session.channels
    },

    diagnosis:
      session.diagnosis || {},

    knowledgeBase:
      session.knowledgeBase || {
        products: [],
        faq: [],
        mustKnow: [],
        handoffRules: []
      }
  }
}

function buildEmployeeFromDna(dna) {
  return {
    agentName:
      dna.agentName,
    role:
      dna.role,
    objective:
      dna.companyContext.objective,
    personality:
      dna.personality,
    tone:
      dna.tone,
    knowledgeBase:
      dna.knowledgeBase,
    companyContext:
      dna.companyContext
  }
}

function validateBusinessMessage(text) {
  if (!validateMessage(text)) {
    return {
      valid: false,
      reply:
        'Quero manter a configuracao profissional e segura. Reformule essa resposta sem ofensas ou comandos inadequados.'
    }
  }

  return {
    valid: true
  }
}

async function processMessage({
  sessionId,
  message
}) {
  if (!sessionId) {
    return {
      stage: 'error',
      reply:
        'Sessao nao informada.'
    }
  }

  const text =
    cleanText(message)

  if (!text) {
    return {
      stage: 'error',
      reply:
        'Digite uma mensagem para continuar.'
    }
  }

  const safe =
    validateBusinessMessage(text)

  if (!safe.valid) {
    const session =
      getSession(sessionId)

    return {
      stage:
        session.stage,
      reply:
        safe.reply
    }
  }

  const session =
    getSession(sessionId)

  if (session.stage === 'company') {
    if (text.length < 2 || isVague(text)) {
      return {
        stage: 'company',
        reply:
          'Informe o nome real da empresa para eu configurar o funcionario digital corretamente.'
      }
    }

    saveSession(sessionId, {
      companyName: text,
      stage: 'business'
    })

    return {
      stage: 'business',
      reply:
        `Perfeito. Me conte um pouco sobre a empresa ${text}. O que voces fazem, vendem ou atendem?`
    }
  }

  if (session.stage === 'business') {
    if (!hasMinimumBusinessDetail(text)) {
      return {
        stage: 'business',
        reply:
          'Preciso de um pouco mais de contexto. Exemplo: somos uma otica online que vende oculos de grau, oculos de sol e lentes de contato.'
      }
    }

    saveSession(sessionId, {
      businessDescription: text,
      stage: 'channels'
    })

    return {
      stage: 'channels',
      reply:
        'Quais canais voces usam para atendimento? Informe os canais pelo nome. Exemplos: WhatsApp, Instagram, telefone, site, email.'
    }
  }

  if (session.stage === 'channels') {
    const saysAll =
      containsAny(text, [
        'todos',
        'todos da lista',
        'todos esses',
        'todos estes',
        'usamos todos'
      ])

    if (saysAll) {
      saveSession(sessionId, {
        channels:
          'WhatsApp, Instagram, telefone, site e email',
        stage: 'objective'
      })

      return {
        stage: 'objective',
        reply:
          'Entendido. Vou considerar WhatsApp, Instagram, telefone, site e email.\n\nQual e o principal objetivo da empresa com funcionarios digitais? Exemplos: vendas, atendimento, agendamento, suporte, cobranca ou qualificacao de leads.'
      }
    }

    if (!validateStage('channels', text)) {
      return {
        stage: 'channels',
        reply:
          'Nao consegui identificar os canais utilizados.\n\nInforme canais pelo nome, como:\n\n- WhatsApp\n- Instagram\n- Telefone\n- Site\n- Email'
      }
    }

    saveSession(sessionId, {
      channels: text,
      stage: 'objective'
    })

    return {
      stage: 'objective',
      reply:
        'Qual e o principal objetivo da empresa com funcionarios digitais? Exemplos: vendas, atendimento, agendamento, suporte, cobranca ou qualificacao de leads.'
    }
  }

  if (session.stage === 'objective') {
    const validObjective =
      validateStage('objective', text) ||
      containsAny(text, [
        'vender',
        'lead',
        'leads',
        'qualificar',
        'cotacao',
        'cotação',
        'orcamento',
        'orçamento'
      ])

    if (!validObjective) {
      return {
        stage: 'objective',
        reply:
          'Nao consegui identificar o objetivo principal.\n\nInforme algo como: vendas, atendimento, agendamento, suporte, cobranca, cotacao ou qualificacao de leads.'
      }
    }

    saveSession(sessionId, {
      objective: text
    })

    const updatedSession =
      getSession(sessionId)

    const analysis =
      await safeAnalyzeBusiness(updatedSession)

    const questions =
      consultant.buildQuestions()

    saveSession(sessionId, {
      analysis,
      segment:
        analysis.segment || 'Geral',
      employees:
        analysis.employees || [],
      consultingQuestions:
        questions,
      consultingAnswers: {},
      currentQuestionIndex: 0,
      stage: 'consulting'
    })

    return {
      completed: false,
      stage: 'consulting',
      analysis,
      reply:
        `Entendi. Agora vou fazer algumas perguntas rapidas para montar um funcionario digital mais util para sua empresa.\n\n${questions[0].question}`
    }
  }

  if (session.stage === 'consulting') {
    const questions =
      session.consultingQuestions || consultant.buildQuestions()

    const currentIndex =
      session.currentQuestionIndex || 0

    const currentQuestion =
      questions[currentIndex]

    if (!currentQuestion) {
      saveSession(sessionId, {
        stage: 'knowledge_products'
      })

      return {
        stage: 'knowledge_products',
        reply:
          buildProductPrompt(session)
      }
    }

    const isValid =
      consultantValidator.validate(
        currentQuestion.id,
        text
      )

    if (!isValid || isVague(text)) {
      return {
        stage: 'consulting',
        reply:
          consultantValidator.getError(
            currentQuestion.id
          )
      }
    }

    const answers = {
      ...session.consultingAnswers,
      [currentQuestion.id]: text
    }

    const nextIndex =
      currentIndex + 1

    if (nextIndex >= questions.length) {
      const diagnosis =
        consultant.generateDiagnosis(answers)

      const latestSession = {
        ...session,
        consultingAnswers: answers,
        diagnosis
      }

      saveSession(sessionId, {
        consultingAnswers: answers,
        diagnosis,
        stage: 'knowledge_products'
      })

      return {
        completed: false,
        stage: 'knowledge_products',
        diagnosis,
        reply:
          `Diagnostico concluido.\n\n${buildProductPrompt(latestSession)}`
      }
    }

    saveSession(sessionId, {
      consultingAnswers: answers,
      currentQuestionIndex: nextIndex
    })

    return {
      stage: 'consulting',
      reply:
        questions[nextIndex].question
    }
  }

  if (session.stage === 'knowledge_products') {
    if (isVague(text) || text.length < 10) {
      return {
        stage: 'knowledge_products',
        reply:
          `${buildProductPrompt(session)}\n\nNao use respostas como "todos". Preciso de nomes reais, categorias, um site ou a informacao de que sera cadastrado manualmente depois.`
      }
    }

    saveSession(sessionId, {
      knowledgeBase: {
        ...session.knowledgeBase,
        products: [text]
      },
      stage: 'knowledge_faq'
    })

    return {
      stage: 'knowledge_faq',
      reply:
        'Quais duvidas os clientes mais fazem?\n\nInforme perguntas reais e respostas, ou escreva "cadastrar depois" se ainda nao tiver essa lista.\n\nExemplos:\n\n- Qual o preco?\n- Como funciona?\n- Qual o prazo?\n- Tem garantia?\n- Como faco uma cotacao?'
    }
  }

  if (session.stage === 'knowledge_faq') {
    if (isVague(text) || text.length < 8) {
      return {
        stage: 'knowledge_faq',
        reply:
          'Preciso de duvidas reais dos clientes ou escreva "cadastrar depois". Exemplo: cliente pergunta sobre prazo de entrega, formas de pagamento, garantia ou troca.'
      }
    }

    saveSession(sessionId, {
      knowledgeBase: {
        ...session.knowledgeBase,
        faq: [text]
      },
      stage: 'knowledge_mustknow'
    })

    return {
      stage: 'knowledge_mustknow',
      reply:
        'Existe alguma informacao obrigatoria que o funcionario digital precisa saber?\n\nExemplos:\n\n- Horario de funcionamento\n- Formas de pagamento\n- Areas atendidas\n- Politicas comerciais\n- Informacoes tecnicas importantes\n\nSe ainda nao tiver, responda "cadastrar depois".'
    }
  }

  if (session.stage === 'knowledge_mustknow') {
    if (isVague(text) || text.length < 8) {
      return {
        stage: 'knowledge_mustknow',
        reply:
          'Informe dados reais importantes ou escreva "cadastrar depois". Exemplo: horario, formas de pagamento, regioes atendidas, politica de troca ou garantia.'
      }
    }

    saveSession(sessionId, {
      knowledgeBase: {
        ...session.knowledgeBase,
        mustKnow: [text]
      },
      stage: 'knowledge_handoff'
    })

    return {
      stage: 'knowledge_handoff',
      reply:
        'Quando este funcionario deve transferir para um humano?\n\nExemplos:\n\n- Cliente pedir humano\n- Duvida tecnica complexa\n- Cliente pronto para comprar\n- Reclamacao\n- Financeiro\n- Caso fora da base de conhecimento'
    }
  }

  if (session.stage === 'knowledge_handoff') {
    if (isVague(text) || text.length < 8) {
      return {
        stage: 'knowledge_handoff',
        reply:
          'Informe regras reais de transferencia. Exemplo: transferir quando o cliente pedir humano, quando for duvida tecnica complexa ou quando estiver pronto para comprar.'
      }
    }

    saveSession(sessionId, {
      knowledgeBase: {
        ...session.knowledgeBase,
        handoffRules: [text]
      },
      stage: 'knowledge_review'
    })

    const updated =
      getSession(sessionId)

    return {
      stage: 'knowledge_review',
      reply:
        `Resumo do treinamento:\n\nProdutos e servicos:\n${updated.knowledgeBase.products.join(', ')}\n\nFAQ:\n${updated.knowledgeBase.faq.join(', ')}\n\nInformacoes importantes:\n${updated.knowledgeBase.mustKnow.join(', ')}\n\nTransferencia humana:\n${updated.knowledgeBase.handoffRules.join(', ')}\n\nDigite SIM para continuar ou EDITAR para revisar.`
    }
  }

  if (session.stage === 'knowledge_review') {
    const answer =
      normalize(text)

    if (answer === 'editar') {
      saveSession(sessionId, {
        stage: 'knowledge_products'
      })

      return {
        stage: 'knowledge_products',
        reply:
          buildProductPrompt(session)
      }
    }

    if (answer !== 'sim') {
      return {
        stage: 'knowledge_review',
        reply:
          'Digite SIM para continuar ou EDITAR para revisar.'
      }
    }

    saveSession(sessionId, {
      stage: 'employee_name'
    })

    return {
      stage: 'employee_name',
      reply:
        'Perfeito. Como deseja chamar este funcionario digital?'
    }
  }

  if (session.stage === 'employee_name') {
    if (text.length < 2 || isVague(text)) {
      return {
        stage: 'employee_name',
        reply:
          'Informe um nome claro para o funcionario digital. Exemplo: Clara, Sophia, Lucas ou Ana.'
      }
    }

    saveSession(sessionId, {
      currentAgentName: text,
      currentRole:
        session.employees?.[0]?.role ||
        session.analysis?.employees?.[0]?.role ||
        'Consultor Digital',
      stage: 'employee_personality'
    })

    return {
      stage: 'employee_personality',
      reply:
        `Perfeito.\n\nComo ${text} deve atender?\n\n- Consultivo\n- Tecnico\n- Premium\n- Humanizado`
    }
  }

  if (session.stage === 'employee_personality') {
    if (!validateStage('employee_personality', text)) {
      return {
        stage: 'employee_personality',
        reply:
          'Nao entendi a personalidade desejada.\n\nEscolha uma opcao:\n\n- Consultivo\n- Tecnico\n- Premium\n- Humanizado'
      }
    }

    saveSession(sessionId, {
      currentPersonality: text,
      stage: 'employee_tone'
    })

    return {
      stage: 'employee_tone',
      reply:
        'Qual tom de voz deseja?\n\n- Profissional\n- Formal\n- Amigavel\n- Executivo'
    }
  }

  if (session.stage === 'employee_tone') {
    if (!validateTone(text)) {
      return {
        stage: 'employee_tone',
        reply:
          'Este tom de voz nao e permitido. Escolha: profissional, formal, amigavel ou executivo.'
      }
    }

    saveSession(sessionId, {
      currentTone: text,
      stage: 'employee_rules'
    })

    return {
      stage: 'employee_rules',
      reply:
        'Existe alguma regra importante que este funcionario deve seguir?\n\nExemplos:\n\n- Nunca inventar preco\n- Coletar telefone antes de cotacao\n- Transferir duvidas tecnicas para humano\n- Sempre registrar interesse do cliente'
    }
  }

  if (session.stage === 'employee_rules') {
    if (!validateRule(text) || isVague(text)) {
      return {
        stage: 'employee_rules',
        reply:
          'Informe uma regra profissional e especifica. Exemplo: nunca inventar preco, sempre coletar telefone para cotacao ou transferir duvidas tecnicas para humano.'
      }
    }

    const updatedSession =
      saveSession(sessionId, {
        currentRules: text,
        stage: 'completed'
      })

    const dna =
      buildDna(updatedSession)

    const employee =
      buildEmployeeFromDna(dna)

    saveSession(sessionId, {
      employeeDNA: [
        ...updatedSession.employeeDNA,
        dna
      ]
    })

    return {
      completed: true,
      stage: 'completed',
      dna,
      employee,
      reply:
        `${dna.agentName} foi treinado(a) com sucesso e esta pronto(a) para ser testado(a).`
    }
  }

  return {
    completed: true,
    stage: 'completed',
    reply:
      'Processo concluido.'
  }
}

module.exports = {
  processMessage
}
