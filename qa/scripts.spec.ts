import assert from 'node:assert/strict'
import {test} from 'node:test'
import {existsSync, readFileSync, readdirSync} from 'node:fs'

const dir = new URL('./', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('scripts.json', dir), 'utf8'))
const listed = new Set([...manifest.modules, ...manifest.tools, ...Object.keys(manifest.scripts)])

test('every Chrome script is listed in qa/scripts.json for pnpm qa', () => {
  const chrome = readdirSync(dir).filter(f => f.endsWith('.mjs'))
    .filter(f => /from '\.\/(harness|mount|servers)\.mjs'/.test(readFileSync(new URL(f, dir), 'utf8')))
    .map(f => f.slice(0, -4))
  assert.deepEqual(chrome.filter(n => !listed.has(n)), [], 'add these to qa/scripts.json "scripts" ("modules" for shared code, "tools" for runners)')
})

test('qa/scripts.json names only existing files with known fields', () => {
  for (const name of listed) assert.ok(existsSync(new URL(name + '.mjs', dir)), name + '.mjs is missing')
  const fields = new Set(['args', 'timing', 'smoke', 'manual', 'known'])
  for (const [name, entry] of Object.entries(manifest.scripts)) {
    for (const key of Object.keys(entry as object)) assert.ok(fields.has(key), `${name}: unknown field ${key}`)
    if('known' in (entry as object)){
      const {reason,renderer,assertion}=manifest.scripts[name].known
      assert.ok(reason&&renderer&&assertion,name+' needs a reason, renderer and assertion')
      assert.doesNotThrow(()=>new RegExp(assertion))
    }
    assert.ok(![...manifest.modules, ...manifest.tools].includes(name), name + ' is listed twice')
  }
})
