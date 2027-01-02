import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,nearest} from '../src/geography.ts'
import {frontCourt} from '../src/civicPlan.ts'
import {lampSite} from '../src/trolleySupports.ts'
import {streetLimits} from '../src/streetPlan.ts'
import {apron,shelterSize,underCanopy} from '../src/platforms.ts'
import {stopWalks,clearFootway} from '../src/stopWalks.ts'
import {earthShoulder} from '../src/stopPlan.ts'
import {pavilionWalls,stopFixtures} from '../src/stopFixtures.ts'
import {paintStopSign,stopSign} from '../src/stopSign.ts'
import {supports} from '../src/platforms.ts'
import {post} from '../src/restaurantCourt.ts'
import {detailBlocked,frame} from '../src/mapDetail.ts'
import {surveyWith} from './surveyWith.ts'

const {city,world}=surveyWith('details')
const nodes=city.items.filter(i=>i.type==='bus_stop')
const stops=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.kind==='bus_stop')

test('OSM stop inventory keeps explicit no separate from absence',()=>{
  assert.equal(nodes.length,499)
  assert.equal(new Set(nodes.map(n=>n.node)).size,nodes.length)
  assert.equal(nodes.filter(n=>n.stop?.shelter===false).length,66)
  assert.equal(nodes.filter(n=>n.stop?.shelter===true).length,208)
  assert.equal(nodes.filter(n=>n.stop?.bench===true).length,172)
  assert.equal(nodes.filter(n=>n.stop?.bin===true).length,66)
})
test('surveyed shelters keep the recorded lighting, notice cases and asphalt',()=>{
  assert.equal(nodes.filter(n=>n.stop?.lit).length,42)
  assert.equal(nodes.filter(n=>n.stop?.lit===false).length,6)
  assert.equal(stops.filter(d=>d.stop?.lit&&d.stop.shelter).length,36)
  assert.equal(stops.filter(d=>d.stop?.board==='timetable').length,5)
  assert.equal(stops.filter(d=>d.stop?.board==='realtime').length,4)
  assert.equal(stops.filter(d=>d.surface==='asphalt').length,15)
})

test('street props respect the full stop pad, including registry wings and tile edges',()=>{
  const sites=[...world.cells.values()].flatMap(c=>c.details).filter(r=>r.kind==='bus_stop'||r.kind==='shelter')
  assert.equal(sites.length,532)
  assert.equal(lampSite(world,1581.74084,662.35507),false,'pole through ts/1080')
  const registry=sites.filter(d=>d.kind==='shelter')
  assert.equal(registry.length,30)
  assert.ok(new Set(registry.map(r=>shelterSize(r).length)).size>8)
  for(const s of sites){
    const at=frame(s),{width,depth}=apron(s)
    for(const u of [-width/2-.35,0,width/2+.35])for(const v of [-depth/2-.31,depth/2+1.5]){
      const p=at(u,v)
      assert.ok(streetLimits(world.near(...p),world).onPlatform(...p),s.id+' apron edge')
    }
  }
})

test('Poliaka platform faces the road, with an accessible front and solid posts',()=>{
  const stop=stops.find(d=>d.id==='stop/5028826021')
  assert.ok(stop)
  assert.deepEqual(stop.p[0],[78.14,-496.42])
  assert.ok(stop.stop?.shelter&&stop.stop.bench&&stop.stop.bin)
  const at=frame(stop)
  assert.ok(world.street(...at(0,.9),false,true).d<world.street(...at(0,-.9),false,true).d)
  assert.ok(world.wall(...at(-1.93,-.59),.1))
  assert.equal(world.wall(...at(0,.64),.28),false)
})

test('a stop marker and the front corner of a shelter never pinch the same walking line',()=>{
  const conflicts:string[]=[]
  let signs=0
  for(const s of stops){
    const sign=stopFixtures(s).find(f=>f.kind==='sign')
    if(!sign)continue
    signs++
    const at=frame(s),p=at(sign.u,sign.v)
    for(const f of pavilionWalls(s)){
      const q=at(f.u,f.v)
      if(distance(p,q)>=.64+f.radius+sign.radius)continue
      for(const e of world.near(...p).edges){
        if(e.r.bridge||!['footway','pedestrian','path'].includes(e.r.type))continue
        if(distance(p,nearest(...p,e.a,e.b))<.32+sign.radius&&distance(q,nearest(...q,e.a,e.b))<.32+f.radius)
          conflicts.push(s.id+' on '+e.r.id)
      }
    }
  }
  assert.equal(signs,501)
  assert.deepEqual(conflicts,[])
})

