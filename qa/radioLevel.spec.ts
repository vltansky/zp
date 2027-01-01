import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {voiceDip,volumeGain} from '../src/radioLevel.ts'
import {stationLogo} from '../src/radioLogos.ts'
import {stations as own} from '../src/radioStations.ts'

test('the volume slider starts at the old loudness and only goes down from it',()=>{
  assert.equal(volumeGain(100),1)
  assert.equal(volumeGain(0),0)
  assert.equal(volumeGain(50),.25)
  assert.equal(volumeGain(900),1)
  assert.equal(volumeGain(-5),0)
})

test('the radio dips while someone talks, holds between words and comes back',()=>{
  const dip=voiceDip()
  let now=10000
  // The HUD calls it about nine times a second.
  const run=(talking:boolean,ms:number)=>{let v=0;for(const end=now+ms;now<end;)v=dip(talking,now+=110);return v}
  assert.equal(run(false,1000),1)
  assert.ok(run(true,330)<.35,'down within a syllable')
  assert.ok(run(true,2000)<=.26)
  assert.ok(run(false,900)<=.26,'a pause between words does not pump the music up')
  assert.ok(run(false,700)<.9,'no jump back')
  assert.equal(run(false,4000),1)
})

test('every station has its own badge and its id is never repeated',()=>{
  const live=[...readFileSync('src/radio.ts','utf8').matchAll(/^ {2}\['(live-\d+)'/gm)].map(m=>m[1])
  assert.equal(live.length,17)
  const ids=[...live,...own.map(s=>s.id)]
  assert.equal(new Set(ids).size,ids.length)
  const badges=ids.map(stationLogo)
  for(const [i,badge] of badges.entries())assert.match(badge,/^<svg/,ids[i])
  assert.equal(new Set(badges).size,badges.length)
})
