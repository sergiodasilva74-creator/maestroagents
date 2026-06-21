const {
  getSession,
  saveSession
} = require('./MayaSessionManager')

const {
  validateStage
} = require('./validators/MayaValidator')

const {
  validateRule,
  validateTone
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
  return cleanText(value).toLowerCase()
}

function buildFallbackAnalysis(session) {
  return {
    segment:
      session.segment || 'Geral',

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

  const session =
    getSession(sessionId)

  /*
  ===================================
  COMPANY
  ===================================
  */

  if (session.stage === 'company') {
    if (text.length < 2) {
      return {
        stage: 'company',
        reply:
          'Nao consegui identificar o nome da empresa. Pode informar novamente?'
      }
    }

    saveSession(
      sessionId,
      {
        companyName: text,
        stage: 'business'
      }
    )

    return {
      stage: 'business',
      reply:
        `Perfeito. Me conte um pouco sobre a empresa ${text}. O que voces fazem?`
    }
  }

  /*
  ===================================
  BUSINESS
  ===================================
  */

  if (session.stage === 'business') {
    if (text.length < 8) {
      return {
        stage: 'business',
        reply:
          'Me conte um pouco mais sobre o que a empresa faz para eu entender melhor o negocio.'
      }
    }

    saveSession(
      sessionId,
      {
        businessDescription: text,
        stage: 'channels'
      }
    )

    return {
      stage: 'channels',
      reply:
        'Quais canais voces usam para atendimento? Exemplos: WhatsApp, Instagram, telefone, site, email.'
    }
  }

  /*
  ===================================
  CHANNELS
  ===================================
  */

  if (session.stage === 'channels') {
    const valid =
      validateStage('channels', text)

    if (!valid) {
      return {
        stage: 'channels',
        reply:
          'Nao consegui identificar os canais utilizados.\n\nInforme canais como:\n\n- WhatsApp\n- Instagram\n- Telefone\n- Site\n- Email'
      }
    }

    saveSession(
      sessionId,
      {
        channels: text,
        stage: 'objective'
      }
    )

    return {
      stage: 'objective',
      reply:
        'Qual e o principal objetivo da empresa com funcionarios digitais? Exemplos: vender mais, atender melhor, agendar, suporte, cobranca ou qualificar leads.'
    }
  }

  /*
  ===================================
  OBJECTIVE
  ===================================
  */

  if (session.stage === 'objective') {
    const valid =
      validateStage('objective', text)

    if (!valid) {
      return {
        stage: 'objective',
        reply:
          'Nao consegui identificar o objetivo principal.\n\nInforme algo como: vendas, atendimento, agendamento, suporte, cobranca ou qualificacao de leads.'
      }
    }

    saveSession(
      sessionId,
      {
        objective: text
      }
    )

    const updatedSession =
      getSession(sessionId)

    const analysis =
      await safeAnalyzeBusiness(updatedSession)

    const questions =
      consultant.buildQuestions()

    saveSession(
      sessionId,
      {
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
      }
    )

    return {
      completed: false,
      stage: 'consulting',
      analysis,
      reply:
        `Entendi. Agora vou fazer algumas perguntas rapidas para montar um funcionario digital mais util para sua empresa.\n\n${questions[0].question}`
    }
  }

  /*
  ===================================
  CONSULTING
  ===================================
  */

  if (session.stage === 'consulting') {
    const questions =
      session.consultingQuestions || consultant.buildQuestions()

    const currentIndex =
      session.currentQuestionIndex || 0

    const currentQuestion =
      questions[currentIndex]

    if (!currentQuestion) {
      saveSession(
        sessionId,
        {
          stage: 'knowledge_products'
        }
      )

      return {
        stage: 'knowledge_products',
        reply:
          'Agora vou aprender sobre sua empresa. Quais produtos ou servicos sua empresa oferece?'
      }
    }

    const isValid =
      consultantValidator.validate(
        currentQuestion.id,
        text
      )

    if (!isValid) {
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

      saveSession(
        sessionId,
        {
          consultingAnswers: answers,
          diagnosis,
          stage: 'knowledge_products'
        }
      )

      return {
        completed: false,
        stage: 'knowledge_products',
        diagnosis,
        reply:
          'Diagnostico concluido.\n\nAgora vou aprender sobre sua empresa para treinar melhor o funcionario digital.\n\nQuais produtos ou servicos sua empresa oferece?\n\nExemplos:\n\n- Limpeza de pele\n- Cotacao de lubrificantes\n- Consultoria nutricional\n- Pacotes de viagem\n- Atendimento tecnico'
      }
    }

    saveSession(
      sessionId,
      {
        consultingAnswers: answers,
        currentQuestionIndex: nextIndex
      }
    )

    return {
      stage: 'consulting',
      reply:
        questions[nextIndex].question
    }
  }

  /*
  ===================================
  KNOWLEDGE PRODUCTS
  ===================================
  */

  if (session.stage === 'knowledge_products') {
    saveSession(
      sessionId,
      {
        knowledgeBase: {
          ...session.knowledgeBase,
          products: [text]
        },
        stage: 'knowledge_faq'
      }
    )

    return {
      stage: 'knowledge_faq',
      reply:
        'Quais duvidas os clientes mais fazem?\n\nExemplos:\n\n- Qual o preco?\n- Como funciona?\n- Qual o prazo?\n- Tem garantia?\n- Como faco uma cotacao?'
    }
  }

  /*
  ===================================
  KNOWLEDGE FAQ
  ===================================
  */

  if (session.stage === 'knowledge_faq') {
    saveSession(
      sessionId,
      {
        knowledgeBase: {
          ...session.knowledgeBase,
          faq: [text]
        },
        stage: 'knowledge_mustknow'
      }
    )

    return {
      stage: 'knowledge_mustknow',
      reply:
        'Existe alguma informacao obrigatoria que o funcionario digital precisa saber?\n\nExemplos:\n\n- Horario de funcionamento\n- Formas de pagamento\n- Areas atendidas\n- Politicas comerciais\n- Informacoes tecnicas importantes'
    }
  }

  /*
  ===================================
  KNOWLEDGE MUST KNOW
  ===================================
  */

  if (session.stage === 'knowledge_mustknow') {
    saveSession(
      sessionId,
      {
        knowledgeBase: {
          ...session.knowledgeBase,
          mustKnow: [text]
        },
        stage: 'knowledge_handoff'
      }
    )

    return {
      stage: 'knowledge_handoff',
      reply:
        'Quando este funcionario deve transferir para um humano?\n\nExemplos:\n\n- Cliente pedir humano\n- Duvida tecnica complexa\n- Cliente pronto para comprar\n- Reclamacao\n- Financeiro\n- Caso fora da base de conhecimento'
    }
  }

  /*
  ===================================
  KNOWLEDGE HANDOFF
  ===================================
  */

  if (session.stage === 'knowledge_handoff') {
    saveSession(
      sessionId,
      {
        knowledgeBase: {
          ...session.knowledgeBase,
          handoffRules: [text]
        },
        stage: 'knowledge_review'
      }
    )

    const updated =
      getSession(sessionId)

    return {
      stage: 'knowledge_review',
      reply:
        `Resumo do treinamento:\n\nProdutos e servicos:\n${updated.knowledgeBase.products.join(', ')}\n\nFAQ:\n${updated.knowledgeBase.faq.join(', ')}\n\nInformacoes importantes:\n${updated.knowledgeBase.mustKnow.join(', ')}\n\nTransferencia humana:\n${updated.knowledgeBase.handoffRules.join(', ')}\n\nDigite SIM para continuar ou EDITAR para revisar.`
    }
  }

  /*
  ===================================
  KNOWLEDGE REVIEW
  ===================================
  */

  if (session.stage === 'knowledge_review') {
    const answer =
      normalize(text)

    if (answer === 'editar') {
      saveSession(
        sessionId,
        {
          stage: 'knowledge_products'
        }
      )

      return {
        stage: 'knowledge_products',
        reply:
          'Sem problema. Vamos revisar. Quais produtos ou servicos sua empresa oferece?'
      }
    }

    if (answer !== 'sim') {
      return {
        stage: 'knowledge_review',
        reply:
          'Digite SIM para continuar ou EDITAR para revisar.'
      }
    }

    saveSession(
      sessionId,
      {
        stage: 'employee_name'
      }
    )

    return {
      stage: 'employee_name',
      reply:
        'Perfeito. Como deseja chamar este funcionario digital?'
    }
  }

  /*
  ===================================
  EMPLOYEE NAME
  ===================================
  */

  if (session.stage === 'employee_name') {
    if (text.length < 2) {
      return {
        stage: 'employee_name',
        reply:
          'Informe um nome para o funcionario digital.'
      }
    }

    saveSession(
      sessionId,
      {
        currentAgentName: text,
        currentRole:
          session.employees?.[0]?.role ||
          session.analysis?.employees?.[0]?.role ||
          'Consultor Digital',
        stage: 'employee_personality'
      }
    )

    return {
      stage: 'employee_personality',
      reply:
        `Perfeito.\n\nComo ${text} deve atender?\n\n- Consultivo\n- Tecnico\n- Premium\n- Humanizado`
    }
  }

  /*
  ===================================
  EMPLOYEE PERSONALITY
  ===================================
  */

  if (session.stage === 'employee_personality') {
    const valid =
      validateStage('employee_personality', text)

    if (!valid) {
      return {
        stage: 'employee_personality',
        reply:
          'Nao entendi a personalidade desejada.\n\nEscolha uma opcao:\n\n- Consultivo\n- Tecnico\n- Premium\n- Humanizado'
      }
    }

    saveSession(
      sessionId,
      {
        currentPersonality: text,
        stage: 'employee_tone'
      }
    )

    return {
      stage: 'employee_tone',
      reply:
        'Qual tom de voz deseja?\n\n- Profissional\n- Formal\n- Amigavel\n- Executivo'
    }
  }

  /*
  ===================================
  EMPLOYEE TONE
  ===================================
  */

  if (session.stage === 'employee_tone') {
    if (!validateTone(text)) {
      return {
        stage: 'employee_tone',
        reply:
          'Este tom de voz nao e permitido. Escolha profissional, formal, amigavel ou executivo.'
      }
    }

    saveSession(
      sessionId,
      {
        currentTone: text,
        stage: 'employee_rules'
      }
    )

    return {
      stage: 'employee_rules',
      reply:
        'Existe alguma regra importante que este funcionario deve seguir?\n\nExemplos:\n\n- Nunca inventar preco\n- Coletar telefone antes de cotacao\n- Transferir duvidas tecnicas para humano\n- Sempre registrar interesse do cliente'
    }
  }

  /*
  ===================================
  EMPLOYEE RULES
  ===================================
  */

  if (session.stage === 'employee_rules') {
    if (!validateRule(text)) {
      return {
        stage: 'employee_rules',
        reply:
          'Esta regra viola as politicas da plataforma. Informe uma regra diferente.'
      }
    }

    const updatedSession =
      saveSession(
        sessionId,
        {
          currentRules: text,
          stage: 'completed'
        }
      )

    const dna =
      buildDna(updatedSession)

    const employee =
      buildEmployeeFromDna(dna)

    saveSession(
      sessionId,
      {
        employeeDNA: [
          ...updatedSession.employeeDNA,
          dna
        ]
      }
    )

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
