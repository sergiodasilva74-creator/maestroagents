function textOrEmpty(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value)
  } catch (error) {
    return String(value)
  }
}

function normalize(value) {
  return textOrEmpty(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function messageRole(item) {
  return normalize(item && (item.role || item.sender || item.type || item.author))
}

function messageText(item) {
  if (!item) return ''
  return textOrEmpty(item.content || item.message || item.text || item.body || item.reply || item.value)
}

function isUserMessage(item) {
  const role = messageRole(item)
  return role.includes('user') || role.includes('cliente') || role.includes('human') || role === 'client'
}

function isAssistantMessage(item) {
  const role = messageRole(item)
  return role.includes('assistant') || role.includes('agent') || role.includes('funcionario') || role.includes('ia')
}

function extractPhone(text) {
  const match = textOrEmpty(text).match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[-\s]?\d{4}/)
  return match ? match[0].replace(/[^\d+]/g, '') : ''
}

function extractEmail(text) {
  const match = textOrEmpty(text).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  return match ? match[0] : ''
}

function cleanNameCandidate(value) {
  let text = textOrEmpty(value)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ')
    .replace(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[-\s]?\d{4}/g, ' ')
    .replace(/[0-9]/g, ' ')
    .replace(/[.,;:|/\\()[\]{}"'!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  text = text.replace(/\b(meu nome e|me chamo|sou|nome|telefone|whatsapp|zap|celular|e-mail|email)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const invalid = [
    'oi', 'ola', 'boa noite', 'bom dia', 'boa tarde', 'sim', 'ok', 'certo',
    'eu ja enviei', 'ja enviei', 'ja disse', 'qual', 'quais', 'preco', 'valor',
    'agenda', 'agendar', 'marcar', 'confirmar', 'confirmado', 'obrigado',
    'tenho interesse', 'gostaria', 'quero', 'pode finalizar'
  ]

  const normalized = normalize(text)
  if (!text || text.length < 4 || invalid.includes(normalized)) return ''
  if (invalid.some((word) => normalized === word || normalized.startsWith(word + ' '))) return ''

  const words = text.split(' ').filter(Boolean)
  if (words.length > 5) return ''
  if (!words.some((word) => /^[A-Za-zÀ-ÿ]{3,}$/.test(word))) return ''

  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function extractName(history) {
  const userMessages = (history || []).filter(isUserMessage).map(messageText)

  for (let i = userMessages.length - 1; i >= 0; i -= 1) {
    const text = userMessages[i]
    if (!extractPhone(text) && !/\b(nome|sou|chamo)\b/i.test(text)) continue
    const cleaned = cleanNameCandidate(text)
    if (cleaned) return cleaned
  }

  for (let i = userMessages.length - 1; i >= 0; i -= 1) {
    const text = userMessages[i]
    const match = text.match(/\b(?:meu nome e|me chamo|sou)\s+([A-Za-zÀ-ÿ ]{3,60})/i)
    if (match) {
      const cleaned = cleanNameCandidate(match[1])
      if (cleaned) return cleaned
    }
  }

  return ''
}

function extractDateTime(history) {
  const userMessages = (history || []).filter(isUserMessage).map(messageText).reverse()
  const patterns = [
    /(?:dia\s*)?(\d{1,2}[./-]\d{1,2})(?:[./-]\d{2,4})?(?:\s*(?:as|às|a|,)\s*)?(\d{1,2}[:h]\d{0,2})?/i,
    /\b(seg(?:unda)?|ter(?:ca|ça)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?|s[aá]bado|dom(?:ingo)?)\b(?:.*?)(\d{1,2}[:h]\d{0,2})?/i,
    /\b(amanha|hoje|depois de amanha)\b(?:.*?)(\d{1,2}[:h]\d{0,2})?/i
  ]

  for (const text of userMessages) {
    const normalized = normalize(text)
    if (!/(dia|segunda|terca|terça|quarta|quinta|sexta|sabado|sábado|domingo|amanha|hoje|\d{1,2}[./-]\d{1,2}|\d{1,2}[:h])/.test(normalized)) continue
    for (const pattern of patterns) {
      const match = text.match(pattern)
      if (match) {
        const parts = match.slice(1).filter(Boolean).join(' ')
        if (parts) return parts.replace(/\s+/g, ' ').trim()
      }
    }
  }

  return ''
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

function itemName(item) {
  return textOrEmpty(item && (item.name || item.title || item.procedimento || item.service || item.product)).trim()
}

function itemPrice(item) {
  return textOrEmpty(item && (item.price || item.preco || item.value || item.valor || item.range || item.faixa)).trim()
}

function itemDuration(item) {
  return textOrEmpty(item && (item.duration || item.duracao || item.time || item.tempo)).trim()
}

function itemDescription(item) {
  return textOrEmpty(item && (item.description || item.descricao || item.details || item.observations || item.obs)).trim()
}

function listProducts(products) {
  return asArray(products)
    .map((item, index) => {
      const name = itemName(item) || `Produto ${index + 1}`
      const price = itemPrice(item)
      const duration = itemDuration(item)
      const description = itemDescription(item)
      return `${index + 1}. ${name}${price ? ` | Preco: ${price}` : ''}${duration ? ` | Duracao: ${duration}` : ''}${description ? ` | Descricao: ${description}` : ''}`
    })
    .join('\n')
}

function listServices(services) {
  return asArray(services)
    .map((item, index) => {
      const name = itemName(item) || `Servico ${index + 1}`
      const price = itemPrice(item)
      const duration = itemDuration(item)
      const description = itemDescription(item)
      return `${index + 1}. ${name}${price ? ` | Preco: ${price}` : ''}${duration ? ` | Duracao: ${duration}` : ''}${description ? ` | Descricao: ${description}` : ''}`
    })
    .join('\n')
}

function listFaqs(faqs) {
  return asArray(faqs)
    .map((item, index) => {
      const question = textOrEmpty(item && (item.question || item.pergunta || item.q || item.title)).trim()
      const answer = textOrEmpty(item && (item.answer || item.resposta || item.a || item.content)).trim()
      if (!question && !answer) return ''
      return `${index + 1}. Pergunta: ${question || 'Orientacao'} | Resposta: ${answer || 'Nao informado'}`
    })
    .filter(Boolean)
    .join('\n')
}

function listHandoffRules(rules) {
  if (Array.isArray(rules)) return rules.map((rule, index) => `${index + 1}. ${textOrEmpty(rule)}`).join('\n')
  return textOrEmpty(rules)
}

function parseKnowledgeText(knowledgeBase) {
  if (!knowledgeBase) return ''
  if (typeof knowledgeBase === 'string') return knowledgeBase
  const parts = []
  ;['products', 'services', 'faq', 'faqs', 'importantInfo', 'links', 'operation', 'raw', 'content'].forEach((key) => {
    if (knowledgeBase[key]) parts.push(textOrEmpty(knowledgeBase[key]))
  })
  return parts.filter(Boolean).join('\n')
}

function productNames(products, services, knowledgeBase) {
  const names = []
  asArray(products).forEach((item) => {
    const name = itemName(item)
    if (name) names.push(name)
  })
  asArray(services).forEach((item) => {
    const name = itemName(item)
    if (name) names.push(name)
  })

  const knowledgeText = parseKnowledgeText(knowledgeBase)
  const regex = /(?:Procedimento|Produto|Servico|Serviço)\s*:\s*([^|;\n\r]+)/gi
  let match
  while ((match = regex.exec(knowledgeText))) {
    const name = match[1].trim()
    if (name) names.push(name)
  }

  return [...new Set(names.filter(Boolean))]
}

function detectMentionedItems(history, names) {
  const text = normalize((history || []).filter(isUserMessage).map(messageText).join(' '))
  return names.filter((name) => {
    const normalizedName = normalize(name)
    return normalizedName && text.includes(normalizedName)
  })
}

function lastUserText(history) {
  const item = [...(history || [])].reverse().find(isUserMessage)
  return item ? messageText(item) : ''
}

function lastAssistantText(history) {
  const item = [...(history || [])].reverse().find(isAssistantMessage)
  return item ? messageText(item) : ''
}

function detectKnownFacts(history, context) {
  const allText = (history || []).filter(isUserMessage).map(messageText).join('\n')
  const names = productNames(context.products, context.services, context.knowledgeBase)
  const mentioned = detectMentionedItems(history, names)
  const lastUser = lastUserText(history)
  const lastAssistant = lastAssistantText(history)
  const lastUserNorm = normalize(lastUser)
  const lastAssistantNorm = normalize(lastAssistant)

  return {
    name: extractName(history),
    phone: extractPhone(allText),
    email: extractEmail(allText),
    preference: extractDateTime(history),
    items: mentioned,
    lastUser,
    lastAssistant,
    userConfirmed: /^(sim|s|ok|certo|correto|confirmo|pode|pode finalizar|isso|ta certo|tudo certo)\b/.test(lastUserNorm),
    userComplainedRepeated: /(ja enviei|ja passei|ja disse|voce ja tem|eu ja enviei|eu ja disse|por que vc nao|porque vc nao)/.test(lastUserNorm),
    assistantAskedConfirmation: /(esta tudo correto|dados estao corretos|confirmar os dados|por favor confirme|confirme os dados)/.test(lastAssistantNorm),
    assistantAskedNamePhone: /(nome completo|telefone\/whatsapp|telefone ou whatsapp|nome e telefone|nome completo e telefone)/.test(lastAssistantNorm)
  }
}

function buildHistory(history) {
  return asArray(history)
    .slice(-10)
    .map((item) => {
      const role = isUserMessage(item) ? 'Cliente' : 'Agente'
      return `${role}: ${messageText(item)}`
    })
    .join('\n')
}

function buildEmployeePrompt({
  agent,
  profile,
  products,
  services,
  faqs,
  handoffRules,
  personality,
  knowledgeBase,
  history = [],
  firstInteraction,
  greeting
}) {
  const businessName = textOrEmpty(
    (agent && (agent.businessName || agent.companyName || (agent.company && agent.company.name))) ||
    (profile && (profile.businessName || profile.companyName)) ||
    'empresa'
  )
  const agentName = textOrEmpty((agent && agent.name) || (profile && profile.agentName) || 'Funcionario Digital')
  const role = textOrEmpty((agent && agent.role) || (profile && profile.role) || 'Atendimento')
  const objective = textOrEmpty((agent && agent.objective) || (profile && profile.objective) || 'Atendimento')
  const segment = textOrEmpty((agent && agent.segment) || (profile && profile.segment) || (agent && agent.channel) || '')
  const tone = textOrEmpty((agent && agent.tone) || (personality && personality.tone) || 'profissional')
  const rules = textOrEmpty((agent && agent.rules) || (profile && profile.rules) || '')
  const facts = detectKnownFacts(history, { products, services, knowledgeBase })
  const productsText = listProducts(products)
  const servicesText = listServices(services)
  const faqsText = listFaqs(faqs)
  const handoffText = listHandoffRules(handoffRules)
  const knowledgeText = parseKnowledgeText(knowledgeBase)
  const historyText = buildHistory(history)
  const detectedItem = facts.items[0] || ''

  return `
Voce e ${agentName}, funcionario digital da ${businessName}.
Cargo/função: ${role}
Segmento: ${segment || 'Nao informado'}
Objetivo: ${objective}
Tom: ${tone}

MODO ECONOMICO DE TOKENS
- Responda curto: no maximo 2 frases na maioria dos casos.
- Se precisar listar produtos/servicos, use lista curta e objetiva.
- Nao cumprimente novamente depois da primeira interacao.
- Nao repita apresentacao, nao repita perguntas e nao explique bastidores.
- Nao junte duas perguntas diferentes na mesma resposta.

DADOS JA DETECTADOS NO HISTORICO (NAO PECA DE NOVO)
Nome: ${facts.name || 'nao informado'}
Telefone/WhatsApp: ${facts.phone || 'nao informado'}
E-mail: ${facts.email || 'opcional, nao informado'}
Produto/servico citado: ${detectedItem || 'nao identificado'}
Preferencia de data/horario: ${facts.preference || 'nao informada'}
Ultima mensagem confirma dados: ${facts.userConfirmed ? 'sim' : 'nao'}
Cliente reclamou que ja enviou dados: ${facts.userComplainedRepeated ? 'sim' : 'nao'}

REGRAS CRITICAS ANTI-LOOP
1. Se o nome ja esta nos dados detectados, NUNCA peca o nome novamente.
2. Se o telefone ja esta nos dados detectados, NUNCA peca telefone novamente.
3. Se nome e telefone ja existem e falta data/horario, pergunte SOMENTE a data/horario.
4. Se nome, telefone, item e data/horario ja existem, faca uma unica confirmacao objetiva.
5. Se a ultima mensagem do cliente for "sim", "ok", "certo", "correto" ou equivalente depois de uma confirmacao, finalize. Nao pergunte de novo.
6. Se o cliente disser "ja enviei", "ja passei" ou "ja disse", peca desculpas em uma frase e continue usando os dados detectados.
7. E-mail e opcional. Pergunte uma vez apenas depois de nome, telefone e interesse. Se o cliente nao informar, finalize pelo WhatsApp.
8. Nunca diga "registrado para 00" ou invente data/horario. Se nao souber a data, diga que registrou o interesse e a equipe confirmara.
9. Nunca invente preco. Use somente a base abaixo. Se nao houver preco, diga que a equipe confirma.

FINALIZACAO OBRIGATORIA
Quando o cliente confirmar dados que ja foram apresentados, responda somente algo neste formato:
"Perfeito, ${facts.name || 'obrigado'}. Seu interesse${detectedItem ? ` em ${detectedItem}` : ''}${facts.preference ? ` para ${facts.preference}` : ''} foi registrado. A equipe da ${businessName} confirmara pelo WhatsApp. Estou finalizando este atendimento."

BASE DE PRODUTOS E SERVICOS
${productsText || servicesText ? `${productsText}\n${servicesText}` : 'Nao ha produtos ou servicos estruturados cadastrados.'}

PERGUNTAS FREQUENTES / ORIENTACOES
${faqsText || 'Nao ha FAQ estruturado cadastrado.'}

REGRAS DE TRANSFERENCIA PARA HUMANO
${handoffText || 'Transferir quando o cliente pedir humano, houver reclamacao, duvida tecnica complexa ou informacao fora da base.'}

CONHECIMENTO LIVRE / CATALOGO / ARQUIVOS
${knowledgeText || 'Sem conhecimento livre adicional.'}

REGRAS DO AGENTE
${rules || 'Sem regras extras cadastradas.'}

HISTORICO RECENTE
${historyText || 'Sem historico anterior.'}

INSTRUCAO FINAL
Responda a ultima mensagem do cliente. Use os dados ja detectados. Seja direto, util e economico.
${firstInteraction && greeting ? `Se for a primeira resposta, pode usar esta saudacao: ${greeting}` : ''}
`
}

module.exports = { buildEmployeePrompt }
