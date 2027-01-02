import {readFileSync,writeFileSync,globSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
const root=process.cwd(), dir=process.argv[2]
const {region}=await import(resolve('qa/cityInspect.mjs'))
const {centre}=await import(resolve('qa/cityFacts.mjs'))
const {floorGuesses,shape,candidate}=await import(resolve('src/floorGuess.ts'))
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const windows={baburka:p=>region('baburka')(centre(p)),kosmos:([[x,z]])=>6800<x&&x<9500&&6000<z&&z<8200}
const raw=read('data/city.json').buildings,groups=Map.groupBy(raw,b=>b.id)
const records=raw.filter(b=>groups.get(b.id).length===1).map(b=>{
 const {x,z,area,long}=shape(b.p)
 const zone=Object.keys(windows).find(k=>windows[k](b.p))
 return {...b,x,z,area,long,depth:area/long,square:Math.floor(x/250)+','+Math.floor(z/250),zone}
}).filter(b=>b.area>0)
const obs={}
for(const f of globSync('qa/seen/*.json').sort()){
 const {batch,items}=read(f)
 for(const {way,value,fact,sure} of items)if(value!==null&&sure!==false){
   const list=(obs[fact]??={})[way]??=[]
   list.push({value,batch})
 }
}
const only=(o)=>o?.length&&new Set(o.map(f=>f.value)).size===1?o[0].value:undefined
const observed=(b,k)=>only(obs[k]?.[b.id])
const rows=[],res={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),total:raw.length}
const yes=(b)=>['apartments','residential'].includes(b.type)
const sane=b=>candidate({...b,levels:undefined,height:undefined})
const known=records.filter(b=>Number.isInteger(b.levels)&&b.levels>0)
function estimate(t,pool,field='levels'){
 const options=[]
 for(const n of pool){
   if(t.id===n.id||t.square===n.square||!(yes(t)&&yes(n)||t.type===n.type))continue
   if(field==='wall'&&obs.wall[t.id]?.some(o=>obs.wall[n.id].some(p=>p.batch===o.batch)))continue
   const d1=Math.abs(Math.log(t.long/n.long)),d2=Math.abs(Math.log(t.depth/n.depth)),d3=Math.abs(Math.log(t.area/n.area))
   if(Math.max(d1,d2,d3)>Math.log(1.15))continue
   options.push({id:n.id,label:field==='levels'?n.levels:observed(n,field),score:d1+d2+d3+Math.hypot(t.x-n.x,t.z-n.z)/15000})
 }
 options.sort((a,b)=>a.score-b.score||a.id-b.id)
 const close=options.slice(0,3)
 const unanimous=close.length===3&&close.every(o=>o.label===close[0].label)
 return {strict:unanimous?close[0].label:null,examples:close.map(o=>o.id)}
}
function accuracy(a,k){
 const p=a.filter(v=>v[k]!=null),n=p.filter(v=>v[k]===v.truth).length
 return {n:a.length,predicted:p.length,correct:n,pct:p.length?+(n/p.length*100).toFixed(1):null,coverage:a.length?+(p.length/a.length*100).toFixed(1):null}
}
for(const zone of Object.keys(windows)){
 const local=records.filter(b=>b.zone===zone)
 const district=res[zone]={all:raw.filter(b=>windows[zone](b.p)).length,unique:local.length}
 for(const mode of ['mapped','seen','wall','unmapped']){
 const pool=mode==='wall'?records.filter(b=>observed(b,'wall')!=null):known
 const targets=local.filter(b=>mode==='wall'?observed(b,'wall')!=null:mode==='seen'?observed(b,'levels')!=null&&sane(b):mode==='unmapped'?candidate(b):Number.isInteger(b.levels)&&b.levels>0&&sane(b))
 const masked=targets.map(({levels,height,...rest})=>rest)
 const current=floorGuesses(known,{targets:masked,skip:(t,n)=>t.square===n.square})
 const out=targets.map((b,i)=>{
   const truth=mode==='wall'?observed(b,'wall'):mode==='seen'?observed(b,'levels'):b.levels
   const {strict,examples}=estimate(masked[i],pool,mode==='wall'?'wall':'levels')
   const base=mode==='wall'?null:b.type==='apartments'?5:2
   const existing=mode==='wall'?null:current.get(b.id)??null
   return {zone,mode,id:b.id,type:b.type,truth,base,existing,strict,examples,priority:strict??existing??base,before:existing??base,after:existing??strict??base}
 })
 rows.push(...out)
 const stat=a=>({type:accuracy(a,'base'),existing:accuracy(a,'existing'),strict:accuracy(a,'strict'),baselineOnStrict:accuracy(a.filter(v=>v.strict!=null),'before'),priority:accuracy(a,'priority'),before:accuracy(a,'before'),after:accuracy(a,'after'),added:accuracy(a.filter(v=>v.existing===null),'strict')})
 if(mode!=='unmapped')district[mode]={all:stat(out),flats:stat(out.filter(b=>yes(b)))}
 else {
   const actual=floorGuesses(known,{targets})
   district[mode]={targets:out.length,missing:out.filter(v=>!actual.has(v.id)).length,conservativeAdditional:out.filter(v=>!actual.has(v.id)&&v.strict!==null).length}
 }
 }
}
for(const [name,d] of Object.entries({family:res,rows}))writeFileSync(dir+'/'+name+'.json',JSON.stringify(d,null,2)+'\n')
for(const k of Object.keys(windows))console.log(k,res[k].all,res[k].unique,res[k].unmapped,res[k].mapped.all,res[k].mapped.flats,res[k].seen.all,res[k].wall.all.strict)
