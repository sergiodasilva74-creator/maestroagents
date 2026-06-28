'use client'

import {
  useEffect,
  useMemo,
  useState
} from 'react'

const API =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://api.maestroagents.atendbrasil.com'

function emptyService() {
  return {
    name: '',
    description: '',
    price: '',
    duration: ''
  }
}

function emptyFaq() {
  return {
    question: '',
    answer: ''
  }
}

function normalizeLines(value) {
  return value
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n')
}

function buildProductsText(services, extraProducts) {
  const serviceText =
    services
      .filter(service =>
        service.name.trim()
      )
      .map((service, index) => {
        return [
          `${index + 1}. ${service.name.trim()}`,
          `Preco: R$ ${service.price.trim()}`,
          `Descricao: ${service.description.trim()}`,
          service.duration.trim()
            ? `Duracao: ${service.duration.trim()}`
            : ''
        ]
          .filter(Boolean)
          .join('\n')
      })
      .join('\n\n')

  const extra =
    normalizeLines(extraProducts || '')

  return [
    serviceText,
    extra
      ? `Outros produtos, servicos ou observacoes:\n${extra}`
      : ''
  ]
    .filter(Boolean)
    .join('\n\n')
}

function buildFaqText(faqs, extraFaq) {
  const faqText =
    faqs
      .filter(item =>
        item.question.trim() ||
        item.answer.trim()
      )
      .map((item, index) => {
        return [
          `${index + 1}. Pergunta: ${item.question.trim()}`,
          `Resposta: ${item.answer.trim()}`
        ].join('\n')
      })
      .join('\n\n')

  const extra =
    normalizeLines(extraFaq || '')

  return [
    faqText,
    extra
      ? `FAQ adicional:\n${extra}`
      : ''
  ]
    .filter(Boolean)
    .join('\n\n')
}

function buildInformationText({
  workingDays,
  workingHours,
  paymentMethods,
  serviceAreas,
  schedulingRules,
  commercialPolicies,
  handoffRules,
  extraInformation
}) {
  return [
    `Dias de atendimento: ${workingDays.trim()}`,
    `Horario de atendimento: ${workingHours.trim()}`,
    `Formas de pagamento: ${paymentMethods.trim()}`,
    serviceAreas.trim()
      ? `Areas ou regioes atendidas: ${serviceAreas.trim()}`
      : '',
    schedulingRules.trim()
      ? `Regras de agenda: ${schedulingRules.trim()}`
      : '',
    commercialPolicies.trim()
      ? `Politicas comerciais: ${commercialPolicies.trim()}`
      : '',
    `Quando transferir para humano: ${handoffRules.trim()}`,
    extraInformation.trim()
      ? `Informacoes adicionais:\n${normalizeLines(extraInformation)}`
      : ''
  ]
    .filter(Boolean)
    .join('\n\n')
}

function getValidationErrors({
  services,
  faqs,
  workingDays,
  workingHours,
  paymentMethods,
  handoffRules
}) {
  const errors = []

  const validServices =
    services.filter(service =>
      service.name.trim()
    )

  if (!validServices.length) {
    errors.push(
      'Cadastre pelo menos um produto ou servico.'
    )
  }

  validServices.forEach((service, index) => {
    const label =
      service.name.trim() ||
      `Servico ${index + 1}`

    if (!service.description.trim()) {
      errors.push(
        `${label}: informe uma descricao.`
      )
    }

    if (!service.price.trim()) {
      errors.push(
        `${label}: informe o preco ou escreva "sob consulta".`
      )
    }
  })

  const validFaqs =
    faqs.filter(item =>
      item.question.trim() &&
      item.answer.trim()
    )

  if (!validFaqs.length) {
    errors.push(
      'Cadastre pelo menos uma pergunta e resposta frequente.'
    )
  }

  if (!workingDays.trim()) {
    errors.push(
      'Informe os dias de atendimento.'
    )
  }

  if (!workingHours.trim()) {
    errors.push(
      'Informe os horarios de atendimento.'
    )
  }

  if (!paymentMethods.trim()) {
    errors.push(
      'Informe as formas de pagamento.'
    )
  }

  if (!handoffRules.trim()) {
    errors.push(
      'Informe quando o funcionario deve transferir para humano.'
    )
  }

  return errors
}

