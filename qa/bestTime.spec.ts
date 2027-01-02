import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bestTime,finishLine} from '../src/bestTime.ts'

test('a timed route keeps the best time and tells the difference',()=>{
  const kept=new Map<string,string>()
  globalThis.localStorage={getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v)} as Storage
  assert.equal(bestTime('damba'),undefined)
  assert.equal(finishLine('damba',62.4),'Фініш · 1:02 · перший результат')
  assert.equal(finishLine('damba',64.9),'Фініш · 1:04 · до рекорду 2,5 с')
  assert.equal(bestTime('damba'),62.4)
  assert.equal(finishLine('damba',62.3999),'Фініш · 1:02 · повтор рекорду')
  assert.equal(finishLine('damba',62.41),'Фініш · 1:02 · до рекорду 0,01 с')
  assert.equal(finishLine('damba',60.4),'Фініш · 1:00 · новий рекорд, швидше на 2,0 с')
  assert.equal(bestTime('damba'),60.4);assert.equal(bestTime('home'),undefined)
})
test('a blocked or spoiled store still lets the run finish',()=>{
  globalThis.localStorage={getItem:()=>'NaN',setItem(){throw Error('full')}} as unknown as Storage
  assert.equal(bestTime('home'),undefined)
  assert.equal(finishLine('home',30),'Фініш · 0:30 · перший результат')
})
