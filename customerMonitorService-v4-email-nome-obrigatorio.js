function normalizeText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function removeAccents(value) {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function extractPhone(text) {
  const normalized =
    normalizeText(text)

  const matches =
    normalized.match(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-\s]?\d{4}/g) ||
    []

  const phone =
    matches
      .map(match =>
        match.replace(/\D/g, '')
      )
      .find(number =>
        number.length >= 10 &&
        number.length <= 13
      )

  return phone || null
}

function extractEmail(text) {
  const normalized =
    normalizeText(text)

  const email =
    normalized.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)

  return email?.[0] || null
}

function isBadName(value) {
  const text =
    removeAccents(value).toLowerCase()

  if (!text || /\d/.test(text)) {
    return true
  }

  const blockedWords =
    [
      'oi',
      'ola',
      'sim',
      'ok',
      'obrigado',
      'obrigada',
      'dia',
      'segunda',
      'terca',
      'quarta',
      'quinta',
      'sexta',
      'sabado',
      'domingo',
      'preco',
      'valor',
      'qual',
      'quais',
      'quanto',
      'horario',
      'atendem',
      'sabad',
      'valor e este',
      'aos sabados',
      'qual e o seu nome'
    ]

  return blockedWords.some(word =>
    text.includes(word)
  )
}

