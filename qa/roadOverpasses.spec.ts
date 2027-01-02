import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,isDrive,nearest,type Edge} from '../src/geography.ts'
import {velycharaBanks} from '../src/places/terrain/velychara.ts'
import {westOverpassBanks} from '../src/places/terrain/westOverpass.ts'
import {Player} from '../src/motion.ts'
import {Traffic,type Motorist} from '../src/traffic.ts'
import {roadCrossings,roadClear,roadSlab,walkSlab} from '../src/roadOverpasses.ts'
import type {Point,Road} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const w=packedWorld.world
const edges=new Map<Road,Edge[]>()
for(const c of w.cells.values())for(const e of c.edges)if(e.r.bridge){
  const list=edges.get(e.r)??edges.set(e.r,[]).get(e.r)!
  if(!list.includes(e))list.push(e)
}

// Crossings still below road clearance, keyed `deck/street`, with the floor
// they must keep. Each one is outside what a deck profile can fix alone.
const exceptions=new Map([
  // Its start abutment is 41 m from the street. A full lift needs an
  // embankment on the joining way 889621707.
  ['889621706/330616039',3.4],
  // Modern Balka bridge: modernBridges.ts draws its own deck from the ends.
  ['102420750/457855451',2.8],
  ['102420751/457855451',2.6],
  ['102420751/227396350',.5],
  // Dnipro HES crest: the dam owns its floor.
  ['368431593/87141800',1.6],
  // Short spans the DEM puts at street level: no ramp room for 5.2 m.
  ['387694544/387694545',-1.2],
])

function crossings(){
  const out=[]
  for(const [r] of w.bridges){
    if(!r.bridge||!isDrive(r))continue
    for(const c of roadCrossings(w.city.roads,r)){
      const e=edges.get(r)!.find(e=>c.s>=e.start-1e-6&&c.s<=e.start+e.len+1e-6)!
      const street=w.height(c.x,c.z)
      out.push({key:r.id+'/'+c.under.id,x:c.x,z:c.z,street,clear:w.deck(e,(c.s-e.start)/e.len)-roadSlab-street})
    }
  }
  return out
}

test('every road deck clears the streets it crosses, apart from recorded exceptions',()=>{
  const all=crossings(),low=new Map<string,number>()
  for(const c of all)if(c.clear<roadClear-.01)low.set(c.key,Math.min(low.get(c.key)??Infinity,c.clear))
  assert.ok(all.length>20,'crossings found: '+all.length)
  assert.deepEqual([...low.keys()].sort(),[...exceptions.keys()].sort())
  for(const [key,clear] of low)assert.ok(clear>=exceptions.get(key)!,key+' fell to '+clear.toFixed(2))
})

test('road deck profiles keep their surveyed end heights',()=>{
  for(const [r,{ends}] of w.deckProfiles)assert.deepEqual(ends,w.bridges.get(r),String(r.id))
})

for(const key of ['97232881/88536883','28655213/161909861'])test('the street below '+key+' stays at street level and open',()=>{
  const c=crossings().find(c=>c.key===key)!
  const p=new Player(w)
  p.x=c.x;p.z=c.z;p.y=c.street
  assert.ok(Math.abs(w.ground(c.x,c.z,c.street,true)-c.street)<.5)
  assert.ok(w.ground(c.x,c.z,undefined,true)>c.street+roadClear)
  assert.ok(p.free(c.x,c.z,false))
  assert.ok(p.free(c.x,c.z,true,0))
})

test('running up the bank below a service bridge never lifts the walker onto the road',()=>{
  const r=w.city.roads.find(r=>r.id===759611110)!
  const [a,b]=r.p,len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  // Cross the last rise in the bank 18 m along the span, as in roam under.
  const x=a[0]+18*u,z=a[1]+18*v,half=r.w/2+9
  const p=new Player(w)
  p.drive=false;p.x=x+v*half;p.z=z-u*half;p.yaw=Math.atan2(-v,-u)
  p.y=w.height(p.x,p.z)
  const deck=w.ground(x,z)
  assert.ok(deck-w.height(x,z)>4.5)
  assert.equal(w.ground(x,z,deck),deck)
  assert.equal(w.ground(x,z,deck,true),deck)
  const across=()=>(p.x-x)*-v+(p.z-z)*u
  for(let i=0;i<180&&across()<half-1;i++){
    const y=p.y
    p.tick(1/30,1,0,true,false,false)
    assert.ok(p.y-y<=1,'lifted by '+(p.y-y)+' m at '+[p.x,p.z])
  }
  assert.ok(across()>=half-1,'walked through to the far bank')
})

