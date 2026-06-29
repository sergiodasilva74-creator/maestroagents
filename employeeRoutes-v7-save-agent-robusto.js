const prisma =
  require('../lib/prisma')

function cleanText(value) {
  if (value === undefined || value === null) {
    return undefined
  }

  return String(value)
}

function cleanUpdate(data) {
  return Object.fromEntries(
    Object.entries(data || {})
      .filter(([, value]) =>
        value !== undefined
      )
  )
}

async function safeUpdateMany(delegate, args) {
  if (!delegate || typeof delegate.updateMany !== 'function') {
    return
  }

  try {
    await delegate.updateMany(args)
  } catch {}
}

async function syncAgentHistoryName(currentAgent, nextName) {
  if (!nextName || nextName === currentAgent.name) {
    return
  }

  const where = {
    companyId:
      currentAgent.companyId,
    agentName:
      currentAgent.name
  }

  await safeUpdateMany(
    prisma.lead,
    {
      where,
      data: {
        agentName:
          nextName
      }
    }
  )

  await safeUpdateMany(
    prisma.handoff,
    {
      where,
      data: {
        agentName:
          nextName
      }
    }
  )

  await safeUpdateMany(
    prisma.conversation,
    {
      where,
      data: {
        agentName:
          nextName
      }
    }
  )
}

async function updateEmployeeHandler(request, reply) {
  const id =
    Number(request.params.id)

  if (!Number.isInteger(id) || id <= 0) {
    return reply
      .code(400)
      .send({
        success: false,
        error:
          'Id invalido.'
      })
  }

  try {
    const current =
      await prisma.agent.findUnique({
        where: {
          id
        }
      })

    if (!current) {
      return reply
        .code(404)
        .send({
          success: false,
          error:
            'Funcionario nao encontrado.'
        })
    }

    const body =
      request.body || {}

    const agentData =
      cleanUpdate({
        name:
          cleanText(body.name),
        role:
          cleanText(body.role),
        objective:
          cleanText(body.objective),
        status:
          cleanText(body.status)
      })

    const profileData =
      cleanUpdate({
        companyName:
          cleanText(body.companyName),
        segment:
          cleanText(body.segment),
        description:
          cleanText(body.description),
        phone:
          cleanText(body.phone),
        email:
          cleanText(body.email),
        website:
          cleanText(body.website)
      })

    const personalityData =
      cleanUpdate({
        style:
          cleanText(body.personalityStyle),
        behavior:
          cleanText(body.personalityBehavior),
        customInstructions:
          cleanText(body.customInstructions)
      })

    try {
      await syncAgentHistoryName(
        current,
        agentData.name
      )
    } catch (historyError) {
      request.log.warn(
        {
          err:
            historyError
        },
        'Nao foi possivel sincronizar historico do agente.'
      )
    }

    const updatedAgent =
      Object.keys(agentData).length
        ? await prisma.agent.update({
            where: {
              id
            },
            data:
              agentData
          })
        : current

    if (Object.keys(profileData).length) {
      const existingProfile =
        await prisma.agentProfile.findUnique({
          where: {
            agentId:
              id
          }
        })

      if (existingProfile) {
        await prisma.agentProfile.update({
          where: {
            agentId:
              id
          },
          data:
            profileData
        })
      } else {
        await prisma.agentProfile.create({
          data: {
            agentId:
              id,
            companyName:
              profileData.companyName || 'Empresa',
            segment:
              profileData.segment || null,
            description:
              profileData.description || null,
            phone:
              profileData.phone || null,
            email:
              profileData.email || null,
            website:
              profileData.website || null
          }
        })
      }
    }

    if (Object.keys(personalityData).length) {
      const existingPersonality =
        await prisma.agentPersonality.findUnique({
          where: {
            agentId:
              id
          }
        })

      if (existingPersonality) {
        await prisma.agentPersonality.update({
          where: {
            agentId:
              id
          },
          data:
            personalityData
        })
      } else {
        await prisma.agentPersonality.create({
          data: {
            agentId:
              id,
            style:
              personalityData.style || 'Consultivo',
            behavior:
              personalityData.behavior || null,
            customInstructions:
              personalityData.customInstructions || null
          }
        })
      }
    }

    const freshAgent =
      await prisma.agent.findUnique({
        where: {
          id
        },
        include: {
          profile: true,
          personality: true,
          knowledgeBase: true,
          products: true,
          services: true,
          faqs: true,
          handoffRules: true,
          schedules: true
        }
      })

    return {
      success: true,
      agent:
        freshAgent || updatedAgent
    }
  } catch (error) {
    request.log.error(error)

    return reply
      .code(500)
      .send({
        success: false,
        error:
          error.message ||
          'Erro ao salvar dados do agente.'
      })
  }
}

async function routes(fastify) {

  fastify.get(
    '/employee/:id',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      const employee =
        await prisma.agent.findUnique({
          where: {
            id
          },
          include: {
            profile: true,
            personality: true,
            knowledgeBase: true,
            products: true,
            services: true,
            faqs: true,
            handoffRules: true,
            schedules: true
          }
        })

      if (!employee) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario nao encontrado.'
          })
      }

      return employee
    }
  )

  fastify.patch(
    '/employee/:id',
    updateEmployeeHandler
  )

  fastify.put(
    '/employee/:id',
    updateEmployeeHandler
  )

  fastify.post(
    '/employee/:id/update',
    updateEmployeeHandler
  )

  fastify.post(
    '/employee/:id/deactivate',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      try {
        const agent =
          await prisma.agent.update({
            where: {
              id
            },
            data: {
              status:
                'inactive'
            }
          })

        return {
          success: true,
          message:
            'Funcionario desativado. Conversas, leads e conhecimento foram preservados.',
          agent
        }
      } catch (error) {
        request.log.error(error)

        return reply
          .code(500)
          .send({
            success: false,
            error:
              error.message ||
              'Erro ao desativar funcionario.'
          })
      }
    }
  )

  fastify.post(
    '/employee/:id/activate',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      try {
        const agent =
          await prisma.agent.update({
            where: {
              id
            },
            data: {
              status:
                'online'
            }
          })

        return {
          success: true,
          agent
        }
      } catch (error) {
        request.log.error(error)

        return reply
          .code(500)
          .send({
            success: false,
            error:
              error.message ||
              'Erro ao ativar funcionario.'
          })
      }
    }
  )

  fastify.delete(
    '/employee/:id',
    async (request, reply) => {
      const id =
        Number(request.params.id)

      if (!Number.isInteger(id) || id <= 0) {
        return reply
          .code(400)
          .send({
            success: false,
            error:
              'Id invalido.'
          })
      }

      try {
        const agent =
          await prisma.agent.update({
            where: {
              id
            },
            data: {
              status:
                'inactive'
            }
          })

        return {
          success: true,
          message:
            'Funcionario desativado. Conversas, leads e conhecimento foram preservados.',
          agent
        }
      } catch (error) {
        request.log.error(error)

        return reply
          .code(500)
          .send({
            success: false,
            error:
              error.message ||
              'Erro ao desativar funcionario.'
          })
      }
    }
  )

}

module.exports = routes