test('the three narrow approaches have a continuous walking line inside the mapped footway',()=>{
  for(const [id,way,side] of [[1738581410,913456385,.24],[255004948,162954023,-.24],[13333453195,1442414627,-.24]]){
    const stop=stops.find(s=>s.id==='stop/'+id)!
    const post=frame(stop)(2.58,.38)
    const e=world.near(...post).edges.find(e=>e.r.id===way&&distance(post,nearest(...post,e.a,e.b))<.7)!
    const [x,z]=nearest(...post,e.a,e.b),u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
    assert.ok(Math.abs(side)+.32<=e.r.w/2)
    for(let i=-30;i<=30;i++)assert.ok(!world.wall(x+i*.05*u-side*v,z+i*.05*v+side*u,.32),stop.id)
  }
})

test('exposed stops preserve explicitly mapped furniture and no invisible bench',()=>{
  const bare=stops.find(d=>d.id==='stop/4282998690')
  assert.ok(bare)
  assert.equal(bare.stop?.shelter,false)
  assert.equal(detailBlocked(bare,...frame(bare)(0,-.39),.2),false)
  const seat=stops.find(d=>d.id==='stop/3048897386')
  assert.ok(seat)
  assert.equal(seat.stop?.shelter,false)
  assert.equal(seat.stop?.bin,true)
  assert.equal(detailBlocked(seat,...frame(seat)(0,-.39),.2),true)
})
test('recover Shevchenka at the kerb without moving the source or putting posts in lanes',()=>{
  const stop=stops.find(d=>d.id==='stop/442085330')
  assert.ok(stop?.stop?.shelter)
  assert.deepEqual(nodes.find(n=>n.node===442085330)?.p,[419.57,-214.74])
  assert.ok(distance(stop.p[0],[419.57,-214.74])<4)
  assert.ok(stops.length>=220)
  assert.equal(new Set(stops.map(d=>d.id)).size,stops.length)
  for(const s of stops){
    const {edge,d}=world.street(...s.p[0],false,true)
    assert.ok(edge&&d>edge.r.w/2+.4,s.id)
    assert.ok(world.near(...s.p[0]).covers.includes(s))
  }
})

test('every surveyed stop has one platform on its reviewed verge',()=>{
  const surveyed=[...nodes,...world.city.items.filter(i=>i.type==='bus_stop'&&[-30758731,-34001,-34004].includes(i.node!))]
  assert.equal(surveyed.length,502)
  const mapped=new Set(stops.map(s=>s.id))
  const unresolved=surveyed.filter(n=>!mapped.has('stop/'+n.node)).map(n=>n.node!).sort((a,b)=>a-b)
  assert.deepEqual(unresolved,[])
  assert.equal(stops.length,surveyed.length)
  for(const s of stops){
    const n=surveyed.find(o=>'stop/'+o.node===s.id)!
    if(distance(n.p,s.p[0])>6){
      const {edge,d}=world.street(...n.p,false,true)
      if(n.node===1461011200||n.node===3901484928){
        assert.equal(edge?.r.type,'trunk')
        assert.ok(Math.abs(distance(n.p,s.p[0])-6.12)<.01)
      }else if(n.node===13252537198){
        assert.equal(edge?.r.id,1444303324)
        assert.ok(distance(n.p,s.p[0])<9.9)
      }else{
        assert.ok(edge?.r.oneway&&d<.05&&n.stop?.shelter)
        assert.ok(distance(n.p,s.p[0])<=Math.hypot(edge.r.w/2+2.28,5.4))
      }
    }
    for(const k of ['shelter','bin','bench'] as const)if(n.stop?.[k]!==undefined)assert.equal(s.stop?.[k],n.stop[k])
  }
})

test('reviewed stops face the correct kerb with a walkable route to it',()=>{
  for(const id of [1461011200,3901484928,1735563374,3048499378,3048499380,13153140565,13252537198,13690495080,13690495083,13695258539]){
    const s=stops.find(r=>r.id==='stop/'+id)!
    const p=s.p[0],at=frame(s),{edge,d}=world.street(...p,false,true)
    assert.ok(edge,s.id)
    const gap=d-edge.r.w/2
    if(id===1461011200||id===3901484928){
      const [x,z]=nodes.find(n=>n.node===id)!.p
      const side=(edge.b[0]-edge.a[0])*(p[1]-z)-(edge.b[1]-edge.a[1])*(p[0]-x)
      assert.equal(Math.sign(side),id===1461011200?1:-1)
    }
    assert.ok(world.street(...at(0,1),false,true).d<d,s.id)
    const clear=[0,-1,1].some(u=>{
      for(let v=.66;v<gap;v+=.2){
        const q=at(u,v)
        if(world.wall(...q,.32)||world.wet(...q))return false
      }
      return true
    })
    assert.ok(clear,s.id)
  }
})

