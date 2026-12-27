import assert from 'node:assert/strict'
import {test} from 'node:test'
import {build} from 'esbuild'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {boulevardRoofs} from '../src/shevchenkoPlan.ts'
import {markCell} from '../src/chains.ts'
import type {City} from '../src/types.ts'
import type {Batches} from '../src/masonry.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const bundle=await build({stdin:{contents:`
  export {hipRoof} from './src/hipRoof.ts'
  export {Face,batches} from './src/masonry.ts'
  export {World} from './src/geography.ts'
  export {cafes,cafeKey} from './src/cafes.ts'
  export {shopfronts} from './src/storefronts.ts'
  export {buildBuildings} from './src/buildings.ts'`,resolveDir:process.cwd()},
  bundle:true,write:false,platform:'node',format:'esm',loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {Face,batches,hipRoof,World,cafes,cafeKey,shopfronts,buildBuildings}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

test('every boulevard stack keeps its cap centre and height at skyline distance',()=>{
  for(const id of boulevardRoofs){
    const {p}=city.buildings.find(b=>b.id===id)!
    const ring=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()
    const caps=[0,1,2].map(lod=>{
      const mesh:Batches=batches()
      assert.ok(hipRoof(mesh,ring,10,id,0xff0000,lod))
      const xyz=mesh.plain.positions,top=Math.max(...xyz.filter((_,i)=>i%3===1))
      return xyz.flatMap((y,i)=>i%3===1&&y===top?[[xyz[i-1],y,xyz[i+1]].map(v=>Math.round(v*1000))]:[])
    })
    assert.deepEqual(caps[0],caps[1],String(id))
    assert.deepEqual(caps[0],caps[2],String(id))
  }
})

test('all dated café fascias survive bespoke building overrides at both shop distances',()=>{
  const world=new World(city)
  for(const venue of (cafes as typeof import('../src/cafes.ts').cafes).filter(c=>c.fascia)){
    const host=(world.city as City).buildings.find(b=>[...shopfronts.get(b)?.values()??[]].flat().some(
      shop=>shop.source.node===cafeKey(venue)))
    assert.ok(host,venue.id)
    for(const lod of [0,1]){
      const words:string[]=[],original=Face.prototype.text,imprint=Face.prototype.imprint
      const arched:{letter:string;x:number;y:number}[]=[]
      const mark=venue.mark&&markCell(venue.mark)
      let painted=false
      const poly=Face.prototype.poly
      let cloth=0,reach=0,dial=0
      const fabric=venue.id==='teplo'?0xe9dfc8:venue.awning?.[0]
      try{
        Face.prototype.poly=function(...args:Parameters<typeof poly>){
          if(args[4]===fabric){
            cloth++
            reach=Math.max(reach,args[0][2],args[1][2])
          }
          if(args[4]===0x5e5954)dial++
          return poly.apply(this,args)
        }
        Face.prototype.text=function(...args:unknown[]){
          if(venue.id==='korova'&&args[5]===0x211f26)arched.push({letter:String(args[0]),x:Number(args[1]),y:Number(args[2])})
          if(args[6])words.push(String(args[0]))
          return original.apply(this,args)
        }
        // A logo is a textured rectangle. Match its own atlas cell, since
        // several cafés can share the same building and sign batch.
        Face.prototype.imprint=function(...args:number[]){
          const [,,width,height,,l,t,du,dv]=args
          if(mark&&l===1024+mark.l&&t===mark.t&&du===mark.w&&dv===120&&width>0&&height>0)painted=true
          return imprint.apply(this,args)
        }
        buildBuildings([host],world.height,lod,world.doors)
      }finally{
        Face.prototype.poly=poly
        Face.prototype.text=original
        Face.prototype.imprint=imprint
      }
      const label=venue.id+' lod '+lod
      if(venue.id==='dobra-kava'||venue.id==='khutorok')assert.ok(cloth>=3,label+' curved canopy')
      if(venue.id==='teplo'||venue.id==='toki')assert.ok(cloth>0,label+' canopy')
      if(venue.id==='dobra-kava'||venue.id==='teplo')assert.ok(reach>3.43,label+' cloth reaches the front rail')
      if(venue.id==='tyrlo')assert.equal(dial,lod===0?10:0,label+' payphone dial')
      if(mark)assert.ok(painted,label+' logo')
      // KINTO uses its wordmark alone. Both coffee houses also spell out their names.
      if(venue.id==='korova'){
        assert.equal(arched.map(a=>a.letter).join(''),venue.name.toUpperCase(),label)
        for(let i=1;i<arched.length;i++)assert.ok(arched[i].x>arched[i-1].x,label)
        assert.ok(arched[2].y>arched[0].y&&arched[3].y>arched[5].y,label+' raised middle letters')
      }else if(venue.mark!=='kinto'){
        const lines=venue.id==='sushiya'?['Суши','Я']:venue.mark==='chocolate'?['ЛЬВІВСЬКА','МАЙСТЕРНЯ ШОКОЛАДУ']:
          venue.mark==='coffeeLife'?['COFFEE LIFE']:venue.mark==='toki'?[venue.name,'СУШИ-БАР']:[venue.name]
        for(const line of lines)assert.ok(words.includes(line),label+' '+line)
      }
      assert.equal(words.filter(w=>w==='cafe').length,venue.id==='teplo'?2:0)
    }
  }
})
