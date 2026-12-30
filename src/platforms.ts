import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

// Counts are fitted, not OSM attributes. Keys distinguish individual
// boarding points at the junction, including the unroofed northbound pole.
type Platform={bays:number,opening?:number,counterEnd?:number,style:'lemon'|'ivory'|'steel'}
const platforms=new Map<string,Platform>([
  ['stop/442086694',{bays:2,style:'steel'}],
  ['stop/622289924',{bays:2,style:'steel'}],
  ['stop/1054380481',{bays:2,style:'lemon',counterEnd:11.64}],
  ['stop/1054380500',{bays:2,style:'lemon',counterEnd:8.13}],
  ['stop/1738581407',{bays:2,style:'ivory'}],
  ['stop/3828659729',{bays:2,style:'lemon'}],
  // Mylenko 190: two barrel ends flank the central trolley pole. The
  // estimated gap belongs to both the weather mask and the support plan.
  ['stop/4126457164',{bays:4,opening:2.12,style:'lemon'}],
  ['stop/4281115356',{bays:3,style:'ivory'}],
  ['stop/13432089245',{bays:2,style:'lemon'}]
])
export const platform=(id:string)=>platforms.get(id)
// Standard shelters on Lenin (now Sobornyi) Avenue and Bulvar Shevchenka,
// with the 2015-2016 type. Others keep the vault seen at «Техникум».
type Kind='frame'|'advert'|'vault'
const avenueStops=new Map<string,Kind>([
  // Photographed 2015-2016: Poliaka, station, library, Shevchenka junction.
  ['stop/5028826021','frame'],['stop/1738581416','frame'],['stop/8254788187','frame'],['stop/9406282399','frame'],
  ['stop/1748616255','vault'],['stop/1748616261','vault'],['stop/442085330','vault'],['stop/1738581397','vault'],
  // Estimated: the common lightbox shelter and the frame alternate.
  ['stop/2085527472','advert'],['ts/446','advert'],['stop/1738581410','frame'],['stop/3048904253','advert'],
  ['stop/4282923147','advert'],['stop/255003710','frame'],['stop/255004948','advert'],['stop/1748616249','advert'],
  ['ts/877','frame'],['stop/255004934','advert'],['stop/1747507055','advert'],['stop/1026369792','frame'],
  ['stop/1738581398','advert'],['stop/1747453742','advert'],['stop/1750215373','frame'],['stop/1012848375','advert'],
  ['stop/1012848663','advert'],['stop/1323898559','frame'],['stop/1747406388','advert'],['stop/1747406412','advert'],
  ['stop/13333453195','frame'],['stop/7445085830','advert'],
  // Bulvar Shevchenka: no period photo, the lightbox type is assumed.
  ['stop/1026377279','advert'],['stop/1515188525','advert']
])
export const avenueShelter=(id:string)=>avenueStops.get(id)
// Only the river-facing platform is visible in the 2014 photo sequence.
export const latticeStop=(id:string)=>id==='stop/1747386719'
export const bayWidth=4.32
export function supports(r:MapDetail){
  const spec=platform(r.id),bays=spec?.bays
  if(spec?.opening){
    const end=spec.bays*bayWidth/2-.19,start=spec.opening/2+.16,mid=(end+start)/2
    return [-end,-mid,-start,start,mid,end]
  }
  return bays?Array.from({length:bays+1},(_,i)=>i*bayWidth-bays*bayWidth/2+.19*(1-i*2/bays)):[-1.93,1.93]
}

// Local metre coordinates from OSM stair ways. The circus entrance's
// centreline falls inside the estimated kerb buffer, so offset it inland.
// At Stalevariv the reported width includes side shops and the footway.
function cover(id:number,a:Point,b:Point,depth:number,offset=0):MapDetail{
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
  const centre:Point=[(a[0]+b[0])/2-offset*dz/length,(a[1]+b[1])/2+offset*dx/length]
  return {id:'steps/'+id,kind:'underpass',p:[centre],angle:Math.atan2(dz,dx),portal:{length,depth}}
}
// Shops above the lower ends of the Stalevariv flights. The sign of
// the local axis points uphill, towards the open pavement entrance.
export const landingShops=new Map([
  ['steps/163288110',{sign:1,name:'MOYO',paper:'#155490'}],
  ['steps/163288112',{sign:-1,name:'АЛЛО',paper:'#bb2027'}]
])
export const shopSpan=4.1,shopSill=.87
export const passages=[
  cover(163458168,[1559.68,745.83],[1581.77,764.13],4.8),
  cover(1354006759,[1577.65,721.31],[1600.02,740.87],3.8,-2.18),
  cover(163288110,[1165.26,438.91],[1157.01,449.29],6.6),
  cover(163288112,[1204.35,389.57],[1196.98,399.07],5.6)
]

// The register gives floor area for the entire stop complex. Limit
// cantilevers to 1.2 m and keep the seats and post anchors unchanged.
export function shelterSize(r:MapDetail){
  if(latticeStop(r.id))return {length:5.14,depth:2.23}
  if(r.kind!=='shelter'||!r.area)return {length:4.42,depth:1.91}
  const length=Math.min(6.24,Math.max(4.18,Math.sqrt(2.35*r.area)))
  return {length,depth:Math.max(1.77,Math.min(2.47,r.area/length))}
}

export function underCanopy(r:MapDetail,x:number,z:number){
  if(!r.portal&&r.kind!=='shelter'&&!(r.kind==='bus_stop'&&r.stop?.shelter))return false
  const a=r.angle??0,u=x-r.p[0][0],v=z-r.p[0][1],spec=platform(r.id)
  const roof=r.portal??(spec?{length:bayWidth*spec.bays,depth:2.16}:shelterSize(r))
  const offset=spec||r.portal?0:.08
  const along=u*Math.cos(a)+v*Math.sin(a),out=v*Math.cos(a)-u*Math.sin(a)
  if(spec?.opening&&Math.abs(along)<spec.opening/2-.21)return false
  if(spec?.counterEnd&&along>roof.length/2-.21&&along<spec.counterEnd+.21&&Math.abs(out+.23)<1.36+.21)return true
  return Math.abs(along)<roof.length/2+.21&&Math.abs(out-offset)<roof.depth/2+.21
}

// Identical kerb-side extension for the ground mask and street clutter.
export const pad={end:.4,back:.35,front:1.55}

export function apron(r:MapDetail){
  if(r.kind==='shelter'){
    const {length,depth}=shelterSize(r)
    return {width:length+.38,depth:depth+.24}
  }
  if(r.portal)return {width:r.portal.length+7,depth:r.portal.depth+6}
  const spec=platform(r.id)
  return spec?{width:spec.bays*bayWidth+12,depth:10}:{width:r.stop?.shelter||r.stop?.bench?5.85:2.7,depth:2.25}
}
