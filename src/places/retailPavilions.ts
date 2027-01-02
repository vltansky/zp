import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {shopfronts} from '../storefronts.ts'
import type {BuildingHooks,Place} from './place.ts'

const sheet=0xa9abad,steel=0x474d53,white=0xdedcd0,blue=0x31628c
type Finish='shutter'|'transom'|'glass'|'blue'|'counter'|'plain'
interface Plan {
  id:number
  finish:Finish
  // Original footprint edges, before reversing the wall for outward normals.
  display:number[]
  // Keep the two existing door markers at the same fractions of opposite walls.
  doors?:{axis:0|1;fraction:number}
  awning?:number
  canopy?:boolean
}
const middle={axis:0,fraction:.5} as const
const plans:Plan[]=[
  {id:431096643,finish:'transom',display:[0,2,3],doors:{axis:0,fraction:5/12},awning:3},
  {id:431096742,finish:'shutter',display:[0,2],doors:middle},
  {id:431096688,finish:'shutter',display:[0,2]},
  {id:431096663,finish:'shutter',display:[0,1,2],awning:1},
  {id:431096676,finish:'glass',display:[0,1],doors:{axis:0,fraction:5/14},canopy:true},
  {id:431096740,finish:'glass',display:[1,2],doors:middle},
  {id:224255884,finish:'plain',display:[]},
  {id:1232745762,finish:'counter',display:[0,3]},
  {id:200241934,finish:'glass',display:[2],doors:{axis:1,fraction:5/12}},
  {id:362148246,finish:'blue',display:[1,2]}
]

// The truss spans the open aisle at the east end of the market. Its depth
// is approximate. Keep the passage clear, with the ends on the roof edges.
function aisle(f:Face,top:number,lod:number){
  const mid=f.length+1.3,y=top+.12
  f.box(mid,y,5.6,.11,.22,.13,steel)
  for(const side of [-1,1]){
    const x=mid+side*2.8,h=y+1.35
    f.poly([mid,h,.3],[x,y+.14,.3],[x,y+.14,-5],[mid,h,-5],0x7c817f)
    f.poly([mid,h,-5],[x,y+.14,-5],[x,y+.14,.3],[mid,h,.3],0x595d5d)
    // Both bearing rails sit below the roof caps, which differ by 11 cm.
    f.box(x-side*.09,y-.28,.18,.43,.3,5.3,steel,true)
    const slope=(a:number,ya:number,c:number,yc:number,d:number,t:number,col:number)=>{
      const [l,low,r,high]=a<c?[a,ya,c,yc]:[c,yc,a,ya]
      f.poly([l,low-t,d],[r,high-t,d],[r,high,d],[l,low,d],col)
    }
    slope(mid,h,x,y+.14,.31,.14,white)
    if(lod===2)continue
    const u=mid+side*1.4
    slope(mid,y+.11,u,h-.62,.21,.09,steel)
    slope(u,h-.62,x,y+.11,.21,.09,steel)
  }
}

function pavilion({finish,display,doors,awning,canopy}:Plan):BuildingHooks{
  return {facade({building,b,top,bottom,elevation,lod}){
    const p=building.p
    if(p.length!==4||building.levels!==1||shopfronts.get(building)?.size)return false
    const trim=finish==='blue'?blue:finish==='counter'?0x557258:steel
    for(const [i,a] of p.entries()){
      const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2
      const grade=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
      const base=grade(m),band=top-.74
      f.panel(m,bottom,w,top-bottom,0,sheet)
      f.panel(m,bottom,w,base-bottom+.28,.02,steel)
      if(lod)f.panel(m,top-.21,w,.21,.13,trim)
      else f.box(m,top-.21,w,.21,.13,.14,trim,true)
      if(canopy&&i===1)aisle(f,top,lod)
      const front=display.includes(i)
      const n=lod?2:Math.max(1,Math.round(w/(finish==='glass'?1.45:3))),span=w/n
      for(let j=0;j<n;j++){
        const x=span*(j+.5),g=grade(x)
        if(!front){
          if(!lod)f.panel(x-span/2+.05,g+.25,.052,top-g-.47,.04,0x838889)
          continue
        }
        const counter=finish==='counter',glass=finish==='glass'||finish==='blue'||counter
        const red=counter&&(i===0||x<m)
        const frame=counter?(red?0xa0513a:0x648267):glass?white:steel
        const sill=g+(counter?1.02:.33)
        f.panel(x,g+.21,span-.04,top-g-.43,.04,frame)
        if(glass){
          f.pane(x,sill,span-.14,band-sill-.1,.074,j,0x516472)
          f.panel(x,band,span-.09,.45,.08,finish==='blue'?blue:counter?trim:0xc8c4b9)
          if(!lod)f.panel(x,band-.51,span-.1,.065,.095,frame)
        }else{
          const lintel=finish==='transom'?top-1.16:band
          f.panel(x,g+.06,span-.13,lintel-g-.09,.075,0xbfc1bd)
          if(finish==='transom')f.pane(x,lintel+.08,span-.12,.76,.08,j,0x596169)
          if(!lod)for(let k=1;k<9;k++)f.panel(x,g+k*(lintel-g)/9,span-.14,.021,.085,0x898d8e)
        }
      }
      if(awning===i&&lod!==2){
        const y=top-1.22,cloth=finish==='transom'?0xbebdb4:0xc2a068
        f.poly([0,y,.13],[w,y,.13],[w,y-.33,1.06],[0,y-.33,1.06],cloth)
        f.poly([0,y-.33,1.06],[w,y-.33,1.06],[w,y,.13],[0,y,.13],cloth)
        f.box(m,y-.47,w,.15,1.06,.06,cloth)
      }
      if(doors&&i%2===doors.axis){
        const x=w*doors.fraction,g=grade(x)
        f.panel(x,g,1.32,2.55,.105,steel)
        f.panel(x,g+.05,1.15,2.38,.12,0x727a79)
        f.pane(x,g+1,1.01,1.32,.14,4,0x41545f)
        if(!lod){
          f.box(x+.43,g+.86,.045,.32,.19,.09,white)
          markDoor(f,'door',x,g)
        }
      }
    }
    return true
  }}
}

export const place:Place={name:'retail-pavilions',buildings:plans.map(plan=>[plan.id,pavilion(plan)] as const)}
