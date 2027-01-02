import {surveyWorld} from './surveyWorld.ts'
import {academy226,academyCampus} from '../src/academy226Plan.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import type {Face} from '../src/masonry.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {paved} from '../src/groundGrid.ts'
import {osnovaCampus,osnovaId} from '../src/edu/osnovaPlan.ts'
import {sonechkoBuilding,sonechkoCampus} from '../src/sonechkoPlan.ts'
import {gorobchikBuilding,gorobchikCampus} from '../src/gorobchikPlan.ts'
import {lyceum79,lyceum79Campus} from '../src/quarter20.ts'
import {gymnasiumId} from '../src/gymnasiumPlan.ts'
import {institutionFront} from '../src/institution.ts'
import {fascia,institutionKind,institutions,periodName,plaque,typology,walkRing,type Institution} from '../src/institutionPlan.ts'
import {REGISTRIES} from './gapAudit.mjs'
import type {Building,Point} from '../src/types.ts'

const {city,world}=surveyWorld
const byId=new Map(world.city.buildings.map(b=>[b.id,b]))
const claimed=world.city.buildings.filter(b=>institutions.has(b))
const inside=(x:number,z:number,p:Point[])=>{
  let yes=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[u,v]=p[j];if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))yes=!yes}
  return yes
}
const segment=([x,z]:Point,a:Point,b:Point)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)
}
const onRing=(p:Point,ring:Point[])=>ring.some((a,k)=>segment(p,a,ring[(k+1)%ring.length])<.02)

test('school numbers on Zavodskyi plaques follow the campus and POI, not the street number',()=>{
  assert.equal(city.campuses!.find(c=>c.id==='w1195035879')?.name,'Запорізька загальноосвітня школа №36')
  for(const [way,number,street] of [[82513303,4,'26'],[311086256,46,'29'],[1195063276,36,'12']] as const){
    const b=byId.get(way)!
    assert.equal(b.number,street)
    const plan=institutions.get(b)!
    assert.equal(plan.kind,'school')
    assert.ok(plaque(plan).join(' ').includes('№'+number))
  }
})

test('Zavodska 9 faces the street as a vocational school without residential balconies',()=>{
  const b=byId.get(580830704)!
  const plan=institutions.get(b)!,front=plan.front!
  assert.equal(plan.kind,'college')
  assert.equal(fascia(plan),'УЧИЛИЩЕ')
  assert.equal(b.number,'9')
  assert.equal(buildingStyle(b).domesticBalconies,false)
  assert.equal(buildingStyle(b).levels,3)
  assert.deepEqual([front.a,front.b],[b.p[0],b.p[3]])
  const [x,z]=front.door,[nx,nz]=front.normal
  for(let d=.5;d<=12;d+=.5)assert.ok(!world.wall(x+nx*d,z+nz*d,.32),String(d))
})

test('city.json keeps campus grounds and building purpose tags', () => {
  const campuses=city.campuses!
  // Five reviewed roof outlines are building volumes in the current slice.
  assert.ok(campuses.length>=94,String(campuses.length))
  for(const c of campuses){
    assert.match(c.id,/^[wr]\d+$/)
    assert.ok(c.p.length>=3)
  }
  const gym=campuses.find(c=>c.id==='w154388619')!
  assert.equal(gym.type,'school')
  assert.equal(gym.name,'Гімназія №50')
  const types=new Set(campuses.map(c=>c.type))
  for(const t of ['school','kindergarten','hospital','university','stadium'])assert.ok(types.has(t),t)
  assert.ok(city.buildings.filter(b=>b.amenity).length>=190)
  assert.equal(city.buildings.find(b=>b.id===164372310)?.type,'kindergarten')
  assert.ok(city.buildings.some(b=>b.amenity==='clinic')&&city.buildings.some(b=>b.tourism))
})

test('purpose comes from the amenity, then the building type, then the campus', () => {
  const b=(t:Partial<Building>):Building=>({id:1,p:[],type:'yes',...t})
  const school={id:'w1',type:'school',p:[]}
  assert.equal(institutionKind(b({amenity:'clinic'}),school),'clinic')
  assert.equal(institutionKind(b({type:'kindergarten'})),'kindergarten')
  assert.equal(institutionKind(b({}),school),'school')
  assert.equal(institutionKind(b({amenity:'theatre'})),'culture')
  assert.equal(institutionKind(b({type:'apartments'}),school),undefined,'housing inside a campus stays housing')
  assert.equal(institutionKind(b({type:'garage'}),{id:'w2',type:'hospital',p:[]}),undefined)
  assert.equal(institutionKind(b({}),{id:'w3',type:'stadium',p:[]}),undefined)
})

