import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('market stalls and fixed trading rows use Ukrainian trade descriptions',()=>{
  for(const file of ['bazaarAtlas','marketRows']){
    const src=readFileSync(new URL('../src/'+file+'.ts',import.meta.url),'utf8')
    const words=[...src.matchAll(/'([А-ЯІЇЄҐ ’·-]+)'/gu)].map(m=>m[1])
    for(const trade of ['ОДЯГ','ВЗУТТЯ','ФРУКТИ','КВІТИ','ГОСПТОВАРИ'])
      assert.ok(words.some(s=>s.includes(trade)),file+' '+trade)
    assert.deepEqual(words.filter(s=>/[ЫЭЪЁ]|ОДЕЖДА|ОБУВЬ|СЫР|ОВОЩИ|РЫБА|ЗАПЧАСТИ(?!НИ)|ТКАНИ(?!НИ)/u.test(s)),[])
  }
})
