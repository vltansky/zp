// Resolves local @import rules in src/game.css so build.mjs and Playwright
// mount helpers receive the same combined stylesheet Vite serves.
import {readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'

const importLine=/^\s*@import\s+['"]([^'"]+)['"]\s*;\r?\n?/gm

export async function readGameCss(entry='src/game.css'){
  const full=resolve(entry)
  const raw=await readFile(full,'utf8')
  const parts=[]
  let last=0
  for(const match of raw.matchAll(importLine)){
    parts.push(raw.slice(last,match.index))
    const target=resolve(dirname(full),match[1])
    let imported=await readGameCss(target)
    if(match[1].startsWith('./styles/'))imported=imported.replaceAll('../../assets/','../assets/')
    parts.push(imported)
    last=match.index+match[0].length
  }
  parts.push(raw.slice(last))
  return parts.join('')
}