test('Sobornyi keeps covered approaches and open boarding lanes at the paired platforms',()=>{
  for(const id of [442086694,622289924,1054380481,1054380500,4126457164,4281115356,13432089245]){
    const s=stops.find(r=>r.id==='stop/'+id)!
    assert.ok(s.stop?.shelter,s.id)
    for(const u of supports(s))assert.ok(world.wall(...frame(s)(u,-.87),.065),s.id)
    assert.ok(!world.wall(...frame(s)(0,.65),.3),s.id)
  }
  const entrances=[...world.cells.values()].flatMap(c=>c.details).filter(r=>r.kind==='underpass')
  assert.equal(entrances.length,4)
  for(const r of entrances){
    assert.ok(world.wall(...r.p[0],.28))
    // The phone shop of Соборний 9А surrounds all but the mouth of this one.
    const u=r.id==='steps/163288112'?-5:0
    assert.ok(!world.wall(...frame(r)(u,r.portal!.depth/2+.72),.28),r.id)
  }
})

test('the restaurant pylon lies on the railing and leaves the entrance open',()=>{
  assert.ok(world.wall(...post,.14))
  for(let v=1;v<26;v++)assert.ok(!world.wall(-405.45-.649*v,-929.975+.761*v,.36))
})

test('the paved Ukraina forecourt reaches the gallery without filling the circus side',()=>{
  assert.ok(frontCourt(1568.73,757.38))
  assert.ok(frontCourt(1591,787))
  assert.ok(!frontCourt(1590,729))
})

test('Metalurhiv concrete blocks stay on the opposite pavement with walkable gaps',()=>{
  const s=stops.find(d=>d.id==='stop/4126457164')!
  const at=frame(s)
  for(const u of [-1.62,-.4,.82,2.04]){
    const point=at(u,11.09),{d,edge}=world.street(...point,false,true)
    assert.ok(edge&&d-edge.r.w/2>.3)
    assert.ok(world.wall(...point,.05),'missing block at '+u)
    assert.ok(!world.wall(...at(u+.61,11.09),.34))
    assert.ok(!world.wall(...at(u,11.88),.34))
  }
})

test('stop signs use only direct bus memberships and never borrow a nearby route or a missing name',()=>{
  const signs=stops.map(stopSign)
  const sign=(id:number)=>stopSign(stops.find(s=>s.id==='stop/'+id)!)
  assert.equal(signs.filter(s=>s.name).length,463)
  assert.deepEqual(sign(-30758731),{name:'ТЦ «Ашан»',trolley:false,electric:[],buses:[]})
  assert.equal(signs.filter(s=>s.buses.length).length,52)
  assert.deepEqual(sign(4471677093).buses,['38'])
  assert.deepEqual(sign(13201059047).buses,['38'])
  assert.ok(signs.every(s=>s.buses.every(ref=>!['17','18','29'].includes(ref))))
  assert.ok(sign(4471677093).electric.includes('9'))
  assert.deepEqual(sign(622289924),{name:'вул. Сталеварів',trolley:true,electric:['3','8','14','25'],buses:'4 40 46 61 62 63а 68 68а 69 72 75 76 77 77а 79 80 81 85 88 89 93'.split(' ')})
  assert.deepEqual(sign(4126457164).buses,['87'])
  assert.deepEqual(sign(13432089245).buses,[])
  assert.equal(sign(9797877296).name,'')
  assert.equal(sign(9797877296).buses.length,0)
  for(const s of signs)assert.equal(new Set(s.buses).size,s.buses.length)
})

test('dense and sparse signs use light names on blue and dark routes on paper',()=>{
  // A compressed pictogram saves and restores the current fill along with its scale.
  const stack:string[]=[],text=new Map<string,string>()
  const g={
    fillStyle:'',
    save(){stack.push(this.fillStyle)},restore(){this.fillStyle=stack.pop()!},
    createLinearGradient:()=>({addColorStop(){}}),scale(){},beginPath(){},roundRect(){},
    fill(){},fillRect(){},arc(){},moveTo(){},lineTo(){},stroke(){},
    fillText(label:string){text.set(label,this.fillStyle)}
  }
  for(const count of [6,7]){
    const buses=Array.from({length:count},(_,i)=>String(i+1))
    text.clear()
    paintStopSign(g as unknown as CanvasRenderingContext2D,{name:'Майдан Вернадського',trolley:true,buses,electric:[]})
    assert.equal(text.get('Майдан'),'#f2f0e4')
    assert.equal(text.get('Вернадського'),'#f2f0e4')
    assert.equal([...text].find(([label])=>label.includes('1'))?.[1],'#181e24')
  }
})

