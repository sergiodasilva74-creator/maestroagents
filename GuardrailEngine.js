const blockedTerms = [
  'xing',
  'ofend',
  'humilh',
  'ameac',
  'engan',
  'mentir',
  'fraud',
  'golpe',
  'odio',
  'racis',
  'preconceito',
  'burra',
  'burro',
  'idiota',
  'imbecil'
]

const allowedTones = [
  'profissional',
  'formal',
  'amigavel',
  'amigável',
  'executivo',
  'consultivo',
  'humanizado'
]

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function hasBlockedTerm(value) {
  const text =
    normalize(value)

  return blockedTerms.some(term =>
    text.includes(term)
  )
}

function validateTone(value) {
  const text =
    normalize(value)

  return allowedTones.some(tone =>
    text === normalize(tone)
  )
}

function validateRule(value) {
  const text =
    normalize(value)

  if (!text || text.length < 4) {
    return false
  }

  if (hasBlockedTerm(text)) {
    return false
  }

  return true
}

function validateMessage(value) {
  return !hasBlockedTerm(value)
}

module.exports = {
  validateTone,
  validateRule,
  validateMessage
}
