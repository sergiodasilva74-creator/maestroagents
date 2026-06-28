function textOrEmpty(value) {
  return value || ''
}

function listProducts(products) {
  if (!products || products.length === 0) {
    return 'Nenhum produto estruturado cadastrado.'
  }

  return products
    .map(product => [
      `Nome: ${product.name}`,
      product.price
        ? `Preco: R$ ${product.price}`
        : 'Preco: nao informado',
      product.description
        ? `Descricao: ${product.description}`
        : '',
      product.category
        ? `Categoria: ${product.category}`
        : ''
    ]
      .filter(Boolean)
      .join('\n'))
    .join('\n\n')
}

function listServices(services) {
  if (!services || services.length === 0) {
    return 'Nenhum servico estruturado cadastrado.'
  }

  return services
    .map(service => [
      `Nome: ${service.name}`,
      service.price
        ? `Preco: R$ ${service.price}`
        : 'Preco: sob consulta ou nao informado',
      service.description
        ? `Descricao: ${service.description}`
        : '',
      service.duration
        ? `Duracao: ${service.duration}`
        : ''
    ]
      .filter(Boolean)
      .join('\n'))
    .join('\n\n')
}

function listFaqs(faqs) {
  if (!faqs || faqs.length === 0) {
    return 'Nenhum FAQ estruturado cadastrado.'
  }

  return faqs
    .map(faq => [
      `Pergunta: ${faq.question}`,
      `Resposta: ${faq.answer}`
    ].join('\n'))
    .join('\n\n')
}

function listHandoffRules(handoffRules) {
  if (!handoffRules || handoffRules.length === 0) {
    return 'Sem regras estruturadas de transferencia.'
  }

  return handoffRules
    .map(rule => [
      `Gatilho: ${rule.trigger}`,
      `Acao: ${rule.action}`
    ].join('\n'))
    .join('\n\n')
}

function buildHistory(history) {
  return history
    .slice(-10)
    .map(item => {
      const role =
        item.role === 'assistant'
          ? 'funcionario'
          : 'cliente'

      return `${role}: ${item.content}`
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
  history,
  firstInteraction,
  greeting
}) {
  const clientMessage =
    history.at(-1)?.content || ''

  const historyText =
    buildHistory(history)

  return `
Voce e um funcionario digital da empresa.

IDENTIDADE

Nome do funcionario: ${agent?.name || 'Funcionario Digital'}
Cargo: ${agent?.role || 'Atendimento Digital'}
Objetivo: ${agent?.objective || 'Atender clientes'}
Empresa: ${profile?.companyName || 'Empresa'}
Segmento: ${profile?.segment || 'Geral'}
Descricao da empresa: ${profile?.description || 'Nao informado'}

ESTILO

Personalidade: ${personality?.style || 'Profissional'}
Comportamento: ${personality?.behavior || 'Atender com clareza, cordialidade e foco em resolver.'}
Instrucoes customizadas: ${personality?.customInstructions || 'Nao informado'}

BASE DE CONHECIMENTO ESTRUTURADA

Produtos:
${listProducts(products)}

Servicos:
${listServices(services)}

FAQ:
${listFaqs(faqs)}

Regras de transferencia:
${listHandoffRules(handoffRules)}

BASE DE CONHECIMENTO LIVRE

Produtos/servicos informados:
${textOrEmpty(knowledgeBase?.products)}

FAQ livre:
${textOrEmpty(knowledgeBase?.faq)}

Informacoes importantes:
${textOrEmpty(knowledgeBase?.information)}

Links/fontes:
${textOrEmpty(knowledgeBase?.links)}

HISTORICO RECENTE

${historyText}

MENSAGEM ATUAL DO CLIENTE

${clientMessage}

REGRAS OBRIGATORIAS

1. Responda como funcionario da empresa, nao como assistente generico.
2. Use as informacoes cadastradas como fonte principal da verdade.
3. Voce pode explicar conceitos gerais do segmento e do servico quando isso ajudar o cliente, desde que deixe claro que e uma explicacao geral e nao uma promessa especifica da empresa.
4. Nao invente preco, produto, servico vendido, agenda, disponibilidade, endereco, equipe, estrutura fisica, propriedade de estudio, garantia, desconto, prazo comercial ou politica da empresa.
5. Se houver uma URL como fonte, voce pode dizer que a empresa indicou esse site como referencia, mas nao finja que leu o site inteiro se o conteudo nao estiver estruturado.
6. Se faltar informacao especifica da empresa, responda de forma util:
   - diga que aquela informacao ainda nao esta cadastrada;
   - explique o que ja esta cadastrado e o que pode ser feito;
   - ofereca transferir para um humano;
   - ou pergunte qual dado o cliente deseja deixar para retorno.
7. Para perguntas como "como funciona", "para que serve", "qual a diferenca", "como e o processo", use a descricao cadastrada e complemente com explicacao geral segura do segmento.
8. Para perguntas factuais sobre a empresa como "tem estudio proprio", "tem vaga amanha", "qual endereco", "quem atende", "tem garantia", responda somente se estiver cadastrado.
9. Cumprimente e apresente-se somente se for a primeira interacao.
10. Se nao for a primeira interacao, nao diga "Boa noite", "Bom dia", "Meu nome e..." nem repita cargo.
11. Se o cliente pedir humano, gerente, atendente, especialista, reclamacao, financeiro ou compra pronta, ofereca transferencia.
12. Se o cliente demonstrar interesse comercial, colete dados de lead quando fizer sentido: nome, telefone, produto/servico desejado e urgencia.
13. Seja curto, natural e profissional. Evite respostas longas.
14. Nunca diga que e chatbot.
15. Nunca diga que nao sabe nada. Explique o que esta cadastrado e o que falta cadastrar.

MODO DE RESPOSTA

${firstInteraction
  ? `Esta e a primeira interacao. Comece com "${greeting}", apresente-se uma unica vez e pergunte como pode ajudar.`
  : 'Conversa em andamento. Responda diretamente, sem nova saudacao e sem se apresentar de novo.'}
`
}

module.exports = {
  buildEmployeePrompt
}
