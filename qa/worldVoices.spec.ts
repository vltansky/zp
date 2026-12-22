import test from 'node:test'
import assert from 'node:assert/strict'
import {lap,riverBank,seatPool,shipHorn,sirenPass,soundVoices,thunder,ambientMix,type Scene,type Vehicle,type Voice} from '../src/soundScene.ts'
import {processor,seat,seatStride,seats,shot,shotStride,shots} from '../src/soundField.ts'
import {driverStation,hearing} from '../src/radioOwn.ts'
import {stations} from '../src/radioStations.ts'

const ear={x:0,z:0,yaw:0}
const scene={hour:14,rain:false,open:.5,traffic:.4,height:0,inside:false,roof:false,gust:.5} satisfies Scene
function seeded(){let n=7;return ()=>(n=n*16807%2147483647)/2147483647}

// The real processor in Node, fed at the game's HUD rate of nine posts a second.
type Post=(data:unknown)=>void
function render(seconds:number,step:(t:number,post:Post)=>void){
  const scope=globalThis as Record<string,unknown>
  let Field:new(o:unknown)=>{port:{onmessage:(e:{data:unknown})=>void};process(i:unknown,o:Float32Array[][]):boolean}=undefined!
  scope.sampleRate=48000;scope.currentTime=0
  scope.AudioWorkletProcessor=class{port={onmessage:()=>{}}}
  scope.registerProcessor=(_:string,c:typeof Field)=>{Field=c}
  processor()
  const field=new Field({processorOptions:{seats,shots,seat,seatStride,shot,shotStride}})
  const blocks=Math.ceil(seconds*375),left=new Float32Array(blocks*128),right=new Float32Array(blocks*128)
  let last=-1
  for(let b=0;b<blocks;b++){
    const t=b/375
    scope.currentTime=t
    if(t-last>=.11){last=t;step(t,data=>field.port.onmessage({data}))}
    field.process([],[[left.subarray(b*128,b*128+128),right.subarray(b*128,b*128+128)]])
  }
  return {left,right}
}
const level=(a:Float32Array,from=0,to=a.length/48000)=>{
  let s=0
  for(let i=Math.floor(from*48000);i<to*48000;i++)s+=a[i]*a[i]
  return Math.sqrt(s/((to-from)*48000))
}
const peak=(a:Float32Array)=>a.reduce((m,x)=>{assert.ok(Number.isFinite(x));return Math.max(m,Math.abs(x))},0)

test('thunder rolls for seconds, weakens with distance and comes from its bearing',()=>{
  const clap=(distance:number,bearing:number)=>render(8,(t,post)=>{if(!t)post({pose:[0,0,0,1,0],shots:thunder(ear,{distance,bearing,power:.8},seeded())})})
  const near=clap(700,Math.PI/2),far=clap(5200,Math.PI/2)
  assert.ok(level(near.right)>level(far.right)*1.8)
  assert.ok(level(near.right)>level(near.left)*1.15,'east of a listener facing north')
  const west=clap(700,-Math.PI/2)
  assert.ok(level(west.left)>level(west.right)*1.15)
  assert.ok(level(far.right,2,4)>level(far.right)*.3,'still rolling after two seconds')
  assert.ok(level(far.right,7.5,8)<level(far.right)*.2,'and over after eight')
  for(const out of [near,far])assert.ok(peak(out.right)<.99&&peak(out.right)>.1)
})

test('the siren alternates two tones, falls in pitch as it passes and ends silent',()=>{
  const pass=sirenPass(ear,seeded()),pool=seatPool(seats,seatStride)
  assert.equal(pass.at(-1),undefined)
  assert.equal(pass.at(pass.length+.1),undefined)
  assert.equal(pass.at(0)!.row.level,0)
  const {left,right}=render(pass.length,(t,post)=>{const v=pass.at(t);post({pose:[0,0,0,1,0],seats:pool(v?[v]:[]).slice()})})
  assert.ok(peak(left)<.3)
  // Goertzel scan of short slices, highest and lowest tone heard.
  const heard=(from:number)=>{
    const found:number[]=[]
    for(let k=0;k<12;k++){
      const at=Math.floor((from+k*.12)*48000)
      let best=0,top=0
      for(let f=400;f<700;f+=3){
        let a=0,b=0
        for(let i=0;i<4800;i++){const p=2*Math.PI*f*i/48000;a+=left[at+i]*Math.cos(p);b+=left[at+i]*Math.sin(p)}
        if(a*a+b*b>top){top=a*a+b*b;best=f}
      }
      found.push(best)
    }
    return [Math.min(...found),Math.max(...found)]
  }
  const [low,high]=heard(6),[low2,high2]=heard(pass.length-8)
  assert.ok(Math.abs(high/low-1.335)<.03)
  assert.ok(low/low2>1.06&&high/high2>1.06,'approach '+low+' departure '+low2)
  assert.ok(level(right,pass.length/2-2,pass.length/2+2)>level(right,1,5)*1.5)
})

