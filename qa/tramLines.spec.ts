import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/geography.ts'
import {callsAt,onward,trackGraph,tramLines,tramStops,type Track} from '../src/tramTrack.ts'
import {trackSpacing} from '../src/tramSpacing.ts'
import {halfLength,halfWidth,Trams,type Tram} from '../src/trams.ts'
import {surveyWorld} from './surveyWorld.ts'

// The whole tram class, city wide: every mapped line, every stop, every
// double-track section. Figures come from data/tramLines.json (OSM extract
// of 2026-12-19), the line 3 and 16 supplements and the spread geometry the World builds.
const {city,world}=surveyWorld
const bounds=city.bounds
const tracks=trackGraph(world.city.roads,bounds)
const ahead=(t:Track)=>t.next.length>0||!!t.exit

test('every mapped tram line and stop is on the running network',()=>{
  assert.equal(tramLines.length,7)
  const refs=tramLines.map(l=>l.ref).sort()
  assert.deepEqual(refs,['10','12','14','15','16','3','8'])
  const live=new Set(tracks.map(t=>t.road.id))
  for(const l of tramLines)assert.ok(l.ways.some(w=>live.has(w)),`line ${l.ref} has no running track`)
  const halts=tracks.flatMap(t=>t.stops.map(at=>[t.road.id,t.a[0]+t.u*at,t.a[1]+t.v*at] as const))
  for(const s of tramStops)assert.ok(halts.some(([road,x,z])=>road===s.road&&Math.hypot(x-s.p[0],z-s.p[1])<1.5),
    `stop ${s.name??s.id} is off the running track`)
  const metres=tracks.filter(t=>!t.reversed).reduce((a,t)=>a+t.len,0)
  assert.ok(metres>57000,`${metres.toFixed(0)} m of running track`)
})

test('every directed segment offers the nearest stop first and keeps its name',()=>{
  for(const t of tracks){
    assert.equal(t.stops.length,t.names.length)
    for(const [i,at] of t.stops.entries()){
      if(i)assert.ok(at>=t.stops[i-1],`way ${t.road.id}: ${t.stops[i-1]} before ${at}`)
      assert.ok(tramStops.some(s=>s.road===t.road.id&&(s.name??'')===t.names[i]&&
        Math.hypot(t.a[0]+t.u*at-s.p[0],t.a[1]+t.v*at-s.p[1])<1.5),`misnamed stop on ${t.road.id}`)
    }
  }
})

const shared=[
  'Вокзал "Запоріжжя-1"','ЗАЗ','Автовокзал','Пл. Соборна','вул. Троїцька','майдан Волі',
  'вул. 1-а Ливарна','вул. Фортечна','Малий ринок','Майдан Вернадського','вул. Шкільна',
  'Вулиця Перемоги','Бульв. Центральний','вул. Патріотична','Вул. Якова Новицького',
  'Універмаг "Україна"','Запоріжцирк','вул. Заводська','вул. Діагональна',
]

function circuit(ref:string){
  const line=tramLines.find(l=>l.ref===ref)!
  const start=tracks.find(t=>t.road.id===1193075796&&t.names.includes(shared[0]))!
  const seen=new Set<Track>(),calls:string[]=[]
  let t=start
  while(!seen.has(t)){
    seen.add(t)
    for(const [i,s] of t.service.entries())if(callsAt(s,line))calls.push(t.names[i])
    t=onward(t,line)
  }
  assert.equal(t.id,start.id)
  return calls
}

function returning(north:string[]){
  const south=[...north].reverse()
  south.splice(south.indexOf('вул. Шкільна'),0,'Парк "Перемоги"')
  return south
}

test('line 3 calls at 27 stops to Zaporizhzhia Live and 28 back, once on each approach',()=>{
  const north=[...shared,'Південелектромонтаж','Доменна','Дніпроспецсталь','Запоріжсталь',
    'Вулиця Цимлянська (Автомобільна)','Завод Штучних шкір','РМЗ','Запоріжжя-Ліве (висадка)']
  const south=returning(north)
  south[0]='Запоріжжя-Ліве (посадка)'
  assert.deepEqual(circuit('3'),[...north,...south])
})

test('line 16 calls at 38 stops towards Pavlo-Kichkas and 39 towards the station',()=>{
  const north=[...shared,'Завод склофлюсів',
    'Запоріжкокс','Завод феросплавів','Автоколона','Північне шосе',"Шлаковий кар'єр",'Мартени',
    'Листопрокат','Сталепрокатний завод','Водолікарня','Шлакоблочний завод','ПрАТ "Запоріжвогнетрив"',
    'вул. Павла Глазового','БК "Заводський"','вул. Фільтрова','Молодіжна','вул. Мирослава Симчича',
    'вул. Вроцлавська','Павло-Кічкас',
  ]
  assert.deepEqual(circuit('16'),[...north,...returning(north)])
})

