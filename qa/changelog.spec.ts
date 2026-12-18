import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync, readdirSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {addChange, readChanges, changelog} from '../changelog.mjs'

test('agents can independently add entries without updating an index', () => {
  const dir = mkdtempSync(join(tmpdir(),'zp-changes-'))
  const first = addChange('Перша зміна',dir)
  const second = addChange('Друга зміна',dir)
  assert.notEqual(first,second)
  assert.equal(readdirSync(dir).length,2)
  assert.deepEqual(new Set(readChanges(dir).map(item => item.text)),new Set(['Перша зміна','Друга зміна']))
  assert.throws(() => addChange('  ',dir), /one line/)
  assert.throws(() => addChange('a\nb',dir), /one line/)
  writeFileSync(first,'- a\n- b')
  assert.throws(() => readChanges(dir), /Markdown bullet/)
})

test('reject impossible dates and sort by date then UUID', () => {
  const dir = mkdtempSync(join(tmpdir(),'zp-changes-'))
  for (const [date,num] of [['2026-01-01',3],['2026-02-01',1],['2026-02-01',2]]) {
    writeFileSync(join(dir,`${date}-${num}0000000-0000-4000-8000-000000000000.md`),'- '+num)
  }
  assert.deepEqual(readChanges(dir).map(item => item.text),['2','1','3'])
  writeFileSync(join(dir,'2026-02-30-00000000-0000-4000-8000-000000000000.md'),'- invalid')
  assert.throws(() => readChanges(dir), /filename/)
})

test('every checked-in fragment appears in both web outputs', () => {
  const output = new Map()
  changelog.generateBundle.call({emitFile: asset => output.set(asset.fileName,asset.source)})
  const entries = JSON.parse(output.get('changelog.json'))
  const html = output.get('changelog/index.html')
  assert.equal(entries.length,readdirSync('changes').filter(name => name.endsWith('.md')).length)
  assert.ok(entries.length)
  assert.deepEqual([...html.matchAll(/<li id="([^"]+)">/g)].map(m => m[1]),entries.map(item => item.id))
  assert.equal(new Set(entries.map(item => item.id)).size,entries.length)
})
