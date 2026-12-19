import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isFiller,parseArgs,voiceNote,withTranscript} from '../skills/zp-transcribe-voice/transcribe.mjs'

const body=['_No text: listen to the voice note._','',
  '**Place:** `Соборний проспект` · x 1, z 2','[Voice note, 14 s](https://music.wixstatic.com/mp3/abc.mp3) `ru-RU`',
  '![View when the request was sent](https://static.wixstatic.com/media/v.jpg)','<!-- zp-request:a1 -->'].join('\n')

test('finds the voice note link sync.mjs writes',()=>{
  assert.deepEqual(voiceNote(body),{seconds:14,url:'https://music.wixstatic.com/mp3/abc.mp3',lang:'ru-RU'})
  assert.equal(voiceNote('[Voice note](https://x.test/a.mp3)')?.seconds,undefined)
  assert.equal(voiceNote('Voice note not uploaded (400); it is in the CMS item.'),undefined)
})

test('replaces only the link line and the no-text placeholder',()=>{
  const out=withTranscript(body,{transcript:'Добавь `нитро`',gloss:'Add nitro @vlad #3'})
  assert.equal(voiceNote(out),undefined)
  assert.ok(!out.includes('wixstatic.com/mp3'))
  assert.match(out,/\*\*Voice note \(14 s\), transcript:\*\*\n````text\nДобавь 'нитро'\n````\n_Add nitro vlad 3_/)
  assert.match(out,/^_No text: see the voice note transcript\._/)
  assert.ok(out.includes('![View when the request was sent](https://static.wixstatic.com/media/v.jpg)'))
  assert.ok(out.endsWith('<!-- zp-request:a1 -->'))
})

test('an empty transcript becomes (silence) and a second apply refuses',()=>{
  const out=withTranscript(body,{transcript:'  '})
  assert.match(out,/````text\n\(silence\)\n````$/m)
  assert.throws(()=>withTranscript(out,{transcript:'x'}),/no voice note link/)
})

test('whisper filler on silence is flagged',()=>{
  for(const s of ['',' Thank you. ','Продолжение следует...','Субтитры сделал DimaTorzok'])assert.ok(isFiller(s),s)
  assert.ok(!isFiller('Сделай ворота, пожалуйста.'))
})

test('apply needs a transcript',()=>{
  assert.throws(()=>parseArgs(['--apply','7']),/needs --transcript/)
  assert.equal(parseArgs(['--apply','7','--transcript','x','--dry-run']).dryRun,true)
})
