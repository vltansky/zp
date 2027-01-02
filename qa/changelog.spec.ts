import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync, readdirSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {checkPhotoLanguage} from './photoLanguage.mjs'
import {addChange, readChanges, recentChanges, releaseChangeIds, changelog} from '../changelog.mjs'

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

test('a photo belongs to its entry and an orphan photo is rejected', () => {
  const dir = mkdtempSync(join(tmpdir(),'zp-changes-'))
  addChange('Без фото',dir)
  addChange('З фото',dir,Buffer.from('jpeg'))
  const entries = readChanges(dir)
  const shown = entries.find(item => item.text === 'З фото')
  assert.equal(shown.photo,'/zp/changelog/'+shown.id+'.jpg')
  assert.ok(!('photo' in entries.find(item => item.text === 'Без фото')))
  writeFileSync(join(dir,'2026-02-01-00000000-0000-4000-8000-000000000000.jpg'),'jpeg')
  assert.throws(() => readChanges(dir), /without a changelog entry/)
})

test('a change on the map without a picture is pointed out', t => {
  const dir = mkdtempSync(join(tmpdir(),'zp-changes-'))
  const warn = t.mock.method(console,'warn',() => {})
  addChange('Без місця',dir)
  addChange('З фото',dir,Buffer.from('jpeg'),{at:['0,0']})
  assert.equal(warn.mock.callCount(),0)
  addChange('Без фото',dir,undefined,{at:['0,0']})
  assert.match(warn.mock.calls[0].arguments[0],/--before and --after/)
})

test('a picture of the English interface is refused', async () => {
  // Stands in for tesseract: prints the file it was given.
  const dir = mkdtempSync(join(tmpdir(),'zp-ocr-')), ocr = join(dir,'ocr')
  writeFileSync(ocr,'#!/bin/sh\ncat "$1"\n',{mode:0o755})
  const shot = (name:string,text:string) => {writeFileSync(join(dir,name),text); return join(dir,name)}
  const signs = shot('uk','Грати Налаштування Powered by Gameix Audi sport')
  const menu = shot('en','Settings Graphics Sound Controls Language Close Places Friends Weather Night Camera Driving')
  await checkPhotoLanguage([signs],{ocr})
  await assert.rejects(checkPhotoLanguage([signs,menu],{ocr}),/English interface.*lang=uk/)
  const warnings:string[] = []
  await checkPhotoLanguage([menu],{ocr:join(dir,'absent'),warn:(text:string) => warnings.push(text)})
  assert.match(warnings[0],/NOT checked/)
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
  const photos = entries.filter(item => item.photo)
  for (const {photo} of photos) {
    const source = output.get(photo.slice('/zp/'.length))
    assert.deepEqual([...source.subarray(0,3)],[0xff,0xd8,0xff],photo+' is a JPEG')
    assert.ok(source.length < 1e6,photo+' is under 1 MB')
    assert.ok(html.includes('src="'+photo+'"'))
  }
  assert.equal([...output.keys()].filter(name => name.endsWith('.jpg')).length,photos.length)
  const recent = JSON.parse(output.get('changelog/recent.json'))
  assert.deepEqual(recent, recentChanges(entries))
  assert.ok(recent.length >= 25 && recent.length <= entries.length)
  assert.ok(recent.some(item => Array.isArray(item.points) && item.points.length > 0))
  assert.equal(releaseChangeIds(entries).length, recent.length)
})