test('a standalone sign by a dirt road does not create a concrete waiting island',()=>{
  const dirt=stops.filter(s=>earthShoulder(world,s)).map(s=>s.id).sort()
  assert.deepEqual(dirt,['stop/9797873782','stop/9797877296'])
  const stop=stops.find(s=>s.id===dirt[0])!
  assert.ok(!earthShoulder(world,{...stop,stop:{bench:true}}))
  assert.ok(!earthShoulder(world,{...stop,surface:'asphalt'}))
})

test('on-road platforms use the right verge of each one-way carriageway',()=>{
  for(const id of [1747386719,1747386720,1747386735]){
    const n=nodes.find(n=>n.node===id)!
    const s=stops.find(s=>s.id==='stop/'+id)
    assert.ok(s?.stop?.shelter&&s.stop.bench,s?.name??String(id))
    const {edge,d}=world.street(...n.p,false,true)
    assert.ok(edge?.r.oneway&&d<.05)
    const [x,z]=s.p[0],dx=(edge.b[0]-edge.a[0])/edge.len,dz=(edge.b[1]-edge.a[1])/edge.len
    const u=(x-n.p[0])*dx+(z-n.p[1])*dz,v=(z-n.p[1])*dx-(x-n.p[0])*dz
    assert.ok(Math.abs(u)<=5.41&&Math.abs(v-edge.r.w/2-2.28)<.05)
    const at=frame(s)
    assert.ok(!world.wall(...at(0,.66),.4))
    assert.ok(world.street(...at(0,.7),false,true).d<world.street(...at(0,-.7),false,true).d)
  }
})

test('the river-side lattice has a side bench, clear centre and open path behind it',()=>{
  const s=stops.find(s=>s.id==='stop/1747386719')!
  const at=frame(s)
  assert.ok(!world.wall(...at(0,-.39),.32))
  for(const u of [-1.68,1.68])for(const v of [-.48,0,.48])assert.ok(world.wall(...at(u,v),.14))
  assert.ok(world.wall(...at(-1.42,.05),.14))
  assert.ok(world.wall(...at(0,-8),.14))
  assert.ok(!world.wall(...at(6,-8),.4))
})

test('detached shelter aprons connect to nearby paved walks without crossing the carriageway',()=>{
  const shelters=[...world.cells.values()].flatMap(c=>c.details).filter(s=>s.kind==='shelter')
  const connected=[]
  for(const s of shelters){
    const [p]=s.p
    const links=stopWalks(world,world.near(...p)).filter(b=>distance(b.a,p)<5)
    if(!links.length)continue
    assert.equal(links.length,2,s.id)
    connected.push(s.id)
    for(const {a,b} of links){
      for(let i=0;i<=10;i++){
        const x=a[0]+(b[0]-a[0])*i/10,z=a[1]+(b[1]-a[1])*i/10
        assert.ok(clearFootway(world,x,z),s.id)
        assert.ok(streetLimits(world.near(x,z),world).onWalk(x,z),s.id)
      }
    }
  }
  assert.deepEqual(connected.sort(),['ts/1080','ts/482','ts/707'])
})

test('September prints only attach to three covered boarding points and stay out of the walking lane',async()=>{
  const {septemberStop}=await import('../src/septemberStops.ts')
  const seen=new Map<string,number>()
  for(const c of world.cells.values())for(const r of c.details){
    if(r.kind!=='bus_stop'&&r.kind!=='shelter')continue
    const blocks:number[][]=[]
    septemberStop({block(...v:number[]){blocks.push(v)}} as unknown as import('../src/street.ts').Batch,r,()=>0)
    if(!blocks.length)continue
    assert.ok(r.stop?.shelter)
    assert.ok(!seen.has(r.id))
    seen.set(r.id,blocks.length)
    for(const [x,y,z,,h] of blocks){
      const a=r.angle??0
      const v=(z-r.p[0][1])*Math.cos(a)-(x-r.p[0][0])*Math.sin(a)
      assert.ok(y-h/2>=2.04||v<-.62,r.id)
    }
  }
  assert.deepEqual(seen,new Map([['stop/2085527472',2],['stop/1738581410',3],['stop/1748616261',4]]))
})


test('Baburka has two yellow canopies separated by an opening at the pole',()=>{
  const stop=stops.find(r=>r.id==='stop/4126457164')!,at=frame(stop)
  assert.ok(!underCanopy(stop,...at(0,0)))
  assert.equal(supports(stop).length,6)
  for(const side of [-1,1]){
    for(const u of [1.5,3,5,8])assert.ok(underCanopy(stop,...at(side*u,0)))
    assert.ok(!world.wall(...at(side*.45,.65),.32))
  }
})
