import type {Boulder} from '../talus.ts'
import {random,type World,type Cell} from '../geography.ts'

// The high part of Chorna follows the surveyed arcs between the two
// shallower shoulders. The spacing and rake of joints are visual estimates.
export function chornaWalls(w:World,cell:Cell,emit:(s:Boulder)=>void){
  const left=cell.i*128,top=cell.j*128
  if(left> -3550||left+128< -3850||top> -1020||top+128< -1230)return
  // A buttress can sit farther inland than the local shelf index extends.
  // Sample from the whole arc and assign ownership after the setback.
  for(const line of w.city.rockShelves??[]){
    const [east,north]=line[0],[west,south]=line.at(-1)!
    if(east> -3566||west< -3827||north< -1220||south> -1057)continue
    const angle=Math.atan2(south-north,east-west)
    const nx=Math.sin(angle),nz=Math.cos(angle)
    const count=Math.round(Math.hypot(east-west,south-north)/6.4)
    const rng=random(Math.round(east*1739))
    for(let i=0;i<count;i++){
      const at=(i+.31+.38*rng())*(line.length-1)/count
      const j=Math.floor(at),[a,b]=line[j],[u,v]=line[j+1]
      const setback=6.1+2.15*rng(),r=2.45+1.86*rng()
      const x=a+(u-a)*(at-j)+setback*nx,z=b+(v-b)*(at-j)+setback*nz
      const drop=.18+6.8*rng()**2,turn=.69*(rng()-.5)
      const shade=.9+.38*rng(),chorna=Math.floor(rng()*4)
      if(x<left||x>=left+128||z<top||z>=top+128)continue
      const y=w.height(x,z),crest=w.height(x+6*Math.sin(angle+turn),z+6*Math.cos(angle+turn))
      const {edge,d}=w.street(x,z)
      if(crest-y<6||edge&&d<=edge.r.w/2+r+1||w.pierAt(x,z))continue
      emit({x,z,r,y,height:Math.max(1.8,crest-drop-y),angle:angle+turn,shade,chorna})
    }
  }
}