test('plaques use 2015–2016 wording and the real OSM name', () => {
  assert.equal(periodName('ЗДО №186 "Іскра"'),'ДНЗ №186 "Іскра"')
  assert.equal(periodName('Заклад дошкільної освіти №253 «Малятко»'),'дошкільний навчальний заклад №253 «Малятко»')
  const kindergarten:Institution={kind:'kindergarten',main:true,name:'Дитячий садок №118 "Чайка"',number:118}
  assert.deepEqual(plaque(kindergarten),['ЗАПОРІЗЬКА МІСЬКА РАДА','ДИТЯЧИЙ САДОК №118','"ЧАЙКА"','М. ЗАПОРІЖЖЯ'])
  assert.equal(fascia(kindergarten),'ДИТЯЧИЙ САДОК №118')
  const unnamed=plaque({kind:'school',main:true,number:94})
  assert.deepEqual(unnamed,['ЗАПОРІЗЬКА МІСЬКА РАДА','ЗАГАЛЬНООСВІТНЯ ШКОЛА №94','М. ЗАПОРІЖЖЯ'])
  assert.equal(plaque({kind:'hospital',main:true,name:'Обласна інфекційна лікарня'})[0],'ЗАПОРІЗЬКА ОБЛАСНА РАДА')
  assert.equal(plaque({kind:'hospital',main:true,name:'Uniclinic'})[0],'UNICLINIC','private clinics carry no council line')
  // The fascia follows the real name: an evening school on kindergarten grounds stays a school.
  assert.equal(fascia({kind:'kindergarten',main:true,name:'Вечірня школа №12'}),'ВЕЧІРНЯ ШКОЛА №12')
  assert.equal(fascia({kind:'culture',main:true,name:'Запорізький академічний театр молоді'}),'ТЕАТР')
  assert.equal(fascia({kind:'hospital',main:true,name:'Запорізька міська клінічна лікарня № 10'}),'ЛІКАРНЯ №10')
  for(const b of claimed)for(const line of plaque(institutions.get(b)!))assert.ok(line.length<=36,line)
})

// Player note #245: houses of culture and schools known only by name looked
// like blocks of flats, balconies included.
test('a public building known only by its name is no block of flats',()=>{
  const b=(name:string,extra={})=>({id:1,type:'yes',p:[],name,...extra}) as unknown as Building
  assert.equal(institutionKind(b('ДК Енергетиків')),'culture')
  assert.equal(institutionKind(b('Б.К.Заводський')),'culture')
  assert.equal(institutionKind(b('Шевченківська районна рада')),'civic')
  assert.equal(institutionKind(b('Запорізький професійний ліцей сервісу')),'school')
  for(const n of ['Дворец спорта "Запорожтрансформатор"','ДКВ сервіс','Козак-палац','Автошкола'])assert.equal(institutionKind(b(n)),undefined,n)
  for(const [building,i] of world.city.buildings.flatMap(x=>{const i=institutions.get(x);return i?[[x,i] as const]:[]})){
    if(institutionKind(building)&&!/гуртожит/iu.test(building.name??''))assert.equal(buildingStyle(building).domesticBalconies,false,`${i.kind} ${building.id}`)
  }
})