test('deck traffic and street traffic do not block each other',()=>{
  const c=crossings().find(c=>c.key==='97232881/88536883')!
  const deck=[...w.bridges.keys()].find(r=>r.id===97232881)!
  const traffic=new Traffic(w)
  traffic.cars=[{x:c.x,z:c.z,u:1,v:0,lane:{road:deck}} as unknown as Motorist]
  assert.ok(traffic.obstacle(c.x,c.z,.93))
  assert.ok(!traffic.obstacle(c.x,c.z,.93,undefined,c.street))
  assert.ok(traffic.obstacle(c.x,c.z,.93,undefined,w.ground(c.x,c.z,undefined,true)))
})

test('stair bridges to a high bank clear each road and keep both stair approaches walkable',()=>{
  const checked=new Set<string>()
  for(const [r,es] of edges){
    if(r.type!=='footway')continue
    const stairs=w.city.roads.filter(q=>q.type==='steps'&&q.p.some(p=>
      [r.p[0],r.p.at(-1)!].some(([x,z])=>Math.hypot(x-p[0],z-p[1])<.05)))
    const hits=roadCrossings(w.city.roads,r)
    if(!stairs.length||!hits.length)continue
    const bank=Math.max(w.height(...r.p[0]),w.height(...r.p.at(-1)!))
    if(hits.some(c=>w.height(c.x,c.z)+roadClear+walkSlab>bank))continue
    const landing=w.deckProfiles.get(r)?.stairs
    assert.ok(landing,String(r.id))
    assert.equal(landing.flights.length,stairs.length)
    for(const c of hits){
      const e=es.find(e=>c.s>=e.start&&c.s<=e.start+e.len)!
      const street=w.height(c.x,c.z),deck=w.deck(e,(c.s-e.start)/e.len)
      assert.ok(deck-walkSlab-street>=roadClear)
      assert.equal(w.ground(c.x,c.z,street,true),street)
      assert.equal(w.ground(c.x,c.z,undefined,true),street)
      assert.equal(w.ground(c.x,c.z,street),street)
      assert.ok(Math.abs(w.ground(c.x,c.z,deck)-deck-.15)<.01)
      checked.add(r.id+'/'+c.under.id)
    }
    const top=r.p[landing.end?r.p.length-1:0]
    for(const [index,step] of stairs.entries()){
      const f=landing.flights[index],turn=f.turn
      const toe=step.p.find(p=>Math.hypot(p[0]-top[0],p[1]-top[1])>1)!
      const path:Point[]=[toe,top]
      if(step.id===162975660)assert.ok(turn)
      if(turn){
        const {lower,depth}=turn
        const a:Point=[lower.toe[0]+lower.u*(lower.run+depth/2),lower.toe[1]+lower.v*(lower.run+depth/2)]
        const b:Point=[f.toe[0]-f.u*depth/2,f.toe[1]-f.v*depth/2]
        path.splice(0,1,lower.toe,a,b)
        // In the map the toe is in w1436487783. That way is a paved walk in the
        // game since 25.12.2026 (docs/places/veselyi-rodzher.md); the turn stays.
        const lane=w.city.roads.find(q=>q.id===1436487783)!
        assert.ok(lane.p.slice(1).some((q,k)=>distance(toe,nearest(...toe,lane.p[k],q))<3),'mapped toe is in the lane')
        assert.ok(w.street(...lower.toe,false,true).d>5,'new toe must be off the road')
      }
      let y=w.height(...path[0])
      for(const route of [path,[...path].reverse()]){
        for(let k=1;k<route.length;k++){
          const a=route[k-1],b=route[k]
          for(let i=0;i<=180;i++){
            const x=a[0]+i/180*(b[0]-a[0]),z=a[1]+i/180*(b[1]-a[1])
            const next=w.ground(x,z,y)
            assert.ok(Math.abs(next-y)<.21,`step ${step.id} at ${k}/${i} changed by ${next-y}`)
            if(turn)assert.ok(w.street(x,z,false,true).d>4,'flight intrudes into street')
            y=next
          }
        }
        if(route===path)assert.ok(y>bank-.7)
        else assert.ok(Math.abs(y-w.height(...path[0]))<.21)
      }
    }
  }
  assert.ok(checked.has('57035321/226883157')&&checked.has('57035321/57014793'))
})

