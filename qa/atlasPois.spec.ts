import {packedWorld} from './packedWorld.ts'
import {gameClubs} from '../src/gameClubs.ts'
import {arrivalSpot} from '../src/arrivalSpot.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import evidence from '../data/atlasPois.json' with {type:'json'}
import {atlasPois, destinations, layoutPois} from '../src/atlasPois.ts'
import {bazaars,within} from '../src/bazaarGrounds.ts'
import type {Point} from '../src/types.ts'

const {world}=packedWorld
const pois=atlasPois(world)
const labels=(width:number,height:number,centre:Point,zoom:number,marks:Point[]=[])=>
  layoutPois(pois,width,height,centre,zoom,marks, label=>label.length*6.5)

test('the expanded map can find period landmarks, waiting areas and signed shops in the scene',()=>{
  for(const id of ['w2090338','w199547954','w162939766','stop/1747386719','n425678139'])
    assert.ok(pois.some(p=>p.id===id),id)
  assert.ok(pois.every(p=>p.p.every(Number.isFinite)))
  assert.equal(new Set(pois.map(p=>p.id)).size,pois.length)
  for(const id of ['w768655275','stop/13252537198','stop/13690495080','n9430357523','n12311685268'])
    assert.ok(!pois.some(p=>p.id===id),id)
})


test('the basement shop remains on the atlas at the Profspilok stair',()=>{
  const [label]=pois.filter(p=>p.id==='n4384886151')
  assert.equal(label.label,'Палітра смаку')
  assert.equal(label.kind,'service')
  assert.ok(Math.hypot(label.p[0]-2379.35,label.p[1]-934.29)<.1)
})

test('all reviewed services and registry kiosks resolve once to loaded geometry',()=>{
  const ids=new Set(pois.map(p=>p.id))
  for(const [id,host,name] of evidence.services)
    assert.ok(ids.has(id==='photo'?'photo/'+host+'/'+name:id),id)
  const details=new Map([...world.cells.values()].flatMap(c=>c.details.map(d=>[d.id,d] as const)))
  assert.equal(pois.find(p=>p.id==='osm/n442092766')?.label,'Шаурма')
  const datedKiosks=new Set(['osm/n1515188502','osm/n4287997928','osm/n442092766','osm/n14189004472'])
  for(const [id,d] of details){
    if(d.kind==='kiosk')assert.equal(ids.has(id),id.startsWith('ts/')||datedKiosks.has(id),id)
  }
  const stops=pois.filter(p=>p.kind==='stop')
  const datedStops=new Set(evidence.stops.map(([id])=>'stop/'+id))
  for(const {id,p,label} of stops){
    assert.deepEqual(p,details.get(id)?.p[0],id)
    if(id.startsWith('stop/'))assert.ok(datedStops.has(id),id)
    for(const other of stops){
      if(id===other.id||label==='Зупинка'||label!==other.label)continue
      assert.ok(Math.hypot(p[0]-other.p[0],p[1]-other.p[1])>=125,id)
    }
  }
})

test('map zoom selectively reveals landmarks, stops and then local services',()=>{
  assert.deepEqual(labels(766,720,[1380,671],.07),[])
  assert.ok(labels(766,720,[1380,671],.44).some(p=>p.poi.kind==='landmark'))
  assert.ok(labels(766,720,[1380,671],.89).some(p=>p.poi.kind==='stop'))
  const local=labels(766,720,[1380,671],1.24)
  assert.ok(local.some(p=>p.poi.kind==='service'))
  assert.ok(labels(766,720,[-2760,-1070],1.24).some(p=>p.poi.id==='w2090338'))
})