function looksLikeHumanName(value) {
  const text =
    normalizeText(value)

  if (
    text.length < 5 ||
    text.length > 70 ||
    isBadName(text) ||
    !/^[a-zA-ZÀ-ÿ' ]+$/.test(text)
  ) {
    return false
  }

  const parts =
    text
      .split(' ')
      .filter(Boolean)

  return parts.length >= 2 &&
    parts.length <= 5
}

function cleanName(value) {
  const text =
    normalizeText(value)
      .replace(/\b(telefone|whatsapp|numero|número|quero|gostaria|para|agendar|marcar)\b.*$/i, '')
      .replace(/[,.;:]+$/g, '')
      .trim()

  return looksLikeHumanName(text)
    ? text
    : null
}

function extractNameFromHistory(userMessages, assistantMessages) {
  const allText =
    userMessages
      .map(message =>
        message.content
      )
      .join('\n')

  const explicit =
    normalizeText(allText)
      .match(/(?:meu nome (?:e|é)|me chamo|sou|nome completo (?:e|é))\s+([a-zA-ZÀ-ÿ' ]{5,70})/i)

  if (explicit?.[1]) {
    const name =
      cleanName(explicit[1])

    if (name) {
      return name
    }
  }

  for (let index = userMessages.length - 1; index >= 0; index -= 1) {
    const userMessage =
      normalizeText(userMessages[index]?.content)

    const previousAssistant =
      normalizeText(
        assistantMessages
          .filter(message =>
            message.createdAt <= userMessages[index].createdAt
          )
          .at(-1)?.content
      )

    if (
      /nome|nome completo|como devo chamar|confirmar.*nome/i.test(previousAssistant) &&
      looksLikeHumanName(userMessage)
    ) {
      return userMessage
    }
  }

  return null
}

function extractPreferredDate(text) {
  const normalized =
    removeAccents(text).toLowerCase()

  const date =
    normalized.match(/\b\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?\b/)

  if (date?.[0]) {
    return date[0]
  }

  const weekday =
    normalized.match(/\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)

  return weekday?.[1] || null
}

function extractPreferredTime(text) {
  const normalized =
    removeAccents(text).toLowerCase()

  const time =
    normalized.match(/\b\d{1,2}(?::\d{2}|h\d{0,2})\b/)

  return time?.[0] || null
}

function extractInterests(text, knowledgeBase) {
  const content =
    removeAccents(text).toLowerCase()

  const source =
    [
      knowledgeBase?.products,
      knowledgeBase?.services,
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
          .replace(/^(procedimento|servico|serviço|produto|nome):/i, '')
          .trim()
      )
      .filter(item =>
        item.length >= 4 &&
        item.length <= 90
      )

  const found =
    candidates.filter(candidate =>
      content.includes(
        removeAccents(candidate).toLowerCase()
      )
    )

  const generic = []

  if (
    content.includes('agendar') ||
    content.includes('marcar') ||
    content.includes('consulta') ||
    content.includes('horario')
  ) {
    generic.push('agendamento')
  }

  if (
    content.includes('preco') ||
    content.includes('valor') ||
    content.includes('quanto custa')
  ) {
    generic.push('preco')
  }

  if (
    content.includes('interesse') ||
    content.includes('quero') ||
    content.includes('gostaria')
  ) {
    generic.push('interesse')
  }

  return [
    ...new Set([
      ...found,
      ...generic
    ])
  ]
}

function hasLeadIntent(text) {
  const content =
    removeAccents(text).toLowerCase()

  return /quero|gostaria|interesse|agendar|marcar|telefone|whatsapp|comprar|orcamento|orçamento|consulta/.test(content)
}

function getLeadStatus({
  text,
  phone,
  email,
  name,
  interests,
  preferredDate,
  preferredTime
}) {
  const content =
    removeAccents(text).toLowerCase()

  if (
    content.includes('finalizado') ||
    content.includes('confirmado') ||
    content.includes('agendamento marcado') ||
    (name && phone && preferredDate && preferredTime)
  ) {
    return 'agendamento_solicitado'
  }

  if (name && phone) {
    return 'lead_capturado'
  }

  if (phone || email || name) {
    return 'lead_incompleto'
  }

  if (interests.length && hasLeadIntent(text)) {
    return 'interessado'
  }

  return 'conversa'
}

function buildLeadSummary({
  name,
  phone,
  email,
  interests,
  status,
  preferredDate,
  preferredTime,
  lastUserMessage,
  lastAssistantMessage,
  sessionId
}) {
  return JSON.stringify(
    {
      name,
      phone,
      email,
      interests,
      status,
      preferredDate,
      preferredTime,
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

function parseLeadMessage(message) {
  try {
    return JSON.parse(message)
  } catch {
    return {
      status: 'lead',
      rawText:
        message,
      lastUserMessage:
        message
    }
  }
}

async function findExistingLead({
  prisma,
  companyId,
  phone,
  email,
  sessionId
}) {
  if (phone) {
    const byPhone =
      await prisma.lead.findFirst({
        where: {
          companyId,
          phone
        },
        orderBy: {
          createdAt:
            'desc'
        }
      })

    if (byPhone) {
      return byPhone
    }
  }

  if (email) {
    const byEmail =
      await prisma.lead.findFirst({
        where: {
          companyId,
          message: {
            contains:
              email
          }
        },
        orderBy: {
          createdAt:
            'desc'
        }
      })

    if (byEmail) {
      return byEmail
    }
  }

  const recent =
    await prisma.lead.findMany({
      where: {
        companyId
      },
      orderBy: {
        createdAt:
          'desc'
      },
      take:
        30
    })

  return recent.find(lead => {
    const parsed =
      parseLeadMessage(lead.message)

    return String(parsed.sessionId || '') === String(sessionId)
  }) || null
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

  const email =
    extractEmail(allUserText)

  const name =
    extractNameFromHistory(
      userMessages,
      assistantMessages
    )

  const preferredDate =
    extractPreferredDate(allUserText)

  const preferredTime =
    extractPreferredTime(allUserText)

  const interests =
    extractInterests(
      allUserText,
      knowledgeBase
    )

  const status =
    getLeadStatus({
      text:
        `${allUserText}\n${lastAssistantMessage}`,
      phone,
      email,
      name,
      interests,
      preferredDate,
      preferredTime
    })

  const hasQualifiedSignal =
    phone ||
    email ||
    name ||
    (interests.length && hasLeadIntent(allUserText)) ||
    (preferredDate && hasLeadIntent(allUserText)) ||
    (preferredTime && hasLeadIntent(allUserText))

  if (!hasQualifiedSignal || status === 'conversa') {
    return null
  }

  const companyId =
    agent.companyId

  const existingLead =
    await findExistingLead({
      prisma,
      companyId,
      phone,
      email,
      sessionId:
        session.id
    })

  const message =
    buildLeadSummary({
      name,
    phone,
    email,
    interests,
      status,
      preferredDate,
      preferredTime,
      lastUserMessage,
      lastAssistantMessage,
      sessionId:
        session.id
    })

  if (existingLead) {
    return await prisma.lead.update({
      where: {
        id:
          existingLead.id
      },
      data: {
        agentName:
          agent.name,
        companyName:
          profile?.companyName || 'Empresa',
        segment:
          profile?.segment || null,
        phone:
          phone || existingLead.phone,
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
        ['interessado', 'lead_incompleto', 'lead_capturado', 'agendamento_solicitado'].includes(lead.status)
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
