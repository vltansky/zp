import {test} from 'node:test'
import assert from 'node:assert/strict'
import {activities} from '../src/activities.ts'
import {shape} from '../src/controlIcons.ts'
import {banks} from '../src/pastimes/banks.ts'
import {bites,chance,kinds,nightWater} from '../src/pastimes/fishing.ts'
import {catchBody,catches,caught,drawing,habits,hint} from '../src/pastimes/catchBook.ts'
import {catchSteps} from '../src/pastimes/catchSteps.ts'
import {packedWorld} from './packedWorld.ts'

const shelf=(saved:{[name:string]:number})=>(name:string)=>saved[name]??0
const cards=(html:string,what:RegExp)=>html.match(what)?.length??0
let fresh=0
/** The records as a new page reads them from this browser. */
async function stored(text:string|null){
  Object.assign(globalThis,{localStorage:{getItem:(key:string)=>key==='zp-pastimes'?text:null,setItem(){}}})
  return (await import('../src/pastimes/records.ts?'+ ++fresh) as typeof import('../src/pastimes/records.ts')).best
}

test('an empty book shows ten silhouettes, each with its hint',()=>{
  const html=catchBody(shelf({}))
  assert.equal(caught(shelf({})),0)
  assert.equal(kinds.length,10)
  assert.equal(cards(html,/class="unseen"/g),10)
  assert.equal(cards(html,/<circle/g),0)
  for(const f of kinds)assert.ok(html.includes(f.name)&&hint(f).every(line=>html.includes(line)),f.id)
})

test('caught fish show their best weight, the boot and the total are not fish',()=>{
  const some=shelf({fish:12,'fish-roach':340,'fish-pike':2340,'fish-goby':90,'fish-boot':900,pullups:8}),html=catchBody(some)
  assert.equal(caught(some),3)
  assert.equal(cards(html,/class="unseen"/g),7)
  for(const grams of ['340 г','2,3 кг','90 г'])assert.ok(html.includes('<strong>'+grams+'</strong>'),grams)
  const all=shelf(Object.fromEntries(kinds.map(f=>['fish-'+f.id,f.most])))
  assert.equal(caught(all),10)
  assert.equal(cards(catchBody(all),/class="unseen"/g),0)
})

test('records saved before the book open in it, damaged ones read as not caught',async()=>{
  const old=await stored('{"fish":4,"fish-bream":1250,"fish-perch":210,"pullups":11}')
  assert.deepEqual(catches(old).filter(c=>c.grams).map(c=>[c.fish.id,c.grams]),[['perch',210],['bream',1250]])
  for(const text of [null,'','{','null','[1,2]','7'])assert.equal(caught(await stored(text)),0,String(text))
  const mixed=await stored('{"fish-perch":"<b>210</b>","fish-pike":-5,"fish-carp":null,"fish-eel":900,"fish-roach":120}')
  assert.equal(caught(mixed),1)
  assert.ok(!catchBody(mixed).includes('<b>210'))
})

test('a hint agrees with what really bites',()=>{
  let seed=4242
  const random=()=>(seed=(seed*16807)%2147483647)/2147483647,n=60000
  const count=(winter:boolean,night:boolean)=>{
    const got:{[id:string]:number}={}
    for(let i=0;i<n;i++){const {id}=bites({winter,night},random).kind;got[id]=(got[id]??0)+1}
    return (id:string)=>(got[id]??0)/n
  }
  const [day,night,coldDay,coldNight]=[count(false,false),count(false,true),count(true,false),count(true,true)]
  for(const f of kinds){
    const {id}=f,h=habits(f),summer=day(id)+night(id),winter=coldDay(id)+coldNight(id),most=Math.max(day(id),night(id),coldDay(id),coldNight(id))
    assert.ok(Math.abs(chance(f,{winter:false,night:false})-day(id))<.01,id)
    if(h.time==='night')assert.ok(night(id)>day(id)*1.25,id+' at night')
    else if(h.time==='day')assert.ok(day(id)>night(id)*1.25,id+' by day')
    else assert.ok(night(id)<day(id)*1.5&&day(id)<night(id)*1.5,id+' at any hour')
    // Winter must not turn the hour round, the hint names one for the whole year.
    if(h.winter!=='never'&&h.winter!=='hardly'&&h.time!=='any')assert.equal(coldNight(id)>coldDay(id),h.time==='night',id+' in winter')
    if(h.winter==='never')assert.equal(winter,0,id)
    else if(h.winter==='hardly')assert.ok(winter>0&&winter<summer*.2,id)
    else if(h.winter==='less')assert.ok(winter<summer*.75,id)
    else if(h.winter==='more')assert.ok(winter>summer*1.3,id)
    else assert.ok(winter>summer*.65&&winter<summer*1.5,id)
    assert.ok(Math.abs(1/most-h.oneIn)<Math.max(1,h.oneIn*.15),id+' 1 in '+h.oneIn+', really '+1/most)
  }
  assert.deepEqual(hint(kinds.find(f=>f.id==='catfish')!),['Краще вночі, узимку не клює','1 з 16 поклювок'])
  assert.deepEqual([5.9,6,19.9,20].map(nightWater),[true,false,false,true])
})

test('every fish has its own outline',()=>{
  assert.equal(new Set(kinds.map(f=>drawing(f.id,false))).size,10)
  for(const f of kinds)assert.ok(drawing(f.id,true).length>drawing(f.id,false).length,f.id)
})

test('every rod is on the map with its own pin, inside the city and by the river',()=>{
  const pins=activities().filter(a=>a.icon==='fish'),[l,t,r,b]=packedWorld.world.city.bounds
  assert.ok(shape('fish'))
  assert.deepEqual(pins.map(a=>a.id),banks.map((_,i)=>'fish/'+i))
  for(const [i,{p:[x,z]}] of pins.entries()){
    assert.deepEqual([x,z],banks[i].p)
    assert.ok(x>l&&x<r&&z>t&&z<b,x+','+z)
  }
})

test('each step of fishing is counted once, at its own moment',()=>{
  const sent:string[]=[],steps=catchSteps(step=>sent.push(step))
  steps.shown();steps.shown()
  assert.deepEqual(sent,['shown'])
  steps.cast();steps.lost()
  assert.deepEqual(sent,['shown','start','lost'])
  steps.cast();steps.landed(false)
  assert.deepEqual(sent.slice(3),['again','finish'],'a known kind is not new')
  steps.shown();steps.cast();steps.lost();steps.landed(true);steps.landed(true)
  assert.deepEqual(sent.slice(5),['new'])
})
