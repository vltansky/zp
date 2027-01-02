import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {test,type TestContext} from 'node:test'
import {prepareSurvey} from './placeSurvey.mjs'

// A tiny checkout drives the real list command boundary, freshness checks and
// reference catalogue without rebuilding a city or editing the developer's tree.
async function fixture(t:TestContext){
  const base=mkdtempSync(join(tmpdir(),'survey-spec-'))
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const refs=join(base,'refs')
  mkdirSync(refs)
  const source=resolve('qa/placeSurvey.mjs')
  const checkout=async(name:string)=>{
    const qa=join(base,name,'qa')
    mkdirSync(join(qa,'seen'),{recursive:true})
    const file=join(qa,'placeSurvey.mjs')
    writeFileSync(file,readFileSync(source))
    symlinkSync(resolve('qa/cityReferences.mjs'),join(qa,'cityReferences.mjs'))
    writeFileSync(join(qa,'city.mjs'),`
      import {readFileSync,writeFileSync} from 'node:fs'
      import {join} from 'node:path'
      import {indexPhotos,archives} from './cityReferences.mjs'
      const [command,list,file,output,dir,,refs]=process.argv.slice(2)
      if(command!=='inspect'||list!=='--list'||output!=='--out')throw Error('Expected one list')
      const ids=JSON.parse(readFileSync(file)),poses=[]
      const sources=indexPhotos(archives(refs),new Set(ids))
      const items=ids.map(way=>{
        const views=way<0?[]:[{id:'h'+way+'-1'}]
        poses.push(...views.map(v=>({...v,x:way})))
        return {way,views,local:sources.get(way)??[],photos:[],missing:way===8}
      })
      writeFileSync(join(dir,'inspect.json'),JSON.stringify({items}),{flag:'wx'})
      writeFileSync(join(dir,'poses.json'),JSON.stringify(poses),{flag:'wx'})
    `)
    return import(file)
  }
  const worker=await checkout('worker')
  const dir=worker.prepareSurvey([123,456,'-7'],{refs})
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const read=(folder:string,name:string)=>JSON.parse(readFileSync(join(folder,name+'.json'),'utf8'))
  return {dir,base,worker,refs,read,checkout}
}

test('a survey is limited to one nonempty group of distinct signed IDs',()=>{
  for(const ids of [[],[0],[1,'1'],['1,2'],[1.5],Array.from({length:9},(_,i)=>i+1)])
    assert.throws(()=>prepareSurvey(ids),/1–8|Duplicate|integer/)
})

test('cross-tree reuse selects only matching cameras and preserves no-view cards',async t=>{
  const {dir,base,read,checkout}=await fixture(t)
  const {validateSurvey,reuseSurvey}=await checkout('other')
  const out=join(base,'out')
  assert.throws(()=>reuseSurvey(dir,99,out),/not in/)
  const card=reuseSurvey(dir,'456',out)
  assert.deepEqual(card,validateSurvey(dir).items[1])
  assert.deepEqual(read(out,'inspect'),card)
  assert.deepEqual(read(out,'poses'),[{id:'h456-1',x:456}])
  assert.throws(()=>reuseSurvey(dir,123,out),/EEXIST/)
  reuseSurvey(dir,-7,out+'-empty')
  assert.deepEqual(read(out+'-empty','poses'),[])
  writeFileSync(join(base,'other/qa/seen/edit.json'),'{}')
  assert.throws(()=>validateSurvey(dir),/Stale/)
})

test('tampered poses and new matching evidence fail before writing the task',async t=>{
  const {dir,base,worker,refs}=await fixture(t)
  const out=join(base,'out'),poses=join(dir,'poses.json'),saved=readFileSync(poses)
  const reuse=()=>worker.reuseSurvey(dir,123,out,{refs})
  writeFileSync(poses,'[]')
  assert.throws(reuse,/Survey data changed/)
  writeFileSync(poses,saved)
  const sidecar=join(refs,'local.refs.json')
  const record={source:'archive',captured:'2016',rights:'local',file:'street.jpg',visible:[{way:123,side:'east',findings:'brick'}]}
  writeFileSync(sidecar,JSON.stringify([record]))
  assert.throws(reuse,/references changed/)
  writeFileSync(join(refs,'street.jpg'),'old')
  const second=worker.prepareSurvey([123],{refs})
  t.after(()=>rmSync(second,{recursive:true,force:true}))
  writeFileSync(join(refs,'street.jpg'),'new')
  assert.throws(()=>worker.reuseSurvey(second,123,out,{refs}),/photos changed/)
  writeFileSync(join(refs,'street.jpg'),'old')
  assert.equal(worker.reuseSurvey(second,123,out,{refs}).way,123)
})
