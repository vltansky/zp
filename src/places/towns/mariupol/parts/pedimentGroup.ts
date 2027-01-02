import type {Face} from '../../../../masonry.ts'
import {turned} from '../../../../turnedForms.ts'
import {stroke,type Lod} from './openings.ts'

type Pose='stand'|'raise'|'sit'
// Position along the group from -1 to 1, height against the tallest, pose, arm side.
const figures:readonly (readonly [at:number,high:number,pose:Pose,side:number])[]=[
  [-.78,.42,'sit',-1],[-.55,.6,'sit',1],[-.34,.66,'sit',1],[-.13,.9,'stand',-1],[.04,1,'raise',1],
  [.24,.84,'stand',1],[.45,.66,'sit',-1],[.61,.66,'stand',-1],[.8,.52,'sit',1]]

/** The white figure group of the drama theatre pediment, as plain robed volumes. */
export function pedimentGroup(f:Face,x:number,y:number,half:number,high:number,d:number,lod:Lod,c:number){
  f.box(x,y,half*2,.22,d+.5,.5,c)
  const seg=[10,6,4][lod]
  for(const [at,share,pose,side] of figures){
    const h=high*share,px=x+at*half,w=pose==='sit'?h*.24:h*.135,base=y+.2
    turned(f,[px,d+.2],[[w*1.15,base],[w,base+h*.35],[w*.72,base+h*.55],[w*.95,base+h*.76],[w*.25,base+h*.84]],seg,c)
    turned(f,[px,d+.24],[[.02,base+h*.83],[h*.07,base+h*.88],[h*.065,base+h*.96],[.02,base+h]],seg,c)
    if(lod===2)continue
    const shoulder=base+h*.74
    if(pose==='raise')for(const s of [-1,1])stroke(f,px+s*w*.7,shoulder,px+s*w*2,base+h*(s>0?1.16:1.05),h*.07,d+.34,c)
    else stroke(f,px+side*w*.7,shoulder,px+side*w*2,base+h*.5,h*.07,d+.38,c)
    if(pose==='sit')f.box(px+side*w,base,w*1.3,h*.34,d+.48,.4,c)
  }
  // Drapery running down into both corners of the tympanum.
  for(const s of [-1,1]){
    stroke(f,x+s*half*.86,y+.5,x+s*half*1.12,y+.95,.34,d+.2,c)
    stroke(f,x+s*half*.9,y+.28,x+s*half*1.1,y+.5,.3,d+.24,c)
  }
}
