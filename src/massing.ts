import type {Building} from './types.ts'
import {estimatedFloors} from './residential.ts'

// Homes keep the residential defaults; plant and sheds keep one low storey.
const dwellings=new Set(['apartments','residential','house','detached','dormitory','terrace','semidetached_house','bungalow','cabin'])
export const depots=new Set(['garage','garages','shed','industrial','warehouse','hut','roof','kiosk'])
// Halls that really are one storey in OSM: shops, markets, stations, sport.
const halls=new Set(['retail','commercial','supermarket','mall','market','marketplace','kiosk','pavilion','service','sports_hall','sports_centre','stadium','grandstand','hangar','train_station','transportation'])
const institutions=new Set(['school','university','college','kindergarten','hospital','clinic','public','civic','government','townhall','office'])
// Domes and gables belong to a later archetype, not a parapet slab.
const worship=new Set(['church','chapel','cathedral','religious','mosque','synagogue','temple'])

export function footprint(b:Building){
  let sum=0,edge=0
  for(let i=0;i<b.p.length;i++){
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length]
    sum+=x*v-z*u
    edge+=Math.hypot(u-x,v-z)
  }
  const area=Math.abs(sum)*.5,half=edge*.5
  // Width of the rectangle with the same area and perimeter: about 12-18 m
  // for a classroom or ward slab, 30 m and more for a market or shop hall.
  return {area,depth:(half-Math.sqrt(Math.max(0,half*half-4*area)))*.5}
}

// Large public, commercial and unknown-use footprints (350 m² and more) of
// 2015-2016 Zaporizhzhia. Storeys come from the use and the plan depth
// instead of the two-storey default, and a blanket building:levels=1 on an
// unnamed institutional slab is not taken as evidence (Gymnasium №50 had it).
export function isLarge(b:Building){
  return !dwellings.has(b.type)&&!depots.has(b.type)&&footprint(b).area>=350
}

export function massing(b:Building):{levels:number;rise:number}|undefined{
  // The heating register is evidence for a dwelling tagged building=yes.
  if(b.height!=null||worship.has(b.type)||!isLarge(b)||estimatedFloors(b)!=null)return
  const {area,depth}=footprint(b),hall=depth>=28
  if(b.levels!=null){
    if(b.levels!==1)return
    // A named or shop-tagged single storey is a store, cafe or market hall:
    // keep one storey but give it a hall ceiling, not a 3.4 m flat.
    // A school, hospital or office never counts as one: Gymnasium №50.
    if(!institutions.has(b.type)&&(b.shop||b.name||halls.has(b.type)||hall))return {levels:1,rise:Math.min(8,4.6+area/4000)}
  }
  switch(b.type){
  case 'market':case 'marketplace':return {levels:1,rise:8.5}
  case 'school':return {levels:area>=2500?4:3,rise:3.44}
  case 'university':case 'college':return {levels:4,rise:3.6}
  case 'hospital':return {levels:area>=2000?5:4,rise:3.4}
  case 'clinic':return {levels:3,rise:3.4}
  case 'kindergarten':return {levels:2,rise:3.6}
  case 'train_station':case 'transportation':return {levels:2,rise:5}
  }
  // Shopping centres such as Aurora/Multiplex stack two tall sales floors.
  if(halls.has(b.type)||b.shop)return !hall?{levels:2,rise:4.2}:area>=3000?{levels:2,rise:5}:{levels:1,rise:Math.min(8,4.6+area/4000)}
  // Deep unknown-use plans read as halls (cinemas, sport and culture
  // palaces, shopping centres); narrow ones as office or classroom slabs.
  if(hall)return area>=1500?{levels:2,rise:area>=5000?5.6:4.8}:{levels:1,rise:5.5}
  return {levels:area>=2000?4:3,rise:3.4}
}

// A flat roof behind a low parapet: Soviet schools, hospitals, palaces of
// culture and shops. An explicit roof:shape tag still wins.
export function parapet(b:Building){
  return !b.roof&&!worship.has(b.type)&&isLarge(b)
}

// A rectangle narrow enough for roofline() to hip: the longest side index,
// its length and the depth, or undefined for other plans.
export function hipShape(ring:[number,number][]){
  if(ring.length!==4)return
  const pts=ring.map(([x,z],i)=>Math.hypot(x-ring[(i+1)%4][0],z-ring[(i+1)%4][1]))
  const i=pts.indexOf(Math.max(...pts)),w=pts[i],d=pts[(i+1)%4]
  if(d>29||d<3||Math.abs(d-pts[(i+3)%4])>.57||Math.abs(w-pts[(i+2)%4])>.57)return
  return {i,w,d}
}
