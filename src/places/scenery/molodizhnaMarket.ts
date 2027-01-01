import type {Bazaar} from '../../bazaarGrounds.ts'
import type {Building,Point} from '../../types.ts'

// Measured on the open block between Molodizhna and the houses. The
// adjoining red roof south of it is a separate building, 311086686.
export const marketId=82487561
export function marketSite(b:Building){
  return b.id===marketId&&b.amenity==='marketplace'&&b.type==='retail'&&b.name==='Заводський ринок'&&
    !b.levels&&!b.height&&b.p.length===4&&b.p[0][0]===3815.65&&b.p[0][1]===-5083.92
}

// Along the short southern edge, then north beside the street. Keep clear
// of the cross street and rear garden plots inside the oversized OSM ring.
const axis=Math.atan2(29.64,52.65)
const c=Math.cos(axis),s=Math.sin(axis)
export function marketPoint(u:number,v:number):Point{
  return [3815.65+c*u+s*v,-5083.92+s*u-c*v]
}
export const molodizhna:Bazaar={
  id:'molodizhna',osm:'w'+marketId,name:'Заводський ринок',axis,
  ground:[marketPoint(0,0),marketPoint(0,74),marketPoint(46,74),marketPoint(46,0)],
  rowOrigins:[marketPoint(9,13),marketPoint(9,38),marketPoint(9,62),marketPoint(32,28)],
  limit:110,signed:false,styles:[['shed',5],['lockup',2]],
  trades:[['produce',4],['fruit',2],['clothes',2],['household',1]]
}
