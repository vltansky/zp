import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'

// Node cannot resolve the season module's browser globals by itself.
const {outputFiles:[{text}]}=buildSync({entryPoints:['src/wardrobe.ts'],bundle:true,write:false,format:'esm',platform:'node',external:['three'],banner:{js:'globalThis.location??={search:"?season=winter",hash:""};globalThis.localStorage??={getItem:()=>null,setItem(){}};'}})
const {coatOf,hatOf,trousersOf}=await import('data:text/javascript;base64,'+Buffer.from(text.replaceAll('"three"',JSON.stringify(import.meta.resolve('three')))).toString('base64'))

test('every passer-by in a coat gets a cloth of their own and the street shows all of them',()=>{
  const coats=new Map<string,number>(),seeds=Array.from({length:4000},(_,i)=>Math.imul(i+1,2654435761)>>>0)
  for(const seed of seeds){
    const coat=coatOf(seed)
    // A missing colour leaves the scan undyed, and half of the street wears one coat.
    assert.ok(coat,'coat '+seed);assert.ok(hatOf(seed),'hat '+seed)
    coats.set(coat.getHexString(),(coats.get(coat.getHexString())??0)+1)
  }
  assert.ok(coats.size>=12)
  assert.ok(Math.max(...coats.values())<seeds.length*.2,'one coat on every fifth back')
  const undyed=seeds.filter(seed=>!trousersOf(seed)).length/seeds.length
  assert.ok(undyed<.3,`${undyed} wear the jeans of the scan`)
})
