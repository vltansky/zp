import test from 'node:test'
import assert from 'node:assert/strict'
import {killedOften,takeKill,watchPage} from '../src/pageKill.ts'

const store=()=>{
  const m=new Map<string,string>()
  return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v)},removeItem:(k:string)=>{m.delete(k)},m}
}
function visit(local:ReturnType<typeof store>,tab:ReturnType<typeof store>,start:number){
  const page=Object.assign(new EventTarget(),{hidden:false}),win=new EventTarget()
  let now=start,tick=()=>{},stage:'loading'|'play'='loading'
  watchPage(page,win,local,tab,()=>stage,run=>{tick=run},()=>now)
  return {
    play(seconds:number){stage='play';for(let i=0;i<seconds;i+=5){now+=5000;tick()}},
    tick:()=>tick(),
    hide(hidden:boolean){page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))},
    leave(){win.dispatchEvent(new Event('pagehide'))},
    back(){win.dispatchEvent(new Event('pageshow'))}
  }
}
const start=1.8e12

test('a page that vanished while visible is found at the next start, once',()=>{
  const local=store(),tab=store()
  visit(local,tab,start).play(60)
  assert.deepEqual(takeKill(local,tab,start+62000),{stage:'play',seconds:60,sure:true})
  assert.equal(takeKill(local,tab,start+63000),undefined)
  assert.equal(killedOften(local,start+63000),false,'one accident is not a habit')
  visit(local,tab,start+70000)
  assert.deepEqual(takeKill(local,tab,start+71000),{stage:'loading',seconds:0,sure:true})
  assert.equal(killedOften(local,start+72000),true)
  assert.equal(killedOften(local,start+8*864e5),false,'the full picture is tried again after a week')
})
test('hiding, leaving and a page kept in memory leave no mark',()=>{
  const local=store(),tab=store(),page=visit(local,tab,start)
  page.hide(true);page.tick()
  assert.equal(takeKill(local,tab,start+60000),undefined)
  page.hide(false);page.leave();page.tick()
  assert.equal(takeKill(local,tab,start+60000),undefined)
  page.back()
  assert.equal(takeKill(local,tab,start+60000)?.sure,true)
})
test('another tab, a late return and a second window do not make the game lighter',()=>{
  const local=store(),tab=store()
  visit(local,tab,start)
  assert.equal(takeKill(local,store(),start+6000),undefined,'the other window is alive')
  assert.equal(takeKill(local,store(),start+60000)?.sure,false)
  visit(local,tab,start)
  assert.equal(takeKill(local,tab,start+864e5)?.sure,false,'an empty battery')
  assert.equal(killedOften(local,start+864e5),false)
})
test('foreign or broken records are ignored',()=>{
  const local=store(),tab=store()
  for(const text of ['{','null','[]','{"tab":1}'])for(const key of ['zp-page-open','zp-page-kills']){
    local.setItem(key,text)
    assert.equal(takeKill(local,tab,start),undefined)
    assert.equal(killedOften(local,start),false)
  }
})
