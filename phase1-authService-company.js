const prisma = require('../plugins/prisma')
const bcrypt = require('bcryptjs')

function sanitizeUser(user) {
  if (!user) return null

  const { password, ...safeUser } = user
  return safeUser
}

async function register(data) {
  const name = String(data.name || '').trim()
  const email = String(data.email || '').trim().toLowerCase()
  const password = String(data.password || '')
  const companyName = String(data.companyName || data.company || '').trim()
  const segment = String(data.segment || '').trim()

  if (!name || !email || !password || !companyName) {
    throw new Error('Informe nome, e-mail, senha e nome da empresa.')
  }

  const existingUser = await prisma.user.findUnique({
    where: { email }
  })

  if (existingUser) {
    throw new Error('Este e-mail ja esta cadastrado.')
  }

  const hashedPassword = await bcrypt.hash(password, 10)

  const company = await prisma.company.create({
    data: {
      name: companyName,
      segment: segment || null,
      users: {
        create: {
          name,
          email,
          password: hashedPassword
        }
      }
    },
    include: {
      users: true
    }
  })

  const user = company.users[0]

  return sanitizeUser({
    ...user,
    company
  })
}

async function login(data) {
  const email = String(data.email || '').trim().toLowerCase()
  const password = String(data.password || '')

  if (!email || !password) {
    throw new Error('Informe e-mail e senha.')
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      company: true
    }
  })

  if (!user) {
    throw new Error('Usuario nao encontrado.')
  }

  const passwordMatch = await bcrypt.compare(password, user.password)

  if (!passwordMatch) {
    throw new Error('Senha invalida.')
  }

  return sanitizeUser(user)
}

module.exports = {
  register,
  login
}
