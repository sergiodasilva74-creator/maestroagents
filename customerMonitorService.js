function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function extractPhone(text) {
  const match =
    normalizeText(text)
      .match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/)

  return match
    ? match[0].replace(/\D/g, '')
    : null
}

function extractName(text) {
  const normalized =
    normalizeText(text)

  const explicit =
    normalized.match(/(?:meu nome e|me chamo|sou)\s+([a-zA-ZÀ-ÿ ]{3,60})/i)

  if (explicit?.[1]) {
    return explicit[1]
      .replace(/\b(eu|quero|gostaria|tenho)\b.*$/i, '')
      .trim()
  }

  const afterOk =
    normalized.match(/(?:ok|sim|confirmo),?\s+([a-zA-ZÀ-ÿ ]{3,60})/i)

  if (afterOk?.[1]) {
    return afterOk[1]
      .replace(/\b(telefone|whatsapp|quero|para)\b.*$/i, '')
      .trim()
  }

  return null
}

function extractInterests(text, knowledgeBase) {
  const content =
    normalizeText(text).toLowerCase()

  const source =
    [
      knowledgeBase?.products,
      knowledgeBase?.faq,
      knowledgeBase?.information
    ]
      .filter(Boolean)
      .join('\n')

  const candidates =
    source
      .split('\n')
      .map(line =>
        line
          .replace(/^\d+\.\s*/, '')
          .split('|')[0]
          .replace(/^(procedimento|servico|produto|nome):/i, '')
          .trim()
      )
      .filter(item =>
        item.length >= 4 &&
        item.length <= 80
      )

  const found =
    candidates.filter(candidate =>
      content.includes(
        candidate.toLowerCase()
      )
    )

  const generic = []

  if (content.includes('agendar')) {
    generic.push('agendamento')
  }

  if (
    content.includes('preco') ||
    content.includes('valor') ||
    content.includes('quanto custa')
  ) {
    generic.push('preco')
  }

  return [
    ...new Set([
      ...found,
      ...generic
    ])
  ]
}

function getLeadStatus(text) {
  const content =
    normalizeText(text).toLowerCase()

  if (
    content.includes('finalizado') ||
    content.includes('confirmado')
  ) {
    return 'agendamento_solicitado'
  }

  if (
    content.includes('telefone') ||
    content.includes('whatsapp') ||
    extractPhone(content)
  ) {
    return 'lead_capturado'
  }

  if (
    content.includes('interesse') ||
    content.includes('quero') ||
    content.includes('gostaria') ||
    content.includes('agendar')
  ) {
    return 'interessado'
  }

  return 'conversa'
}

function buildLeadSummary({
  name,
  phone,
  interests,
  status,
  lastUserMessage,
  lastAssistantMessage,
  sessionId
}) {
  return JSON.stringify(
    {
      name,
      phone,
      interests,
      status,
      lastUserMessage,
      lastAssistantMessage,
      sessionId,
      capturedAt:
        new Date().toISOString()
    },
    null,
    2
  )
}

async function captureLeadFromConversation({
  prisma,
  agent,
  profile,
  knowledgeBase,
  session,
  history
}) {
  const userMessages =
    history.filter(message =>
      message.role === 'user'
    )

  if (!userMessages.length) {
    return null
  }

  const assistantMessages =
    history.filter(message =>
      message.role === 'assistant'
    )

  const allUserText =
    userMessages
      .map(message =>
        message.content
      )
      .join('\n')

  const lastUserMessage =
    userMessages.at(-1)?.content || ''

  const lastAssistantMessage =
    assistantMessages.at(-1)?.content || ''

  const phone =
    extractPhone(allUserText)

  const name =
    extractName(allUserText)

  const interests =
    extractInterests(
      allUserText,
      knowledgeBase
    )

  const status =
    getLeadStatus(
      `${allUserText}\n${lastAssistantMessage}`
    )

  const hasCommercialSignal =
    phone ||
    interests.length ||
    ['lead_capturado', 'interessado', 'agendamento_solicitado'].includes(status)

  if (!hasCommercialSignal) {
    return null
  }

  const companyId =
    agent.companyId

  const recentDuplicate =
    phone
      ? await prisma.lead.findFirst({
          where: {
            companyId,
            phone
          },
          orderBy: {
            createdAt: 'desc'
          }
        })
      : null

  const message =
    buildLeadSummary({
      name,
      phone,
      interests,
      status,
      lastUserMessage,
      lastAssistantMessage,
      sessionId:
        session.id
    })

  if (recentDuplicate) {
    return await prisma.lead.update({
      where: {
        id:
          recentDuplicate.id
      },
      data: {
        agentName:
          agent.name,
        companyName:
          profile?.companyName || 'Empresa',
        segment:
          profile?.segment || null,
        phone,
        message
      }
    })
  }

  return await prisma.lead.create({
    data: {
      agentName:
        agent.name,
      companyName:
        profile?.companyName || 'Empresa',
      segment:
        profile?.segment || null,
      phone,
      message,
      companyId
    }
  })
}

function parseLeadMessage(message) {
  try {
    return JSON.parse(message)
  } catch {
    return {
      status: 'lead',
      lastUserMessage:
        message
    }
  }
}

function buildInsights({
  messages,
  leads,
  knowledgeBase
}) {
  const userText =
    messages
      .filter(message =>
        message.role === 'user'
      )
      .map(message =>
        message.content.toLowerCase()
      )
      .join('\n')

  const insights = []

  const missingPriceQuestions =
    (userText.match(/preco|valor|quanto custa/g) || []).length

  if (
    missingPriceQuestions >= 2 &&
    !String(knowledgeBase?.products || '').toLowerCase().includes('preco')
  ) {
    insights.push({
      type: 'knowledge',
      title: 'Clientes perguntam sobre preco',
      description:
        'Cadastre precos ou faixas de preco para reduzir transferencias.'
    })
  }

  if (userText.includes('sabado') || userText.includes('domingo')) {
    insights.push({
      type: 'operation',
      title: 'Clientes perguntam sobre fim de semana',
      description:
        'Confirme dias e horarios de atendimento na base de conhecimento.'
    })
  }

  if (userText.includes('pix') || userText.includes('parcel')) {
    insights.push({
      type: 'commercial',
      title: 'Pagamento aparece nas conversas',
      description:
        'Cadastre formas de pagamento, parcelamento e regras de desconto.'
    })
  }

  const interestedLeads =
    leads
      .map(lead =>
        parseLeadMessage(lead.message)
      )
      .filter(lead =>
        ['interessado', 'lead_capturado', 'agendamento_solicitado'].includes(lead.status)
      )

  if (interestedLeads.length >= 1) {
    insights.push({
      type: 'sales',
      title: `${interestedLeads.length} oportunidade(s) detectada(s)`,
      description:
        'Acompanhe esses contatos e confirme atendimento humano quando necessario.'
    })
  }

  if (!insights.length) {
    insights.push({
      type: 'health',
      title: 'Agente em observacao',
      description:
        'Continue testando para gerar insights de melhoria.'
    })
  }

  return insights
}

module.exports = {
  captureLeadFromConversation,
  parseLeadMessage,
  buildInsights
}