test('small screens avoid overlapping labels, protected markers and the canvas edges',()=>{
  const centre:Point=[1380,671], width=390,height=465
  const marks=world.city.places.map(p=>p.p)
  const zoomTools:[number,number,number,number]=[12,410,232,454]
  const drawn=layoutPois(pois,width,height,centre,1.24,marks,s=>s.length*6.5,[zoomTools])
  assert.ok(drawn.length>=2&&drawn.length<=7)
  assert.deepEqual(drawn,layoutPois(pois,width,height,centre,1.24,marks,s=>s.length*6.5,[zoomTools]))
  for(const [i,{box:[l,t,r,b]}] of drawn.entries()){
    assert.ok(l>=0&&t>=0&&r<=width&&b<=height)
    assert.ok(r<=12||b<=410||l>=232||t>=454)
    for(const {box:[a,c,d,f]} of drawn.slice(0,i))assert.ok(r<=a||d<=l||b<=c||f<=t)
    for(const [x,z] of marks){
      const u=width/2+(x-centre[0])*1.24,v=height/2+(z-centre[1])*1.24
      assert.ok(r<=u-18||l>=u+18||b<=v-18||t>=v+18)
    }
  }
})

test('distant legs of the same named interchange produce one label in view',()=>{
  const marks=labels(766,720,[-388,-915],1.44)
  assert.equal(marks.filter(m=>m.poi.label==='просп. Металургів').length,1)
})

test('the three 2016 wall trades have labels at street zoom',()=>{
  for(const [id,label] of [['n4045571651','Ломбард'],['n4233401991','Торгівельний'],['n4239175363','Перукарня']]){
    const pin=pois.find(p=>p.id===id)
    assert.ok(pin,id)
    assert.equal(pin.label,label)
    assert.ok(labels(766,720,pin.p,5).some(mark=>mark.poi===pin),id)
  }
})

test('period bazaars each have one market anchor across the loaded source layers',()=>{
  const expected=new Map([
    ['w98944323','Козацький'],['w99145206','Хортицький'],
    ['w98977350','Ювілейний'],['w89948267','Критий ринок'],['w162824582','Вознесенівський ринок'],
    ['w697411070','Торгові ряди на Тенісній'],['w82487561','Заводський ринок'],
    ['w179278321','Малий ринок'],['w890726461','Ринок Соцміста'],
    ['w179276459','Центральний ринок'],['w418518344','Речовий ринок «Анголенка»'],
    ['w355078170','Великий базар'],['w198796034','Привокзальний ринок'],['w513552272','Авторинок «Слов’янський»']
  ])
  assert.deepEqual(new Map(pois.filter(p=>p.kind==='market').map(p=>[p.id,p.label])),expected)
  for(const [id,label] of expected){
    const matches=pois.filter(p=>p.id===id&&p.label===label)
    assert.equal(matches.length,1,id)
    const site=bazaars.find(b=>b.osm===id)!
    assert.ok(within(...matches[0].p,site.ground),id)
  }
  for(const id of ['w235262446','w890726459','w91234925','w1443062235','n7812920880',
    'n4297237936','n4303458597','n4303458598','n4303458599'])
    assert.ok(!pois.some(p=>p.id===id),id)
})

test('a visible bazaar takes precedence for its name and the adjacent stop keeps its marker',()=>{
  const marks=layoutPois(pois,766,720,[3920,2850],1.14,[],text=>text.length*6.5)
  assert.deepEqual(marks.filter(x=>x.poi.label==='Малий ринок').map(x=>x.poi.id),['w179278321'])
  assert.ok(marks.some(x=>x.poi.kind==='stop'&&x.poi.label==='Зупинка'))
  const stopsOnly=pois.filter(p=>p.kind==='stop')
  assert.ok(layoutPois(stopsOnly,766,720,[3920,2850],1.14,[],text=>text.length*6.5)
    .some(x=>x.poi.label==='Малий ринок'))
})

test('the game club is marked once at its historical building',()=>{
  const clubs=pois.filter(p=>p.label==='Ігротека «Галактика»')
  assert.deepEqual(clubs.map(p=>p.id),['w1434479416'])
})