test('line 8 takes the eastern branch, turns at Kremniipolimer and rejoins 16 at Kichkas',()=>{
  const line=tramLines.find(l=>l.ref==='8')!
  const start=tracks.find(t=>t.road.id===82379964)!
  assert.ok(start)
  const served:string[]=[],ways=new Set<number>(),seen=new Set<Track>()
  let t=start,metres=0
  while(t&&!seen.has(t)){
    seen.add(t)
    ways.add(t.road.id)
    metres+=t.len
    for(const [i,s] of t.service.entries())if(callsAt(s,line))served.push(t.names[i])
    t=onward(t,line)
  }
  assert.equal(t.id,start.id)
  assert.ok(metres>11800&&metres<11850)
  assert.deepEqual([...ways],[82379964,1487168351,839629296,1193126009,1193126008,199832657,1487168352,1180493153,82379376,82379502])
  const east=['вул. Теплична','Північне селище','Домобудівний комбінат','ЗТМК','Спецуправління','На вимогу']
  const west=['вул. Павла Глазового','БК "Заводський"','вул. Фільтрова','Молодіжна','вул. Мирослава Симчича','вул. Вроцлавська','Павло-Кічкас']
  assert.deepEqual(served,[...east,'Кремнійполімер',...east.reverse(),...west,...west.reverse()])
})

test('supplementary calls do not change the service on other lines sharing the track',()=>{
  for(const line of tramLines.filter(l=>l.ref!=='16'&&l.ref!=='3'&&l.ref!=='8')){
    const served=tracks.filter(t=>line.roads.has(t.road.id)).flatMap(t=>t.service)
    assert.deepEqual(served.filter(s=>callsAt(s,line)).map(s=>s.id),served.filter(s=>typeof s.id==='number').map(s=>s.id))
  }
})

test('a tram can always go on: no interior dead ends, exits only at the map edge',()=>{
  for(const t of tracks){
    assert.ok(ahead(t),`track ${t.road.id} ends without a continuation`)
    if(!t.exit)continue
    const [x,z]=t.b
    const edge=Math.min(x-bounds[0],bounds[2]-x,z-bounds[1],bounds[3]-z)
    assert.ok(edge<5,`exit on ${t.road.id} is ${edge.toFixed(0)} m inside the map`)
  }
})

test('double track is spread to the gauge spacing away from switches',()=>{
  const one=tracks.filter(t=>!t.reversed)
  let pair=0,tight=0
  for(const t of one)for(let s=1;s<t.len;s+=2){
    const x=t.a[0]+t.u*s,z=t.a[1]+t.v*s
    let best=Infinity
    for(const o of one){
      if(o.road===t.road||Math.abs(o.u*t.u+o.v*t.v)<.95)continue
      if(Math.abs(o.a[0]-x)>o.len+6||Math.abs(o.a[1]-z)>o.len+6)continue
      const dx=o.b[0]-o.a[0],dz=o.b[1]-o.a[1],q=((x-o.a[0])*dx+(z-o.a[1])*dz)/(o.len*o.len)
      if(q<=0||q>=1)continue
      best=Math.min(best,Math.hypot(x-o.a[0]-dx*q,z-o.a[1]-dz*q))
    }
    if(best>6)continue
    pair+=2
    // Two tram bodies 2.5 m wide pass at 2.5 m between centres only by
    // touching. The residue sits in the 24 m tapers at pinned switches.
    if(best<2*halfWidth)tight+=2
  }
  assert.ok(pair>40000,`${pair} m of double track`)
  assert.ok(tight/pair<.02,`${tight} of ${pair} m closer than ${2*halfWidth} m (target ${trackSpacing} m)`)
})

test('trams run the network, stop at stops and never jam',()=>{
  const trams=new Trams(world)
  let acc=0
  const observers:{x:number;z:number}[]=[]
  for(const t of trams.tracks){
    if(t.reversed)continue
    acc+=t.len
    // Beside the track: a listener on the rails holds the tram, by design.
    if(acc>5000){acc=0;observers.push({x:t.a[0]-t.v*20,z:t.a[1]+t.u*20})}
  }
  assert.ok(observers.length>=10)
  let seen=0,arrivals=0
  for(const p of observers){
    trams.reset(p)
    const idle=new Map<Tram,number>()
    const all=new Set<Tram>()
    for(let i=0;i<20*300;i++){
      const before=new Map(trams.trams.map(t=>[t,t.dwell]))
      trams.frame(p,.05)
      for(const t of trams.trams){
        all.add(t)
        if((before.get(t)??1)<=0&&t.dwell>0)arrivals++
        idle.set(t,t.speed<.05&&t.dwell<=0?(idle.get(t)??0)+.05:0)
        assert.ok(Math.abs(t.yFront-trams.railTop(t.front))<1e-9)
        const bogies=Math.hypot(t.front.x-t.rear.x,t.front.z-t.rear.z)
        // 6.4 m along the rail; the chord shortens on the tightest loops (about 12 m radius).
        assert.ok(bogies>6.05&&bogies<=6.4001,`bogie chord ${bogies.toFixed(2)} m`)
      }
    }
    for(const [t,s] of idle)assert.ok(s<60||!trams.trams.includes(t),`tram on ${t.track.road.id} idle ${s.toFixed(0)} s near ${p.x.toFixed(0)},${p.z.toFixed(0)}`)
    seen+=all.size
  }
  assert.ok(seen>100,`${seen} trams`)
  assert.ok(arrivals>seen/2,`${arrivals} stop arrivals for ${seen} trams`)
})

