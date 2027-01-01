import tenants from '../data/sobornyiEraTenants.json' with {type:'json'}
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {inArea} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'
import {avenue151Id,bayHalf,boulevardRoofs,insetRing,endPortico,shevchenka24Id,towerCorners} from '../src/shevchenkoPlan.ts'
import {courtArches,indexCourtArches} from '../src/courtyardArchPlan.ts'
import {farAlley} from '../src/boulevard.ts'
import {panoramaPins,panoramaShops} from '../src/panoramaShops.ts'
import {eraItems} from '../src/eraShops.ts'
import {bookshop,leshchynskyiShops,towerRetail} from '../src/avenueEvenPlan.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity
const byId=new Map(city.buildings.map(b=>[b.id,b]))
const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()

test('every boulevard house receives a hipped roof whose ridge stays inside the footprint',()=>{
  for(const id of boulevardRoofs){
    const b=byId.get(id)
    assert.ok(b,String(id))
    const ring=clockwise(b.p)
    let ridge:Point[]|undefined
    for(let d=5.4;d>1.6&&!(ridge=insetRing(ring,d));d*=.8);
    assert.ok(ridge,`${id} has no valid hip inset`)
    for(const [x,z] of ridge)assert.ok(inArea(x,z,{type:'building',p:b.p}),`${id} ridge ${x},${z}`)
    // The eave line projects outwards on every edge.
    const eave=insetRing(ring,-.42)!
    for(const [x,z] of eave)assert.ok(!inArea(x,z,{type:'building',p:b.p}),`${id} eave ${x},${z}`)
  }
})

test('the far alley paving stays between the two carriageways and covers both mapped footways',()=>{
  const lanes=city.roads.filter(r=>r.id===36771914||r.id===164433941)
  const gap=(x:number,z:number,p:Point[])=>Math.min(...p.slice(1).map((b,i)=>{
    const a=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
  }))
  for(let i=0;i<4;i++){
    const [ax,az]=farAlley[i],[bx,bz]=farAlley[(i+1)%4]
    for(let t=0;t<=1;t+=.05)for(const r of lanes)assert.ok(gap(ax+(bx-ax)*t,az+(bz-az)*t,r.p)>r.w/2+2,`${r.id} at edge ${i}`)
  }
  for(const id of [804240739,804240758,89948274]){
    const r=city.roads.find(o=>o.id===id)!
    assert.ok(r.p.some(([x,z])=>inArea(x,z,{type:'pedestrian',p:farAlley})),String(id))
  }
  for(const a of city.areas)if(a.type==='water'||a.parking)for(const [x,z] of a.p)assert.ok(!inArea(x,z,{type:'pedestrian',p:farAlley}))
})

