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

    return {
      success: true,
      agent:
        updatedAgent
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

      const agent =
        await prisma.agent.findUnique({
          where: {
            id
          }
        })

      if (!agent) {
        return reply
          .code(404)
          .send({
            success: false,
            error:
              'Funcionario nao encontrado.'
          })
      }

      try {
        const sessions =
          await prisma.chatSession.findMany({
            where: {
              agentId:
                id
            },
            select: {
              id: true
            }
          })

        const sessionIds =
          sessions.map(session =>
            session.id
          )

        await prisma.chatMessage.deleteMany({
          where: {
            sessionId: {
              in:
                sessionIds
            }
          }
        })

        await prisma.chatSession.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentKnowledgeBase.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentKnowledge.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentPersonality.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentProfile.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentSchedule.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentProduct.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentService.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentFaq.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.agentHandoffRule.deleteMany({
          where: {
            agentId:
              id
          }
        })

        await prisma.lead.deleteMany({
          where: {
            companyId:
              agent.companyId,
            agentName:
              agent.name
          }
        })

        await prisma.agent.delete({
          where: {
            id
          }
        })

        return {
          success: true
        }
      } catch (error) {
        request.log.error(error)

        return reply
          .code(500)
          .send({
            success: false,
            error:
              error.message ||
              'Erro ao excluir funcionario.'
          })
      }
    }
  )

}

module.exports = routes