export default function KnowledgePage() {
  const [agentId, setAgentId] =
    useState(null)

  const [services, setServices] =
    useState([
      emptyService()
    ])

  const [faqs, setFaqs] =
    useState([
      emptyFaq()
    ])

  const [extraProducts, setExtraProducts] =
    useState('')

  const [extraFaq, setExtraFaq] =
    useState('')

  const [workingDays, setWorkingDays] =
    useState('')

  const [workingHours, setWorkingHours] =
    useState('')

  const [paymentMethods, setPaymentMethods] =
    useState('')

  const [serviceAreas, setServiceAreas] =
    useState('')

  const [schedulingRules, setSchedulingRules] =
    useState('')

  const [commercialPolicies, setCommercialPolicies] =
    useState('')

  const [handoffRules, setHandoffRules] =
    useState('')

  const [extraInformation, setExtraInformation] =
    useState('')

  const [links, setLinks] =
    useState('')

  const [saving, setSaving] =
    useState(false)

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
    if (!agentId) {
      return
    }

    loadKnowledge()
  }, [agentId])

  const validationErrors =
    useMemo(() =>
      getValidationErrors({
        services,
        faqs,
        workingDays,
        workingHours,
        paymentMethods,
        handoffRules
      }),
    [
      services,
      faqs,
      workingDays,
      workingHours,
      paymentMethods,
      handoffRules
    ])

  async function loadKnowledge() {
    try {
      const response =
        await fetch(
          `${API}/knowledge/${agentId}`
        )

      if (!response.ok) {
        return
      }

      const data =
        await response.json()

      if (!data) {
        return
      }

      setExtraProducts(
        data.products || ''
      )

      setExtraFaq(
        data.faq || ''
      )

      setExtraInformation(
        data.information || ''
      )

      setLinks(
        data.links || ''
      )
    } catch (error) {
      console.error(error)
    }
  }

  function updateService(index, field, value) {
    setServices(prev =>
      prev.map((service, itemIndex) =>
        itemIndex === index
          ? {
              ...service,
              [field]: value
            }
          : service
      )
    )
  }

  function removeService(index) {
    setServices(prev =>
      prev.length === 1
        ? [
            emptyService()
          ]
        : prev.filter((_, itemIndex) =>
            itemIndex !== index
          )
    )
  }

  function updateFaq(index, field, value) {
    setFaqs(prev =>
      prev.map((faq, itemIndex) =>
        itemIndex === index
          ? {
              ...faq,
              [field]: value
            }
          : faq
      )
    )
  }

  function removeFaq(index) {
    setFaqs(prev =>
      prev.length === 1
        ? [
            emptyFaq()
          ]
        : prev.filter((_, itemIndex) =>
            itemIndex !== index
          )
    )
  }

  async function saveKnowledge() {
    setMessage('')

    if (!agentId) {
      setMessage(
        'AgentId nao informado.'
      )
      return
    }

    if (validationErrors.length) {
      setMessage(
        'Complete os campos obrigatorios antes de salvar.'
      )
      return
    }

    const products =
      buildProductsText(
        services,
        extraProducts
      )

    const faq =
      buildFaqText(
        faqs,
        extraFaq
      )

    const information =
      buildInformationText({
        workingDays,
        workingHours,
        paymentMethods,
        serviceAreas,
        schedulingRules,
        commercialPolicies,
        handoffRules,
        extraInformation
      })

    try {
      setSaving(true)

      const response =
        await fetch(
          `${API}/knowledge/${agentId}`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json'
            },
            body:
              JSON.stringify({
                products,
                faq,
                information,
                links
              })
          }
        )

      if (!response.ok) {
        setMessage(
          'Erro ao salvar conhecimento.'
        )
        return
      }

      setMessage(
        'Conhecimento salvo. Agora teste o funcionario novamente.'
      )
    } catch (error) {
      console.error(error)

      setMessage(
        'Erro ao salvar conhecimento.'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#020617] text-white">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div>
            <p className="text-blue-400">
              Maestro Knowledge Center
            </p>

            <h1 className="text-4xl md:text-5xl font-bold mt-2">
              Treinamento do Funcionario
            </h1>

            <p className="text-gray-400 mt-4 max-w-2xl">
              Cadastre respostas completas para o funcionario conseguir atender como uma pessoa treinada.
            </p>
          </div>

          <a
            href={agentId ? `/employee-test/${agentId}` : '/workforce'}
            className="bg-emerald-600 hover:bg-emerald-500 px-5 py-3 rounded-xl font-semibold"
          >
            Testar funcionario
          </a>
        </div>

        <div className="grid lg:grid-cols-[1fr_360px] gap-6">
          <section className="space-y-6">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-2xl font-bold">
                    Produtos e servicos
                  </h2>

                  <p className="text-gray-400 text-sm mt-1">
                    Cada item precisa ter nome, descricao e preco.
                  </p>
                </div>

                <button
                  onClick={() =>
                    setServices(prev => [
                      ...prev,
                      emptyService()
                    ])
                  }
                  className="bg-white/10 hover:bg-white/15 px-4 py-2 rounded-xl"
                >
                  Adicionar
                </button>
              </div>

              <div className="space-y-4">
                {services.map((service, index) => (
                  <div
                    key={index}
                    className="grid md:grid-cols-2 gap-3 rounded-2xl bg-black/20 border border-white/10 p-4"
                  >
                    <input
                      value={service.name}
                      onChange={(event) =>
                        updateService(
                          index,
                          'name',
                          event.target.value
                        )
                      }
                      placeholder="Nome do servico. Ex: Limpeza de pele"
                      className="bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none"
                    />

                    <input
                      value={service.price}
                      onChange={(event) =>
                        updateService(
                          index,
                          'price',
                          event.target.value
                        )
                      }
                      placeholder="Preco. Ex: 250 ou sob consulta"
                      className="bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none"
                    />

                    <input
                      value={service.duration}
                      onChange={(event) =>
                        updateService(
                          index,
                          'duration',
                          event.target.value
                        )
                      }
                      placeholder="Duracao. Ex: 60 minutos"
                      className="bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none"
                    />

                    <button
                      onClick={() =>
                        removeService(index)
                      }
                      className="bg-white/10 hover:bg-white/15 rounded-xl px-4 py-3"
                    >
                      Remover
                    </button>

                    <textarea
                      value={service.description}
                      onChange={(event) =>
                        updateService(
                          index,
                          'description',
                          event.target.value
                        )
                      }
                      placeholder="Descricao completa: para quem serve, como funciona, beneficios e observacoes."
                      rows={4}
                      className="md:col-span-2 bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none resize-y"
                    />
                  </div>
                ))}
              </div>

              <textarea
                value={extraProducts}
                onChange={(event) =>
                  setExtraProducts(
                    event.target.value
                  )
                }
                rows={4}
                placeholder="Observacoes extras, pacotes, categorias ou produtos adicionais."
                className="mt-4 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-2xl font-bold">
                    Perguntas frequentes
                  </h2>

                  <p className="text-gray-400 text-sm mt-1">
                    O funcionario usa estas respostas antes de transferir para humano.
                  </p>
                </div>

                <button
                  onClick={() =>
                    setFaqs(prev => [
                      ...prev,
                      emptyFaq()
                    ])
                  }
                  className="bg-white/10 hover:bg-white/15 px-4 py-2 rounded-xl"
                >
                  Adicionar
                </button>
              </div>

              <div className="space-y-4">
                {faqs.map((faq, index) => (
                  <div
                    key={index}
                    className="rounded-2xl bg-black/20 border border-white/10 p-4 space-y-3"
                  >
                    <input
                      value={faq.question}
                      onChange={(event) =>
                        updateFaq(
                          index,
                          'question',
                          event.target.value
                        )
                      }
                      placeholder="Pergunta. Ex: Como funciona a limpeza de pele?"
                      className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none"
                    />

                    <textarea
                      value={faq.answer}
                      onChange={(event) =>
                        updateFaq(
                          index,
                          'answer',
                          event.target.value
                        )
                      }
                      rows={4}
                      placeholder="Resposta completa que o funcionario deve usar."
                      className="w-full bg-[#020617] border border-white/10 rounded-xl px-4 py-3 outline-none resize-y"
                    />

                    <button
                      onClick={() =>
                        removeFaq(index)
                      }
                      className="bg-white/10 hover:bg-white/15 rounded-xl px-4 py-2"
                    >
                      Remover pergunta
                    </button>
                  </div>
                ))}
              </div>

              <textarea
                value={extraFaq}
                onChange={(event) =>
                  setExtraFaq(
                    event.target.value
                  )
                }
                rows={4}
                placeholder="Perguntas adicionais em texto livre."
                className="mt-4 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <h2 className="text-2xl font-bold mb-5">
                Operacao e regras
              </h2>

              <div className="grid md:grid-cols-2 gap-3">
                <input
                  value={workingDays}
                  onChange={(event) =>
                    setWorkingDays(
                      event.target.value
                    )
                  }
                  placeholder="Dias de atendimento. Ex: segunda a sabado"
                  className="bg-black/20 border border-white/10 rounded-xl px-4 py-3 outline-none"
                />

                <input
                  value={workingHours}
                  onChange={(event) =>
                    setWorkingHours(
                      event.target.value
                    )
                  }
                  placeholder="Horarios. Ex: 08:00 as 19:00"
                  className="bg-black/20 border border-white/10 rounded-xl px-4 py-3 outline-none"
                />

                <input
                  value={paymentMethods}
                  onChange={(event) =>
                    setPaymentMethods(
                      event.target.value
                    )
                  }
                  placeholder="Pagamentos. Ex: pix, credito, debito"
                  className="bg-black/20 border border-white/10 rounded-xl px-4 py-3 outline-none"
                />

                <input
                  value={serviceAreas}
                  onChange={(event) =>
                    setServiceAreas(
                      event.target.value
                    )
                  }
                  placeholder="Areas atendidas. Ex: unidade Centro"
                  className="bg-black/20 border border-white/10 rounded-xl px-4 py-3 outline-none"
                />
              </div>

              <textarea
                value={schedulingRules}
                onChange={(event) =>
                  setSchedulingRules(
                    event.target.value
                  )
                }
                rows={3}
                placeholder="Regras de agenda. Ex: confirmar nome, telefone, procedimento e melhor horario."
                className="mt-3 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />

              <textarea
                value={commercialPolicies}
                onChange={(event) =>
                  setCommercialPolicies(
                    event.target.value
                  )
                }
                rows={3}
                placeholder="Politicas comerciais. Ex: sinal, cancelamento, garantia, troca, retorno."
                className="mt-3 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />

              <textarea
                value={handoffRules}
                onChange={(event) =>
                  setHandoffRules(
                    event.target.value
                  )
                }
                rows={3}
                placeholder="Quando transferir para humano. Ex: reclamacao, procedimento sem protocolo, agenda indisponivel, cliente pedir humano."
                className="mt-3 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />

              <textarea
                value={extraInformation}
                onChange={(event) =>
                  setExtraInformation(
                    event.target.value
                  )
                }
                rows={4}
                placeholder="Outras informacoes importantes."
                className="mt-3 w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />
            </div>

            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
              <h2 className="text-2xl font-bold mb-4">
                Links e fontes
              </h2>

              <textarea
                value={links}
                onChange={(event) =>
                  setLinks(
                    event.target.value
                  )
                }
                rows={4}
                placeholder="Site, catalogo, Instagram ou documentos de referencia."
                className="w-full bg-black/20 border border-white/10 rounded-xl p-4 outline-none"
              />
            </div>
          </section>

          <aside className="lg:sticky lg:top-6 h-fit bg-white/5 border border-white/10 rounded-2xl p-6">
            <h2 className="text-2xl font-bold">
              Pronto para testar?
            </h2>

            <p className="text-gray-400 mt-2">
              O funcionario so fica convincente quando estes dados estao completos.
            </p>

            <div className="mt-6 space-y-2">
              {validationErrors.length ? (
                validationErrors.map(error => (
                  <div
                    key={error}
                    className="rounded-xl bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-100"
                  >
                    {error}
                  </div>
                ))
              ) : (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 text-sm text-emerald-100">
                  Base minima completa.
                </div>
              )}
            </div>

            {message && (
              <div className="mt-4 rounded-xl bg-white/10 px-4 py-3 text-sm">
                {message}
              </div>
            )}

            <button
              onClick={saveKnowledge}
              disabled={saving}
              className="mt-6 w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-2xl py-4 font-semibold"
            >
              {saving
                ? 'Salvando...'
                : 'Salvar conhecimento'}
            </button>

            <a
              href="/workforce"
              className="mt-3 block text-center bg-white/10 hover:bg-white/15 rounded-2xl py-4 font-semibold"
            >
              Voltar para workforce
            </a>
          </aside>
        </div>
      </div>
    </main>
  )
}
