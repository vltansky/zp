import type {Item,Point} from './types.ts'
import {cafeCatalogue,lateFood,unnamedFood} from './cafeCatalogue.ts'

type CafeKind='cafe'|'coffee'|'pizzeria'|'bakery'|'pastry'|'pub'|'restaurant'|'fast_food'
type Corridor='sobornyi'|'bulvar'|'metallurgov'|'mayakovsky'
// One dated venue of 2015–2016. `node` reuses an OSM point. `p` is a
// point just inside the surveyed facade, set when the venue has no point
// or its point lies off the wall (the shop index then never finds it).
export interface Cafe {
  id:string;name:string;kind:CafeKind;address:string;corridor:Corridor
  node?:number;p?:Point;building?:number
  terrace?:boolean;awning?:readonly [number,number]|false;fascia?:number;ink?:number
  // `awning:false`: the photo shows a fixed canopy and no cloth.
  // Frontage width in metres where a dated photo shows it.
  width?:number
  // A landmark model draws the venue, its signs and seating (e.g. Пинта's
  // pavilion in src/pintaPavilion.ts); no generated shopfront is added.
  landmark?:string
  source:string;date:string;confidence:'high'|'medium'|'low';era:'2015-2016';note?:string
}

const tags:Record<CafeKind,string>={cafe:'cafe',coffee:'cafe',pizzeria:'restaurant',bakery:'bakery',pastry:'pastry',pub:'pub',restaurant:'restaurant',fast_food:'fast_food'}
export const cafes:readonly Cafe[]=cafeCatalogue
// Venues without an OSM point get a stable negative key, so seeds,
// terraces and lookups never collide with real node ids.
export const cafeKey=(c:Cafe)=>c.node??-1-cafes.indexOf(c)
const pintaEndWallCafe=442489217
const byKey=new Map(cafes.map(c=>[cafeKey(c),c]))
export const terraceKeys=cafes.filter(c=>c.terrace).map(cafeKey)

export function cafeFor(source:object){
  const node='node' in source?source.node as number|undefined:undefined
  return node===undefined?undefined:byKey.get(node)
}

// Apply the catalogue to the map points: rename and move dated venues,
// add the ones OSM never had, and turn food points verified as later
// tenants into unnamed frontages (paved like a shop, never signed).
// Anonymous 2015–2016 cafes lose only their later name.
export function cafeItems(items:Item[],buildings:readonly {id:number}[]):Item[]{
  const present=new Set(buildings.map(b=>b.id))
  const listed=new Set(cafes.map(c=>c.node).filter(n=>n!==undefined))
  const out=items.map((i):Item=>{
    if(i.type!=='shop'||i.node===undefined)return i
    if(lateFood.has(i.node))return {type:'frontage',p:i.p} as Item
    // Unnamed cafe 442489217 (OSM amenity=cafe, 2016) sits on the north-east end
    // wall of 171 at the brewery corner. The record does not establish a
    // separate signed business, so the Pinta model owns this frontage.
    if(i.node===pintaEndWallCafe)return {type:'frontage',p:i.p} as Item
    if(unnamedFood.has(i.node)){const {name:_,...rest}=i;return rest}
    if(!listed.has(i.node))return i
    const c=byKey.get(i.node)!
    // A landmark model draws this venue's own signs (Пинта's pavilion), so its
    // mapped point stays an unsigned frontage.
    if(c.landmark)return {type:'frontage',p:c.p??i.p} as Item
    return {...i,p:c.p??i.p,name:c.name,retail:tags[c.kind],...c.width?{width:c.width}:{}}
  })
  for(const c of cafes)if(c.node===undefined&&c.p&&!c.landmark&&present.has(c.building!))out.push({type:'shop',p:c.p,name:c.name,retail:tags[c.kind],node:cafeKey(c),...c.width?{width:c.width}:{}})
  return out
}
