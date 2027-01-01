import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {transformSync} from 'esbuild'
import {planPlace,applyPlan} from './placeGenerate.mjs'
import {problems} from './cityFacts.mjs'

const site={name:'demo-place',way:123,title:'Test block',
  evidence:{source:'test',captured:'2016-08',rights:'fixture',view:'street',uncertainty:'example only'}}
const building={id:123,p:[[0,0],[30,0],[30,10],[0,10]],roof:'flat',levels:5}
const shop={edge:0,at:12,width:5,name:'Кафе',retail:'cafe',tone:'#123abc',doorOffset:1}
const section={start:0,end:.35,extra:1,rise:3.05}
const layout={edge:0,columns:9,stacks:[2,6]}
const project=()=>{
  const base=realpathSync(mkdtempSync(join(tmpdir(),'place-generation-')))
  for(const dir of ['qa/seen','docs/places','src/places/scenery'])mkdirSync(join(base,dir),{recursive:true})
  const save=(path:string,s:string)=>writeFileSync(join(base,path),s)
  save('docs/places/README.md','- [A](a.md)\n- [Z](z.md)\n')
  save('src/places/index.ts',"export {place as a} from './a.ts'\nexport {place as z} from './z.ts'\n")
  save('src/geography.ts','const buildings=resolvedOutlines(city.buildings).map(b=>prepare(b))\n')
  save('src/panoramaShops.ts','export const panoramaShops:PhotographedShop[]=[\n]\n')
  save('src/buildingStyle.ts','export const photographedWall=new Map<number,BlockWall>([\n])\n')
  save('src/countedFloors.ts','export const countedFloors=new Map<number,number>([\n])\n')
  const read=(path:string)=>readFileSync(join(base,path),'utf8')
  const plan=(extra:object,ctx:object={})=>planPlace({...site,...extra},{building,...ctx},base)
  return {base,read,save,plan,clean:()=>rmSync(base,{recursive:true,force:true})}
}

test('site generation writes a checked set, preserving original aliases and vertex order',t=>{
  const {base,read,plan,clean}=project()
  t.after(clean)
  const options={levels:6,wall:'brick',entrances:[{edge:2,at:5}],storefronts:[shop],sections:[section],balconies:[layout]}
  const edits=plan(options)
  assert(!existsSync(join(base,'qa/seen/demo-place.json')))
  for(const [path,{after}] of edits)if(path.endsWith('.ts'))transformSync(after,{loader:'ts'})
  applyPlan(edits,base)
  assert.match(read('src/geography.ts'),/map\(b=>placeCorrection\(prepare\(b\)\)\)/)
  assert.match(read('src/places/scenery/placeCorrections.ts'),/"entrances":\[\[5,10\]\]/)
  assert.match(read('src/panoramaShops.ts'),/"from":1,"to":0,"at":12/)
  assert.match(read('src/places/siteDemoPlace.ts'),/apartmentBalcony/)
  assert.match(read('src/places/index.ts').split('\n')[1],/siteDemoPlace/)
  assert.match(read('docs/places/README.md').split('\n')[1],/demo-place.md/)
  const batch=JSON.parse(read('qa/seen/demo-place.json'))
  assert.deepEqual(problems(batch),[])
  assert.deepEqual(batch.items.map((o:{fact:string})=>o.fact),['wall','entrances'])
  assert.throws(()=>plan(options),/previous correction/)
  assert.match(read('qa/siteDemoPlace.spec.ts'),/packedWorld/)
})

test('ordinary unmapped count uses countedFloors only, stale plans stop before writing',t=>{
  const {base,plan,save,read,clean}=project()
  t.after(clean)
  const edits=plan({levels:7},{building:{...building,levels:undefined}})
  assert(edits.has('src/countedFloors.ts')&&!edits.has('src/geography.ts')&&!edits.has('src/places/index.ts'))
  save('qa/siteDemoPlace.spec.ts','concurrent test')
  assert.throws(()=>applyPlan(edits,base),/already exists/)
  assert.equal(read('qa/siteDemoPlace.spec.ts'),'concurrent test')
  assert(!read('src/countedFloors.ts').includes('123'))
  assert(!existsSync(join(base,'qa/seen/demo-place.json')))
})

test('reject unknown properties, unsupported shapes, conflicts and undated shop signs',t=>{
  const {plan,clean}=project()
  t.after(clean)
  for(const extra of [{},{name:'../x',levels:5},{floors:3},{levels:0},{wall:'blue'},
    {entrances:[{edge:5,at:1}]},{entrances:[{edge:2,at:5},{edge:2,at:5.1}]},
    {storefronts:[shop,shop]},{storefronts:[{...shop,at:2}]},{storefronts:[{...shop,doorOffset:3}]},
    {storefronts:[shop],evidence:{...site.evidence,captured:'2018'}},
    {storefronts:[shop],entrances:[{edge:0,at:12}]},
    {sections:[section,section]},{balconies:[{...layout,stacks:[9]}]}])
    assert.throws(()=>plan(extra))
  assert.throws(()=>plan({wall:'panel'},{owned:true}),/renderer owns/)
  assert.throws(()=>plan({wall:'panel'},{wallKnown:true}),/material/)
  assert.throws(()=>plan({levels:9},{counted:true}),/counted/)
  assert.throws(()=>plan({sections:[section]},{building:{...building,roof:'gabled'}}),/flat roof/)
})