test('the archetype never claims a bespoke landmark', () => {
  const literals=new Set<number>()
  for(const f of readdirSync(new URL('../src/',import.meta.url)))
    if(f.endsWith('.ts')&&!REGISTRIES.has(f)&&f!=='institutionPlan.ts')
      // A paved forecourt uses the negative host ID for its ground polygon.
      // Keep scanning the same file for actual building overrides.
      for(const m of readFileSync(new URL('../src/'+f,import.meta.url),'utf8').matchAll(/\b\d{6,11}\b/g)){
        if(m.input.slice(0,m.index).endsWith('id:-')&&m.input.slice(m.index+m[0].length).startsWith(",type:'pedestrian',use:'forecourt'"))continue
        literals.add(Number(m[0]))
      }
  const ways=new Set(world.city.places.map(p=>p.way))
  // These campuses retain the institutional shell while measured entries override individual faces.
  // Verify the campus and door before checking every other landmark for overlap.
  for(const [id,campus] of [[gorobchikBuilding,gorobchikCampus],[sonechkoBuilding,sonechkoCampus],[lyceum79,lyceum79Campus],[academy226,academyCampus]] as const){
    const school=institutions.get(byId.get(id)!)
    assert.equal(school?.campus?.id,campus)
    if(id===lyceum79){
      // The lyceum has a physical stair and its own porch instead of an automatic front.
      assert.ok(!school?.front)
      assert.ok(world.approaches.some(a=>a.buildingId===id&&a.steps))
    }else assert.ok(school?.front)
    assert.ok(literals.delete(id))
  }
  // The sports hall has a surveyed gable and keeps the civic entrance on the short end.
  const hall=byId.get(311086578)!
  const hallPlan=institutions.get(hall)
  assert.equal(hall.roof,'gabled')
  assert.equal(hallPlan?.kind,'civic')
  assert.deepEqual(hallPlan?.front?.a,hall.p[2])
  assert.deepEqual(hallPlan?.front?.b,hall.p[1])
  assert.ok(literals.delete(hall.id))
  // The Krakivska nursery retains the institutional shell. Its door faces
  // the paved eastern yard instead of the western service drive.
  const nursery=byId.get(163207061)!
  const main=institutions.get(nursery)!
  assert.equal(main.kind,'kindergarten')
  assert.deepEqual(main.front?.a,nursery.p[3])
  assert.deepEqual(main.front?.b,nursery.p[2])
  assert.ok(literals.delete(nursery.id))
  // The sports school keeps its institutional entrance centred on the long south wall.
  const sports=institutions.get(byId.get(163207055)!)
  assert.equal(sports?.kind,'school')
  assert.equal(sports?.campus?.id,'w476436546')
  assert.deepEqual(sports?.front?.door,[7063.32,2125.31])
  assert.ok(literals.delete(163207055))
  // School 85 keeps the campus and automatic entrance. Only the finish and storeys are measured.
  const school85=institutions.get(byId.get(1551796994)!)
  assert.equal(school85?.kind,'school')
  assert.equal(school85?.campus?.id,'w1553699905')
  assert.deepEqual(school85?.front?.a,[8843.47,-2833.27])
  assert.ok(literals.delete(1551796994))
  // Shevchenka 23 keeps the institutional shell; the panoramas only give its wall material.
  assert.ok(institutions.get(byId.get(115537703)!))
  assert.ok(literals.delete(115537703))
  // The measured storeys at Istorychna 65 preserve the clinic and its mapped doors.
  const clinic=byId.get(311086644)!
  assert.equal(institutions.get(clinic)?.kind,'clinic')
  assert.equal(clinic.entrances?.length,2)
  assert.ok(literals.delete(clinic.id))
  // Nezalezhnoi 60-Б keeps the shell too; countedFloors.ts only gives its storeys.
  assert.ok(institutions.get(byId.get(87141813)!))
  assert.ok(literals.delete(87141813))
  // Shkilna 3, the college: the panorama gives only its storeys and wall.
  assert.ok(institutions.get(byId.get(300601887)!))
  assert.ok(literals.delete(300601887))
  // These two Stalevariv details share the existing public shell. Keep
  // the original school courtyard door and the hospital street risalit.
  for(const [id,kind,vertex] of [[164367176,'school',13],[47497163,'hospital',3]] as const){
    const building=byId.get(id)!
    const plan=institutions.get(building)
    assert.equal(plan?.kind,kind)
    assert.deepEqual(plan?.front?.a,building.p[vertex])
    assert.ok(literals.delete(id))
  }
  // On the dormitory annex the sign is attached to the mapped door.
  // An automatic campus portal here would duplicate it.
  const dorm=byId.get(354865192)!
  assert.ok(institutions.has(dorm)&&!institutions.get(dorm)?.front)
  assert.deepEqual(dorm.entrances,[[424.19,1338.32]])
  assert.ok(literals.delete(dorm.id))
  const clash=claimed.filter(b=>literals.has(b.id)||ways.has(b.id)).map(b=>b.id)
  assert.deepEqual(clash,[])
  assert.ok(!institutions.has(byId.get(gymnasiumId)!))
  const reconstructed=[osnovaId,163553721]
  for(const id of reconstructed){
    const building=byId.get(id)
    assert.ok(building&&!institutions.has(building),String(id))
  }
  // Both surveyed buildings retain coverage through their own renderers.
  assert.ok(claimed.length+reconstructed.length>=250,String(claimed.length+reconstructed.length))
  assert.ok(claimed.filter(b=>institutions.get(b)!.front).length>=150)
  // Gymnasium №50 keeps its own fence; no generic run on its campus.
  assert.ok(!world.campus.fences.some(f=>f.id.startsWith('campus/w154388619/')))
})