test('each game club marker matches a walkable landing with solid sides',()=>{
  assert.deepEqual(gameClubs.map(c=>c.name).sort(),['АК','ВК','Галактика'])
  for(const {name,p,id,host,stair} of gameClubs){
    const entry=world.approaches.find(a=>a.buildingId===host&&a.steps===stair)!
    assert.ok(entry&&Math.hypot(entry.x-p[0],entry.z-p[1])<.002,name)
    const at=(d:number,s=0):Point=>[entry.x-entry.v*d+entry.u*s,entry.z+entry.u*d+entry.v*s]
    assert.ok(!world.wall(...at(.85),.32),name)
    assert.ok(world.wall(...at(.85,1.23),.32),name)
    assert.ok(world.wall(...at(.85),.93),name)
    assert.ok(world.ground(...at(.85))>world.ground(...at(1.65))+.2,name)
    for(const drive of [true,false])assert.ok(arrivalSpot(world,p,drive),name)
    const pin=pois.find(q=>q.id===id)!
    assert.equal(pin.label,`Ігротека «${name}»`)
    assert.deepEqual(pin.p,p)
    assert.ok(labels(800,600,p,3).some(m=>m.poi===pin),name)
  }
})

test('the map categories offer reachable places including the first trip stops',()=>{
  const places=['culture','market','food'].flatMap(group=>destinations(pois,group))
  assert.ok(places.length>=40)
  for(const name of ['Думка','Шаурма'])assert.ok(places.some(p=>p.name===name),name)
  assert.deepEqual(places.filter(p=>!arrivalSpot(world,p.target,false)).map(p=>p.name),[])
})

test('Pavlo-Kichkas Cemetery has one visible marker by the approach from Nasosna',()=>{
  const pins=pois.filter(p=>p.label==='Павло-Кічкаське кладовище')
  assert.deepEqual(pins.map(p=>p.id),['w199831091'])
  const pin=pins[0]
  const report:Point=[5293,-4842]
  assert.ok(labels(766,720,report,.85,[report]).some(m=>m.poi===pin))
  // Panning the small map brings the entire name into view without clipping.
  assert.ok(labels(390,465,pin.p,.85,[report]).some(m=>m.poi===pin))
  for(const drive of [true,false]){
    const spot=arrivalSpot(world,pin.p,drive)
    assert.ok(spot&&Math.hypot(spot.x-pin.p[0],spot.z-pin.p[1])<40)
  }
})

test('the Lakhtynska burial mound is labelled near the reported approach',()=>{
  const pins=pois.filter(p=>p.label==='Лахтинський курган')
  assert.deepEqual(pins.map(p=>p.id),['lakhtynskyi-kurhan'])
  const report:Point=[-5022,4012],pin=pins[0]
  assert.ok(labels(766,720,report,3.5,[report]).some(m=>m.poi===pin))
  for(const drive of [true,false]){
    const spot=arrivalSpot(world,pin.p,drive)
    assert.ok(spot&&Math.hypot(spot.x-pin.p[0],spot.z-pin.p[1])<50)
  }
})

test('Young Reader is marked once on the street side of Lobanovskoho 14',()=>{
  const hits=pois.filter(p=>p.label==='Бібліотека «Юний читач»')
  assert.deepEqual(hits.map(p=>p.id),['n1533128848'])
  const pin=hits[0],report:Point=[-1093,-1075]
  assert.ok(labels(766,720,report,3,[report]).some(m=>m.poi===pin))
  assert.ok(!world.wall(...pin.p,.32))
  assert.ok(world.wall(pin.p[0],pin.p[1]-5,.32))
})

test('the Zavodskyi registry has one map pin at the low extension beside 25-Б',()=>{
  const pins=pois.filter(p=>p.label==='Заводський РАЦС')
  assert.deepEqual(pins.map(p=>p.id),['w311086705'])
  const [pin]=pins
  for(const [w,h] of [[390,465],[766,720]]){
    assert.ok(labels(w,h,[2883,-4256],.85).some(m=>m.poi===pin))
  }
  for(const drive of [true,false]){
    const spot=arrivalSpot(world,pin.p,drive)
    assert.ok(spot&&Math.hypot(spot.x-pin.p[0],spot.z-pin.p[1])<40)
  }
})
