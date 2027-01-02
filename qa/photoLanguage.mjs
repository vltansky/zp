import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

const run = promisify(execFile)
// Checked on 268 changelog pictures: Ukrainian ones reached 6 words (shop signs, car badges), English ones started at 15.
const limit = 10

// Words of the English interface recognised in a picture. City signs give a few, an English menu gives dozens.
export async function englishWords(texts) {
  const dictionaries = await import('../src/en/index.ts')
  const words = text => String(text).toLowerCase().match(/[a-z]{4,}/g) ?? []
  const known = new Set(Object.values(dictionaries).flatMap(d => Object.values(d)).flatMap(words))
  return [...new Set(texts.flatMap(words))].filter(word => known.has(word))
}

// The changelog page and the Telegram post are in Ukrainian, so their pictures must be too.
export async function checkPhotoLanguage(files, {ocr = 'tesseract', warn = console.warn} = {}) {
  let texts
  try {
    texts = await Promise.all(files.map(async file => (await run(ocr,[file,'-','--psm','11'],{maxBuffer:1e7})).stdout))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    warn('Language of the picture is NOT checked: tesseract is missing (brew install tesseract). Open the picture and make sure the interface is in Ukrainian.')
    return
  }
  const words = await englishWords(texts)
  if (words.length >= limit)
    throw new Error('The picture shows the English interface (' + words.slice(0,8).join(', ') +
      '). Take the shots again in Ukrainian: open the game without ?lang=en or with ?lang=uk.')
}