test('Velychara ramp joins both banks and clears the full width of the lower road',()=>{
  const r=w.city.roads.find(r=>r.id===263983534)!
  const e=edges.get(r)![0],c=roadCrossings(w.city.roads,r).find(c=>c.under.id===949070054)!
  for(const i of [0,1])assert.ok(Math.abs(w.height(...r.p[i])-w.deck(e,i)-.14)<.01)
  for(let s=-5;s<=5;s++)for(let t=-4;t<=4;t++){
    const x=c.x+s*.947-t*.322,z=c.z+s*.322+t*.947
    const y=w.height(x,z),deck=w.deck(e,((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/e.len**2)
    assert.ok(deck-roadSlab-y>=roadClear,`clearance ${deck-roadSlab-y} at ${s}, ${t}`)
    assert.equal(w.ground(x,z,y,true),y)
  }
})

test('the paired western overpass clears the lower road and meets gentle approaches',()=>{
  const lower=w.city.roads.find(r=>r.id===1171249041)!
  for(const [deck,approaches] of [[457855445,[457855446,457855442]],[457855448,[457855444,457855447]]] as const){
    const r=w.city.roads.find(r=>r.id===deck)!
    assert.ok(roadCrossings(w.city.roads,r).some(c=>c.under===lower))
    for(const [i,id] of approaches.entries()){
      const end=i?r.p.at(-1)!:r.p[0]
      assert.ok(Math.abs(w.height(...end)-w.bridges.get(r)![i]-.14)<.01,'step at '+deck)
      const road=w.city.roads.find(r=>r.id===id)!
      for(let j=1;j<road.p.length;j++){
        const [x,z]=road.p[j-1],[a,b]=road.p[j],len=Math.hypot(a-x,b-z)
        for(let s=0;s+2<=len;s+=2){
          const at=(s:number)=>w.height(x+(a-x)*s/len,z+(b-z)*s/len)
          if(distance([x,z],end)<160)assert.ok(Math.abs(at(s+2)-at(s))/2<.085,'steep approach '+id)
        }
      }
    }
  }
  // The banks leave the whole lower carriageway at its own level.
  const fill=westOverpassBanks(w.city.roads,()=>0)
  for(let j=1;j<lower.p.length;j++){
    const [x,z]=lower.p[j-1],[a,b]=lower.p[j],len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len
    for(let s=0;s<=len;s+=2)for(const d of [-lower.w/2,0,lower.w/2])assert.equal(fill(x+s*u+d*v,z+s*v-d*u),0)
  }
})

test('both Velychara tracks ride on a common raised bank between the overpasses',()=>{
  const tracks=w.city.roads.filter(r=>r.type==='rail'&&[162780829,782623325].includes(r.id))
  assert.equal(tracks.length,2)
  const fill=velycharaBanks(tracks,()=>0)
  for(const r of tracks){
    for(const p of [r.p[0],r.p.at(-1)!])assert.ok(fill(...p)<.02)
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i]
      for(let j=0;j<10;j++){
        const x=a[0]+j/10*(b[0]-a[0]),z=a[1]+j/10*(b[1]-a[1])
        if(x> -1490&&x< -890)assert.equal(fill(x,z),3.8)
      }
    }
  }
  assert.equal(fill(-986,28),0)
  assert.ok(w.height(-986,-3)>w.height(-986,28)+2)
})