test('typical storeys apply only without OSM levels or a use/depth rule', () => {
  // A large kindergarten takes its storeys from use and plan depth (massing.ts).
  const kindergarten=byId.get(164372310)!
  assert.equal(kindergarten.levels,undefined)
  const style=buildingStyle(kindergarten)
  assert.deepEqual([style.levels,style.rise],[style.mass!.levels,style.mass!.rise])
  // A small public building has no such rule and takes its typical project.
  const small=claimed.filter(b=>b.levels==null&&!b.height&&!buildingStyle(b).mass&&!buildingStyle(b).estimated)
  assert.ok(small.length>10)
  for(const b of small)assert.deepEqual([buildingStyle(b).levels,buildingStyle(b).rise],typology[institutions.get(b)!.kind],String(b.id))
  const tagged=claimed.find(b=>b.levels&&!b.height)!
  assert.equal(buildingStyle(tagged).levels,tagged.levels)
})

test('kindergarten 244 has its own yard, an open eastern gate and a clear western approach',()=>{
  const site=institutions.get(byId.get(450219198)!)!
  assert.equal(site.number,244)
  assert.equal(site.campus?.id,'lileia244')
  assert.ok(site.main&&site.kind==='kindergarten')
  assert.equal(world.city.campuses!.filter(c=>c.id===site.campus!.id).length,1)
  for(const c of city.campuses!)assert.ok(world.city.campuses!.includes(c))
  const yard=site.campus!.p
  assert.ok(inside(7616,1510,yard)&&!inside(7520,1534,yard))
  assert.ok(!world.wall(7507,1512,.32))
  assert.ok(!world.wall(7546,1516,.32))
  assert.ok(world.wall(7567,1509,.32))
  const {door:[x,z],normal:[u,v]}=site.front!
  assert.ok(u>.98)
  for(let d=.5;d<=13;d+=.25)
    for(const side of [-1,0,1])assert.ok(!world.wall(x+d*u-side*v,z+d*v+side*u,.32),String(d))
})

test('campus fences follow the boundary, avoid walls and roads, and leave a gate', () => {
  const {fences,walks}=world.campus
  assert.ok(fences.length>300)
  assert.equal(new Set(fences.map(f=>f.id)).size,fences.length)
  const rings=new Map(world.city.campuses!.map(c=>[c.id,c.p]))
  const drives=world.city.roads.filter(r=>!['footway','pedestrian','path','cycleway','steps','track','bridleway','tram','rail'].includes(r.type))
    // Bounds of everything nearer than the limit below, a metre wider.
    .map(r=>{
      const xs=r.p.map(p=>p[0]),zs=r.p.map(p=>p[1]),m=r.w/2+1.5
      return {r,box:[Math.min(...xs)-m,Math.min(...zs)-m,Math.max(...xs)+m,Math.max(...zs)+m]}
    })
  let meshRuns=0
  for(const f of fences){
    const ring=rings.get(f.id.split('/')[1])!
    assert.equal(f.p.length,2)
    for(const p of f.p)assert.ok(onRing(p,ring),f.id)
    if(f.kind!=='fence')continue
    // Osnova uses short green sections in place of the generic brick gate piers.
    const pier=f.id.startsWith(`campus/${osnovaCampus}/pier`)
    // The two documented street boundaries have different mesh heights.
    const meshEdge=f.id.split('/')[1]===lyceum79Campus
      ?[2,3].find(i=>f.p.every(p=>segment(p,ring[i],ring[(i+1)%ring.length])<.02))
      :undefined
    const mesh=meshEdge!==undefined
    assert.equal(f.fenceType,pier?'garden':mesh?'wire_mesh':'metal_bars',f.id)
    if(pier||mesh)assert.equal(f.material,'green')
    if(mesh){
      assert.equal(f.height,meshEdge===2?1.05:1.46)
      meshRuns++
    }
    const mid:Point=[(f.p[0][0]+f.p[1][0])/2,(f.p[0][1]+f.p[1][1])/2]
    for(const b of world.near(...mid).walls)assert.ok(!inside(mid[0],mid[1],b.p),f.id+' inside '+b.id)
    for(const {r,box:[l,t,e,d]} of drives)if(mid[0]>l&&mid[0]<e&&mid[1]>t&&mid[1]<d)for(let k=1;k<r.p.length;k++)
      if(segment(mid,r.p[k-1],r.p[k])<r.w/2+.5)assert.fail(f.id+' on road '+r.id)
  }
  assert.ok(meshRuns>0)
  assert.ok(walks.length>=50)
  for(const w of walks){
    // The gate end sits on a boundary with no fence across the walk.
    assert.ok(!fences.some(f=>f.kind==='fence'&&segment(w.b,f.p[0],f.p[1])<1.5))
    const mid:Point=[(w.a[0]+w.b[0])/2,(w.a[1]+w.b[1])/2]
    assert.ok(paved(...mid),'walk paved at '+mid)
    assert.equal(walkRing(w).length,4)
  }
})