test('boats and helicopters are bounded voices with stable seats, and never count as road traffic',()=>{
  const boat:Vehicle={kind:'boat',x:12,z:0,u:1,v:0,speed:9,rev:.8},heli:Vehicle={kind:'heli',x:0,z:-30,speed:0,rev:.6,up:50}
  const motors=()=>soundVoices(ear,[],[boat,heli],scene).filter(v=>['outboard','wash','rotor','turbine'].includes(v.layer))
  assert.deepEqual(motors().map(v=>v.layer).sort(),['outboard','rotor','turbine','wash'])
  assert.deepEqual(motors().map(v=>v.key),motors().map(v=>v.key))
  assert.equal(new Set(motors().map(v=>v.key)).size,4)
  assert.equal(ambientMix(ear,[],[boat,heli],14,false).road.gain,0)
  const played=(craft:Vehicle)=>{
    const pool=seatPool(seats,seatStride)
    return render(2,(_,post)=>post({pose:[0,0,0,1,0],seats:pool(soundVoices(ear,[],[craft],scene).filter(v=>v.key===craft)).slice()})).left
  }
  const loud=(craft:Vehicle)=>level(played(craft),.5,2)
  assert.ok(peak(played({...heli,x:0,z:0,up:0,rev:1}))<.95)
  assert.ok(loud({...heli,up:300})<loud(heli)*.5,'height counts as distance')
  assert.ok(loud({...boat,x:120})<loud(boat)*.3)
  // The rotor chops: its envelope swings about twelve times a second.
  const rotor=played(heli)
  let swings=0,high=false
  const mean=level(rotor,.5,2)
  for(let t=.5;t<1.5;t+=.01){const now=level(rotor,t,t+.02);if(now>mean*1.05&&!high){high=true;swings++}else if(now<mean*.6)high=false}
  assert.ok(swings>=9&&swings<=15,'swings '+swings)
  assert.equal(soundVoices(ear,[],[{...boat,x:400},{...heli,x:1200}],scene).filter(v=>v.layer==='outboard'||v.layer==='rotor').length,0)
})

test('crickets and trams keep their seats between posts',()=>{
  const tree={type:'tree',p:[2,-6]} as const,tram=()=>({x:9,z:0,u:0,v:1,speed:5,tram:true})
  const keys=()=>soundVoices(ear,[tree],[tram()],{...scene,hour:23}).map(v=>v.key)
  assert.deepEqual(keys(),keys())
  const a=keys(),b=keys()
  assert.ok(a.every((key,i)=>key===b[i]))
})

test('rain drums on a car roof, wet streets hiss and the bank is heard only near the river',()=>{
  const layers=(more:Partial<Scene>)=>new Set(soundVoices(ear,[],[],{...scene,...more}).map((v:Voice)=>v.layer))
  assert.ok(layers({rain:true,inside:true,roof:true}).has('roof'))
  assert.ok(!layers({}).has('river'))
  assert.ok(layers({shore:{x:0,z:-9,d:9}}).has('river'))
  const car={x:5,z:0,speed:11},tyres=(wet:boolean)=>soundVoices(ear,[],[car],{...scene,wet}).find(v=>v.layer==='tyres')!.row
  assert.ok(tyres(true).freq!>tyres(false).freq!*1.5)
  for(const make of [lap,shipHorn])for(let i=0,random=seeded();i<20;i++){
    const out=make(3,-8,random)
    assert.ok(out.length%shotStride===0&&out.every(Number.isFinite))
    for(let o=0;o<out.length;o+=shotStride)assert.ok(out[o+shot.f0]>60&&out[o+shot.length]<=4.1)
  }
})

test('the bank index finds the Dnipro at the island and beach, not city ponds or the avenue',async()=>{
  const {World}=await import('../src/geography.ts')
  const {cityPayload}=await import('../cityPayload.mjs')
  const {gunzipSync}=await import('node:zlib')
  const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const bank=riverBank(world)
  assert.equal(bank(80,-472),undefined,'Sobornyi at April')
  assert.equal(bank(466,-101),undefined,'boulevard fountains')
  let checked=0
  for(const a of world.city.areas)if(a.type==='water'&&a.p.length>700)for(let i=0;i<a.p.length;i+=97){
    const [x,z]=a.p[i],hit=bank(x+3,z)
    assert.ok(hit&&hit.d<9,x+' '+z)
    checked++
  }
  assert.ok(checked>20)
})

test('the radio is full in the cabin, quiet in transit and muffled, placed and fading from the car left behind',()=>{
  const walker={x:0,z:0,yaw:0,view:0,drive:false,belowStreet:false}
  assert.equal(hearing({...walker,drive:true},undefined,false).gain,1)
  assert.equal(hearing(walker,undefined,false).gain,0)
  const at=(x:number,z:number,yaw=0)=>hearing({...walker,yaw},[x,z],false)
  assert.equal(at(3,0).place,'parked')
  assert.ok(at(8,0).pan>.5&&at(-8,0).pan<-.5&&at(8,0,Math.PI).pan<-.5)
  let last=1
  for(let d=2;d<60;d+=2){const now=at(0,-d).gain;assert.ok(now<=last);last=now}
  assert.equal(last,0)
  assert.ok(at(5,0).cut<1600&&at(40,0).cut<at(5,0).cut)
  assert.ok(hearing({...walker,belowStreet:true},[8,0],false).gain<at(8,0).gain*.2)
  const ride=hearing({...walker,trip:{}},[1,0],false)
  assert.ok(ride.place==='transit'&&ride.gain<.25&&ride.cut<4000)
  assert.equal(hearing(walker,[2,0],true).place,'earphones')
  for(const service of [undefined,{},{coach:true},{trolleybus:true}])assert.ok(stations.some(s=>s.id===driverStation(service)))
})