test('shop points on the boulevard and square are limited to the 2015–2016 era',()=>{
  const items=eraItems(city.items,city.buildings)
  const names=new Set(items.filter(i=>i.type==='shop').map(i=>i.name))
  // Mapped after 2016 and not visible on the dated photographs. KoriZZa
  // (Корица) has Foursquare tips from 2014 and 2016 and stays: src/cafeCatalogue.ts.
  for(const late of ['People Cafe','Amy Shop','IQ Pizza','Jays Coffee Brewers'])assert.ok(!names.has(late),late)
  // Mapped in 2011–2012 or legible on the 2014–2017 photographs.
  for(const old of ['Шелест','ОТП Банк','Ощадбанк','Аптека','Взуття','Стрекоза'])assert.ok(names.has(old),old)
  // Later tenants leave an unnamed frontage so the arcades stay paved.
  const fronts=items.filter(i=>i.type==='frontage')
  assert.ok(fronts.length>30&&fronts.every(i=>!i.name&&!i.retail))
  // Both surveys retain map keys so unsigned displays stay on the original wall.
  // Keep this inventory independent of the renderer and the era filter.
  const stalevariv=[14189004471,14155389408,14155389410,13038980841,6327950708,4778890421,5582559629]
  const ids=fronts.flatMap(i=>i.node===undefined?[]:[i.node])
  assert.deepEqual(ids.sort(),[...tenants.unverified.map(t=>t.node),...stalevariv].sort())
  // The photographed shops at 52, 58 and 220 have separate checks.
  const elsewhere=(list:typeof items)=>list.filter(i=>i.node!==bookshop.node&&i.node!==towerRetail.allo.node&&!leshchynskyiShops.has(i.node!)&&(i.type!=='shop'&&i.type!=='frontage'||Math.hypot(i.p[0]-1400,i.p[1]-520)>400&&Math.hypot(i.p[0]-200,i.p[1]-200)>500)).length
  // Героїв Крут 5, four photographed bays at 182, the corner shop at 216 and PROSTOR on Stalevariv lie outside both circles.
  // Seven September 2015 fascias and the Sobornyi pharmacy reuse mapped pins and add no new items.
  // The August 2016 panorama signs have their own list; compare the rest.
  const panorama=new Set(panoramaShops.map(s=>s.name))
  const signed=items.filter(i=>i.fascia&&elsewhere([i]))
  // The signed supermarket at Istorychna 22 reuses node 10961954482 (#305).
  // The adjacent doorways of Symchycha 57 reuse both existing pins (#272).
  // VARUS on Samsona 10-А uses its mapped shop node (#644).
  assert.deepEqual(signed.flatMap(i=>i.node&&!panoramaPins.has(i.node)?[i.node]:[]).sort(),
    [705716127,795660170,1013328535,1277150132,2088778494,3166315683,4319752295,4407407394,4550935208,4612122591,4965892942,6328486889,6328503186,10108749104,10242932793,10961954482,11169830108,11435610418,13313040969].sort())
  const extra=signed.filter(i=>i.node===undefined)
  assert.deepEqual(extra.map(i=>i.name).filter(n=>n==='PROSTOR'||!panorama.has(n!)).sort(),['Престиж','Дешевая обувь','Одежда Скидки','Салон штор','Пижама всем','PROSTOR','PROSTOR','PROSTOR',
    'Аптека','otpbank','Ломбард 24','Зірка','Мебельный салон','Кінотеатр','Unex Bank','Банк Хрещатик','БігДент','DETALI.ZP.UA','АТБ-Маркет','Eva','Сільпо','АТБ-Маркет','Крамниця','Перевал','Гюлістан','Кафе','WOG','WOG','Укрнафта','Золота Осінь',
    'А-Банк','Нова Пошта №22','Нова Пошта №7','Ощадбанк'].sort())
  // The island restaurant (#480) adds a dated name with the default cafe sign.
  const club=items.filter(i=>i.type==='shop'&&i.name==='Запорізька Січ'&&i.retail==='restaurant')
  assert.equal(elsewhere(club),1)
  assert.equal(elsewhere(items),elsewhere(city.items)+1+extra.length+club.length)
})

test('the tower of Shevchenka 24 sits on the boulevard front of its footprint',()=>{
  const b=byId.get(shevchenka24Id)!
  const c=towerCorners(b.p)
  // Back corners are inside the house; front corners stand just proud.
  for(const [x,z] of c.slice(2))assert.ok(inArea(x,z,{type:'building',p:b.p}))
  for(const [x,z] of c.slice(0,2))assert.ok(!inArea(x,z,{type:'building',p:b.p}))
  const side=Math.hypot(c[1][0]-c[0][0],c[1][1]-c[0][1])
  assert.ok(Math.abs(side-8.4)<1e-6)
})

test('the exedra bay of Sobornyi 151 is centred on the surveyed passage with room on both sides',()=>{
  indexCourtArches(city)
  const b=byId.get(avenue151Id)!
  const arch=courtArches.get(b)
  assert.ok(arch)
  const [fx,fz]=arch.front,[ex,ez]=b.p.at(b.p.indexOf(arch.front)-1)!
  const length=Math.hypot(ex-fx,ez-fz),mid=Math.hypot(arch.x-fx,arch.z-fz)
  assert.ok(mid>bayHalf+5&&length-mid>bayHalf+5,`${mid} of ${length}`)
  // Exactly one end wall, facing the square across the avenue, takes the portico.
  const ends=b.p.flatMap((a,i)=>{
    const end=b.p[(i+1)%b.p.length]
    return endPortico(b.id,b.p,a,end)?[Math.hypot(end[0]-a[0],end[1]-a[1])]:[]
  })
  assert.equal(ends.length,1)
  assert.ok(ends[0]>14.4+1,String(ends[0]))
})
