const RandExp = require('randexp')

let helpers = {}

helpers.generateValidateFieldCases = (VALIDATE_FIELDS) => {
  const cases = []
  for (const fieldConfig of VALIDATE_FIELDS) {
    if (fieldConfig.isRequired) {
      cases.push({
        description: `should return error [${fieldConfig.message}] if ${fieldConfig.field} is missing`,
        genInvalidData: (data) => {
          data[fieldConfig.field] = ''
          return data
        },
        message: fieldConfig.message,
      })
    }
    if (fieldConfig.minLength) {
      cases.push({
        description: `should return error [${fieldConfig.message}] if ${fieldConfig.field} is shorter than ${fieldConfig.minLength}`,
        genInvalidData: (data) => {
          data[fieldConfig.field] = 'a'.repeat(
            fieldConfig.minLength - 1
          )
          return data
        },
        message: fieldConfig.message,
      })
    }
    if (fieldConfig.maxLength) {
      cases.push({
        description: `should return error [${fieldConfig.message}] if ${fieldConfig.field} is longer than ${fieldConfig.maxLength}`,
        genInvalidData: (data) => {
          data[fieldConfig.field] = 'a'.repeat(
            fieldConfig.maxLength + 1
          )
          return data
        },
        message: fieldConfig.message,
      })
    }
    if (fieldConfig.regex) {
      const regex =
        Config?.data?.REGEX_RULE?.subConfigs?.[fieldConfig.regex]?.value
      if (regex) {
        cases.push({
          description: `should return error [${fieldConfig.message}] if ${fieldConfig.field} does not match regex rule ${regex}`,
          genInvalidData: (data) => {
						data[fieldConfig.field] = generateInvalidString(regex)
						return data
					},
          message: fieldConfig.message,
        })
      }
    }
  }
  return cases
}

helpers.generateUniqueFieldCases = (UNIQUE_FIELDS) => {
  const cases = []
  for (const fieldConfig of UNIQUE_FIELDS) {
    cases.push({
      description: `should return error [${fieldConfig.message}] if a record with ${fieldConfig.field} field is already exists in database`,
      genInvalidData: (data, uniqueData) => {
        data[fieldConfig.field] = uniqueData[fieldConfig.field]
        return data
      },
      message: fieldConfig.message,
    })
  }
  return cases
}

module.exports = helpers

const generateInvalidString = (regex) => {
  const validString = new RandExp(regex).gen()
  let invalidString = validString
  const characterPools = [
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    'abcdefghijklmnopqrstuvwxyz',
    '0123456789',
    '!@#$%^&*()_+[]{}|;:,.<>?`~ ',
  ]
  const maxAttempts = 100
  let attempts = 0
  const regexInstance = new RegExp(regex)

  while (regexInstance.test(invalidString) && attempts < maxAttempts) {
    const randomPool =
      characterPools[Math.floor(Math.random() * characterPools.length)]
    const randomChar = randomPool.charAt(
      Math.floor(Math.random() * randomPool.length)
    )
    invalidString += randomChar
    attempts++
  }

  if (attempts >= maxAttempts) {
    return 'I 	N V @ L 1 D  !'
  }

  return invalidString
}
