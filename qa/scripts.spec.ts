import assert from 'node:assert/strict'
import {test} from 'node:test'
import {execFileSync} from 'node:child_process'
import {existsSync, globSync, readFileSync, readdirSync} from 'node:fs'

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
  const fields = new Set(['args', 'timing', 'smoke', 'manual', 'known', 'long', 'turns', 'sweep', 'owners'])
  const repoFiles = globSync('{src,data,qa}/**/*')
  for (const [name, entry] of Object.entries(manifest.scripts)) {
    const meta = entry as Record<string, unknown>
    for (const key of Object.keys(meta)) assert.ok(fields.has(key), `${name}: unknown field ${key}`)
    if('known' in meta){
      const {reason,renderer,assertion}=manifest.scripts[name].known
      assert.ok(reason&&renderer&&assertion,name+' needs a reason, renderer and assertion')
      assert.doesNotThrow(()=>new RegExp(assertion))
    }
    if('sweep' in meta) assert.equal(typeof meta.sweep, 'boolean', `${name}: sweep must be boolean`)
    if('owners' in meta){
      assert.ok(Array.isArray(meta.owners) && meta.owners.length > 0, `${name}: owners must be a non-empty array`)
      for(const prefix of meta.owners){
        assert.equal(typeof prefix, 'string', `${name}: owner prefix must be a string`)
        assert.ok(repoFiles.some(f => f.startsWith(prefix)), `${name}: owner prefix "${prefix}" matches no file`)
      }
    }
    assert.ok(![...manifest.modules, ...manifest.tools].includes(name), name + ' is listed twice')
  }
})

test('parallel QA starts long surveys first and keeps timed checks last',()=>{
  const plan=(jobs:string)=>execFileSync(process.execPath,[
    'qa/run.mjs','streaming','roads','retailSurvey','gate','--jobs',jobs,'--dry',
  ],{encoding:'utf8'}).trim().split('\n').map(line=>line.trim().split(/\s+/)[0])
  assert.deepEqual(plan('1'),['roads','retailSurvey','gate','streaming'])
  assert.deepEqual(plan('2'),['retailSurvey','roads','gate','streaming'])
})

test('HUD styles use UI coverage, not the word game in a path variable or comment',async()=>{
  const {mentionsSource}=await import('./browserSelection.mjs')
  assert.equal(mentionsSource('src/game.css','retailSurvey','const [out,game]=args'),false)
  assert.equal(mentionsSource('src/game.css','layerAudit','// the shipped game'),false)
  assert.equal(mentionsSource('src/game.css','mobile',''),true)
  assert.equal(mentionsSource('src/game.css','other','getComputedStyle(menu)'),true)
  assert.equal(mentionsSource('src/game.css','other','read("src/game.css")'),true)
  assert.equal(mentionsSource('src/traffic.ts','other','sim.traffic'),true)
  assert.equal(mentionsSource('src/game.ts','other','sim.game'),true)
})
