import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Cast,bites,boot,kinds,weight} from '../src/pastimes/fishing.ts'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {banks,waterAhead} from '../src/pastimes/banks.ts'
import {readPurse} from '../src/pastimes/wallet.ts'

const seeded=(n:number)=>()=>(n=(n*16807)%2147483647)/2147483647
const summer={winter:false,night:false}
function play(seed:number,pull:(c:Cast)=>boolean,strong=false,far=14){
  const c=new Cast(strong,seeded(seed));c.cast(far)
  let kind='',grams=0
  for(let t=0;t<240;t+=1/60){
    if(c.stage==='fight')c.pulling=pull(c)
    const news=c.step(1/60,summer)
    if(news==='bite'){kind=c.hooked!.kind.id;grams=c.hooked!.grams;assert.equal(c.strike(),'hooked')}
    if(news==='caught'||news==='snapped'||news==='off')return {news,kind,grams,t}
  }
  return {news:'endless',kind,grams,t:240}
}
test('a careful angler lands nearly everything, a held key breaks the line on strong fish',()=>{
  const care=(c:Cast)=>c.tension<(c.pulling?.8:.45),results=[],rough=[]
  for(let i=1;i<=300;i++){results.push(play(i*7919,care));rough.push(play(i*7919,()=>true))}
  const share=(r:typeof results,news:string)=>r.filter(x=>x.news===news).length/r.length
  assert.equal(share(results,'endless'),0)
  assert.ok(share(results,'caught')>.9,'caught '+share(results,'caught'))
  const big=rough.filter(r=>['pike','zander','carp','catfish'].includes(r.kind))
  assert.ok(big.length>10&&share(big,'snapped')>.6,big.map(r=>r.news).join())
  assert.ok(share(rough,'caught')>.1&&share(rough,'caught')<.96,'rough '+share(rough,'caught'))
  assert.ok(share(results.map((_,i)=>play((i+1)*7919,()=>false)),'off')===1)
  const longest=Math.max(...results.filter(r=>r.news==='caught').map(r=>r.t))
  assert.ok(longest<110,'longest '+longest)
})
test('the bought line forgives more',()=>{
  const lost=(strong:boolean)=>Array.from({length:200},(_,i)=>play((i+1)*104729,()=>true,strong)).filter(r=>r.news==='snapped').length
  assert.ok(lost(true)<lost(false)*.85,lost(true)+' '+lost(false))
})
test('a late strike misses and an early one ends the cast',()=>{
  const c=new Cast(false,seeded(5));c.cast(9)
  let missed=false
  for(let t=0;t<60&&!missed;t+=1/60)missed=c.step(1/60,summer)==='missed'
  assert.ok(missed);assert.equal(c.stage,'wait')
  assert.equal(c.strike(),'early');assert.equal(c.active,false)
})
test('winter water has no catfish and almost no carp',()=>{
  const random=seeded(77),got:{[id:string]:number}={}
  for(let i=0;i<4000;i++){
    const {kind,grams}=bites({winter:true,night:i%2>0},random)
    got[kind.id]=(got[kind.id]??0)+1
    assert.ok(grams>=Math.min(kind.least,10)&&grams<=kind.most+10)
  }
  assert.equal(got.catfish,undefined);assert.ok((got.carp??0)<25)
  for(const f of kinds)if(f.winter>.3)assert.ok(got[f.id]>20,f.id)
  assert.ok(got[boot.id]>10)
  assert.equal(weight(850),'850 г');assert.equal(weight(2340,s=>s.replace('.',',')),'2,3 кг')
})
test('every borrowed rod stands on dry ground with open water ahead',()=>{
  const {world}=packedWorld
  for(const {p:[x,z],yaw} of banks){
    const p=new Player(world)
    p.x=x;p.z=z;p.y=world.ground(x,z);p.yaw=yaw*Math.PI/180
    const far=waterAhead(p,22)
    assert.ok(p.free(x,z,false),x+','+z)
    assert.ok(!world.wet(x,z,p.y)||world.pierStep(x,z),'wet '+x)
    assert.ok(far&&far>12,x+','+z+' '+far)
    const surface=world.height(x+Math.sin(p.yaw)*far,z-Math.cos(p.yaw)*far)
    assert.ok(p.y-surface>-.3&&p.y-surface<4,x+' over water '+(p.y-surface))
    p.yaw+=Math.PI
    assert.ok((waterAhead(p,22)??0)<=far)
  }
})
test('the purse survives damaged storage',()=>{
  assert.deepEqual(readPurse('{'),{spent:0,things:[]})
  assert.deepEqual(readPurse('null'),{spent:0,things:[]})
  assert.deepEqual(readPurse('{"spent":-5,"things":["rod",3,"rod"],"paint":7}'),{spent:0,things:['rod'],paint:undefined,wheels:undefined})
  assert.equal(readPurse('{"spent":120,"things":[],"paint":"red"}').spent,120)
})