test('a tram holds short of a player standing on the track',()=>{
  const trams=new Trams(world)
  const t0=trams.tracks.find(t=>!t.reversed&&t.len>70&&t.stops.length===0&&t.prev.length>0)!
  const p={x:t0.a[0]+t0.u*55,z:t0.a[1]+t0.v*55}
  trams.reset(p)
  const tram=(trams as unknown as {spawn(track:Track,at:number,seed:number):Tram|undefined}).spawn(t0,10,1)
  assert.ok(tram)
  tram.speed=8
  trams.trams=[tram]
  assert.equal(trams.heard[0].tram,true)
  assert.equal(trams.heard[0],tram,'each sound update keeps the same tram voice')
  for(let i=0;i<20*30;i++)trams.frame(p,.05)
  const gap=Math.hypot(tram.x-p.x,tram.z-p.z)
  assert.ok(tram.speed<.05,`still at ${tram.speed.toFixed(2)} m/s`)
  assert.ok(gap>halfLength,`stopped ${gap.toFixed(1)} m from the player`)
})

test('a car shoves a tram along its rails, never sideways off them',async()=>{
  const {Player}=await import('../src/motion.ts')
  const {targetAt}=await import('../src/contactTargets.ts')
  const trams=new Trams(world)
  const district={pages:new Map()} as never
  const movers={shove:()=>{},loose:{at:()=>undefined},trams} as never
  // Long straight runs with an open street around them.
  const runs=trams.tracks.filter(t=>!t.reversed&&t.len>80&&t.prev.length>0&&!t.edge.r.bridge)
  function crash(kind:'rear'|'front'|'side',t0:Track){
    const tram=(trams as unknown as {spawn(track:Track,at:number,seed:number):Tram|undefined}).spawn(t0,45,1)
    if(!tram)return
    trams.trams=[tram];tram.speed=0;tram.dwell=60
    const p=new Player(world)
    const {u,v}=tram,sign=kind==='front'?-1:1
    // Rear: drive along the track into the tail. Front: into the nose, the other way. Side: square on.
    const [fx,fz]=kind==='side'?[-v,u]:[u*sign,v*sign]
    const back=kind==='side'?halfWidth+5:halfLength+5
    p.drive=true;p.yaw=Math.atan2(fx,-fz);p.speed=15
    p.x=tram.x-fx*back;p.z=tram.z-fz*back;p.y=world.ground(p.x,p.z)
    p.obstacle=(x,z,r)=>trams.obstacle(x,z,r)
    if(!p.free(p.x,p.z)||!p.free(p.x+fx*2,p.z+fz*2))return
    p.vehicleTarget=(x,z,r)=>targetAt(world,district,[],x,z,r,movers)
    const start={x:tram.x,z:tram.z}
    for(let i=0;i<240;i++){
      p.tick(1/60,0,0,false,false,false)
      trams.frame({x:p.x,z:p.z,yaw:p.yaw,drive:true},1/60)
      assert.ok(p.free(p.x,p.z))
    }
    const along=(tram.x-start.x)*u+(tram.z-start.z)*v,across=Math.abs((tram.x-start.x)*v-(tram.z-start.z)*u)
    return {along,across,speed:p.speed,drift:tram.drift}
  }
  let rear=0,front=0,side=0
  for(const t0 of runs){
    const r=crash('rear',t0),f=crash('front',t0),s=crash('side',t0)
    if(r){assert.ok(r.along>.2&&r.across<.05&&r.speed<2&&!r.drift,JSON.stringify(r));rear++}
    if(f){assert.ok(f.along< -.2&&f.across<.05,JSON.stringify(f));front++}
    if(s){assert.ok(Math.abs(s.along)<.02&&s.across<.02,JSON.stringify(s));side++}
    if(rear>=4&&front>=4&&side>=4)break
  }
  assert.ok(rear>=4&&front>=4&&side>=4,[rear,front,side].join(' '))
})