// Records Face calls as triangles per shared batch, plus text and windows.
function recorder(a:Point,b:Point){
  const tris=new Map<string,number>(),texts:{str:string;x:number;y:number;d:number}[]=[]
  const add=(batch:string,n:number)=>tris.set(batch,(tris.get(batch)??0)+n)
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  const face={x:a[0],z:a[1],u:(b[0]-a[0])/length,v:(b[1]-a[1])/length,length,batches:{stucco:'stucco',plain:'plain'},
    panel:(...args:unknown[])=>add(String(args[6]??'plain'),2),box:()=>add('plain',10),poly:()=>add('plain',2),
    pane:()=>add('glass',2),roomWindow:()=>add('glass',2),
    text:(str:string,x:number,y:number,_h:number,d:number)=>{add('sign',2*str.replace(/ /g,'').length);texts.push({str,x,y,d})}
  } as unknown as Face
  return {face,tris,texts,total:()=>[...tris.values()].reduce((s,n)=>s+n,0)}
}

test('the entrance risalit carries the plaque and fascia within a small budget', () => {
  const b=byId.get(164372310)!,i=institutions.get(b)!,f=i.front!
  assert.equal(i.kind,'kindergarten')
  assert.ok(i.main)
  const budget=[2600,900,500]
  for(const lod of [0,1,2] as const){
    const r=recorder(f.a,f.b),y=60
    const span=institutionFront(r.face,i,y,3.4,2,y+2*3.4+.66,y-1.2,()=>y-.2,lod)
    assert.equal(span.x,f.at)
    assert.ok(span.half>=f.width/2)
    assert.ok(r.total()<budget[lod],`lod ${lod}: ${r.total()}`)
    assert.ok([...r.tris.keys()].every(k=>['stucco','plain','glass','sign'].includes(k)))
    if(lod===2){assert.equal(r.texts.length,0);continue}
    assert.ok(r.texts.some(t=>t.str==='ДИТЯЧИЙ САДОК №118'))
    for(const t of r.texts)assert.ok(t.d>f.out,'text stands proud of the risalit')
    assert.equal(r.texts.filter(t=>t.str.includes('ЗАПОРІЗЬКА')).length,lod===0?1:0)
  }
})

test('Matviivka school carries the district name and village from 2016',()=>{
  const host=byId.get(21682487)!
  const school=institutions.get(host)!
  assert.ok(school.main&&school.front)
  assert.equal(school.campus?.id,'w1568762909')
  assert.equal(fascia(school),'ЗНВК «ВСЕСВІТ»')
  assert.deepEqual(plaque(school),['ВІЛЬНЯНСЬКА РАЙОННА РАДА','МАТВІЇВСЬКИЙ ЗНВК','«ВСЕСВІТ»','С. МАТВІЇВКА'])
  assert.equal(fascia(institutions.get(byId.get(10918594)!)!),'ШКОЛА №32')
})