test('the paired railway sits below both sides of Velychara without tilting the carriageways',()=>{
  const tracks=w.city.roads.filter(r=>r.type==='rail'&&[34228953,782623323].includes(r.id))
  assert.equal(tracks.length,2)
  const grade=velycharaBanks(tracks,()=>0)
  const streets=w.city.roads.filter(r=>r.name==='вулиця Величара')
  assert.ok(streets.some(r=>r.id===162975640)&&streets.some(r=>r.id===29498063))
  let samples=0
  for(const r of [...tracks,...streets])for(let i=1;i<r.p.length;i++){
    const [x,z]=r.p[i-1],[a,b]=r.p[i],len=Math.hypot(a-x,b-z)
    const u=(a-x)/len,v=(b-z)/len
    for(let j=0;j<len;j+=2){
      const px=x+j*u,pz=z+j*v
      if(r.type==='rail'){
        if(px< -740||px> -42)assert.equal(grade(px,pz),0)
        if(px< -530||px> -195)continue
        assert.ok(grade(px,pz)< -3)
        for(const side of [-2,2])assert.ok(Math.abs(grade(px+side*v,pz-side*u)-grade(px,pz))<.01)
        samples++
      }else for(const d of [-r.w/2-2,0,r.w/2+2])assert.equal(grade(px+d*v,pz-d*u),0)
    }
  }
  assert.ok(samples>340)
  assert.ok(w.height(-334,-322)-w.height(-334,-356)>3)
})

test('cars beside a raised bridge keep their tyres on the bank outside the rail',()=>{
  // Each line starts 4.66 m from the asphalt and converges to 3.06 m
  // over 16 m. Even the inner corner of a 4.5 by 2 m car clears the
  // 1.75 m concrete shoulder. Probe a level site and the cable ramp.
  for(const [id,station,sign] of [[26733181,40.7,1],[889621706,13.2,1]]){
    const road=w.city.roads.find(r=>r.id===id)!
    const edge=edges.get(road)!.find(e=>e.start<=station&&e.start+e.len>=station)!
    const {a,b,len}=edge,u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const x=a[0]+(station-edge.start)*u,z=a[1]+(station-edge.start)*v
    const at=(s:number,d:number):Point=>[x+s*u-d*sign*v,z+s*v+d*sign*u]
    const half=road.w/2
    for(const direction of [-1,1]){
      const p=new Player(w)
      p.drive=true
      const [px,pz]=at(-16*direction,half+4.66)
      p.x=px;p.z=pz;p.speed=4
      p.yaw=Math.atan2(direction*u+sign*v*.1,sign*u*.1-direction*v)
      p.y=w.ground(px,pz,undefined,true)
      assert.equal(p.y,w.height(px,pz))
      const travelled=()=>Math.hypot(p.x-px,p.z-pz)
      for(let i=0;i<180&&travelled()<16;i++){
        p.tick(1/30,p.speed<4?1:0,0,false,false,false)
        assert.ok(p.free(p.x,p.z)&&!w.wet(p.x,p.z,p.y))
        assert.ok(Math.abs(p.y-w.height(p.x,p.z))<.05,'lifted outside '+id)
      }
      assert.ok(travelled()>=16)
    }
    // A stationary lower-level car stays down. The deck still supports
    // either traveller, and the rail still blocks the edge.
    const [ax,az]=at(0,half+2.84),y=w.height(ax,az),deck=w.ground(x,z)
    const car=new Player(w)
    Object.assign(car,{drive:true,x:ax,z:az,y,yaw:Math.atan2(u,-v)})
    assert.ok(car.free(ax,az))
    car.tick(1/30,0,0,false,false,false)
    assert.equal(car.y,y)
    for(const driving of [false,true]){
      const upper=new Player(w)
      Object.assign(upper,{drive:driving,x,z,y:deck,yaw:car.yaw,speed:driving?4:0})
      for(let i=0;i<24;i++){
        upper.tick(1/30,1,0,false,false,false)
        assert.ok(Math.abs(upper.y-w.ground(upper.x,upper.z,undefined,driving))<.05)
      }
      assert.ok(Math.hypot(upper.x-x,upper.z-z)>1)
      assert.ok(w.wall(...at(0,half+1.59),driving?.93:.32,undefined,true,deck))
    }
  }
})
