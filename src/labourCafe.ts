import {Face,type Vertex} from './masonry.ts'
import type {BuildingHooks} from './places/place.ts'

// Peremohy 49-А, 2016 view from 47.842509, 35.115443. The roof sign
// crosses several facets of the curved veranda facing the street.
export const parkCafeId=1354162209
const cream=0xe0d1bc,trim=0xa99580,wood=0x584237,iron=0x373436
export const drawParkCafe:NonNullable<BuildingHooks['replace']>=({b,building,elevation,lod,cap})=>{
  const points=building.p
  const area=points.reduce((sum,[x,z],i)=>{
    const [u,v]=points[(i+1)%points.length]
    return sum+x*v-z*u
  },0)
  // Positive depth must face the lawn regardless of imported winding.
  const ring=area>0?[...points].reverse():points
  const grades=ring.map(p=>elevation(...p))
  const y=grades.reduce((sum,h)=>sum+h,0)/grades.length,base=Math.min(...grades)-.35,roof=y+3.62
  cap(b,ring,roof,0x776b60)
  for(const [i,p] of ring.entries()){
    const f=new Face(p,ring[(i+1)%ring.length],b)
    const L=f.length,m=L/2,veranda=p[1]>764||p[0]<437
    f.panel(m,base,L,roof-base,0,cream)
    f.panel(m,base,L,y+.56-base,.014,wood)
    f.panel(m,y+.56,L,2.47,.018,veranda?0x302e29:0x524a40)
    f.box(m,roof-.56,L+.08,.46,.27,.28,cream)
    if(lod===2)continue
    f.box(m,roof-.14,L+.12,.11,.32,.33,trim)
    // The approach reaches the south facet. Door width and threshold
    // are estimates; the veranda obscures the entrance in the panorama.
    if(f.z>773&&f.x>445&&L>3){
      const ground=elevation(f.x+m*f.u,f.z+m*f.v)
      f.box(m,ground-.08,1.83,y+2.55-ground,.12,.13,wood)
      for(const d of [-1,1]){
        f.pane(m+d*.43,ground+.17,.76,y+2.17-ground,.14,5,0x706554)
        f.box(m+d*.09,ground+.85,.04,.42,.2,.06,0xd1ba92)
      }
      continue
    }
    const n=Math.max(1,Math.round(L/1.48)),w=L/n
    for(let j=0;j<n;j++){
      const x=(j+.5)*w
      f.box(j*w,y+.5,.105,2.6,.13,.14,wood)
      f.pane(x,y+.61,w-.1,2.34,.04,5,veranda?0x5c5850:0x899296)
      if(lod)continue
      f.box(x,y+2.46,w,.07,.11,.08,wood)
      if(veranda){
        f.box(x,y+1.12,w,.08,.17,.1,wood)
        for(let k=0;k<5;k++)f.box(j*w+(k+.5)*w/5,y+.54,.045,.59,.14,.08,wood)
      }
    }
  }
  const front=new Face([433,766.6],[445.3,774.6],b),m=front.length/2
  front.box(m,roof-.07,14,.25,.55,1.3,cream,true)
  front.box(m,roof+.15,12.9,1.48,-.78,1.45,cream,true)
  // The raised central fin has a curved shoulder on its left.
  const fin=(t:number,d:number):Vertex=>[m+1.6-2.65*(1-t)**2,roof+1.62+2.32*t,d]
  for(let i=0;i<8;i++){
    const t=i/8,u=(i+1)/8
    const right=(s:number,d:number):Vertex=>[m+2.74,roof+1.62+2.32*s,d]
    front.poly(fin(t,-.76),right(t,-.76),right(u,-.76),fin(u,-.76),cream)
    front.poly(right(t,-1.2),fin(t,-1.2),fin(u,-1.2),right(u,-1.2),trim)
    front.poly(fin(t,-1.2),fin(t,-.76),fin(u,-.76),fin(u,-1.2),trim)
  }
  front.box(m+2.17,roof+1.62,1.1,2.32,-.79,.4,cream,true)
  if(lod===2)return true
  front.box(m,roof+.18,12.2,.98,.18,.13,iron,true)
  front.text('ПИВНИЙ КЛУБ',m-2.49,roof+.37,.6,.205,0xffe8ca)
  front.text('ЗАЇМКА',m+2.48,roof+.24,.88,.205,0xfff4da)
  for(const x of [m-5.76,m,m+5.76])front.box(x,roof,.075,1.14,.05,.84,iron,true)
  front.box(m+4.95,roof,.43,3.06,-2,.48,0xa9aba6,true)
  if(!lod){
    front.box(m+4.95,roof+3,.6,.14,-1.91,.65,iron,true)
    const dish=(a:number):Vertex=>[m+2.43+.53*Math.cos(a),roof+2.47+.52*Math.sin(a),-.45]
    const hub:Vertex=[m+2.43,roof+2.47,-.58]
    for(let i=0;i<16;i++)front.poly(hub,dish(i*Math.PI/8),dish((i+1)*Math.PI/8),hub,0xceccbf)
    for(let i=0;i<3;i++)front.box(m-4.75+i*1.14,roof+1.64,.92,.44,-1.2,.58,0x858482,true)
  }
  return true
}
