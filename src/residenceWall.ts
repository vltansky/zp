import {markDoor} from './doorways.ts'
import {Face} from './masonry.ts'
import {steps} from './facades.ts'
import {opening} from './fittings.ts'
import {fixture} from './porchLights.ts'
import {stairs,studentHalls,hallRails} from './entrances.ts'
import {sidePlane} from './cladding.ts'
import type {Elevation} from './types.ts'

const zinc=0x796b58,green=0x224d45,tile=0xaac6bb

function vestibule(f:Face,id:number,y:number,near:boolean,height:Elevation){
  const s=stairs.get(id)!,x=f.length*s.center,h=y+s.rise,d=s.landing
  steps(f,id,y,0x887e6c)
  const w=5.8
  markDoor(f,'door',x-.52,h)
  f.box(x,h+3.12,w,.22,d+.22,d+.24,0x807b6b,true)
  f.box(x,h+2.74,w,.54,d+.12,.14,tile,true)
  f.box(x,h+3.31,w+.1,.069,d+.29,d+.34,0x48483b)
  f.panel(x,h,w,3.17,.06,0x6f8778)
  f.panel(x-.52,h,2.06,2.67,.108,0x343d36)
  for(const sign of [-1,1]){
    const a=x+sign*2.76
    f.box(a,h,.28,3.2,d,d+.03,tile,true)
    const side=new Face(...sidePlane(f,a+sign*.146,d,sign),f.batches)
    side.panel(d*.5,h,d,3.2,.005,0xc6cdba,f.batches.brick,2.56,.58)
    const cx=x-.52+sign*.46
    f.box(cx,h+.02,.902,2.36,.182,.08,green,true)
    f.pane(cx,h+.81,.72,1.43,.195,5,0x8b9987)
    f.box(x-.52+.135*sign,h+.73,.035,.63,.239,.047,0xe0ce99)
  }
  f.pane(x+1.49,h+1.26,1.48,.99,.124,3,0x677a6e)
  f.panel(x+1.49,h+1.24,1.58,.059,.17,0xb7aea0)
  f.batches.plain.porches.push(fixture(f,x+.58,h+2.57,.24,'box'))
  for(const sign of [-1,1]){
    const a=x+sign*hallRails.offset,d=hallRails.depth,w=hallRails.length
    const floor=height(f.x+a*f.u-d*f.v,f.z+a*f.v+d*f.u)
    const rail=0x246548
    f.box(a,floor+.69,w,.055,d+.032,.064,rail,true)
    f.box(a,floor+.14,w,.034,d+.023,.046,rail,true)
    for(let k=0;k<=12;k++){
      const u=a+w*(k/12-.5)
      if(k%6===0)f.box(u,floor-.15,.054,.85,d+.03,.06,rail,true)
      else if(near)f.panel(u,floor+.17,.024,.53,d,rail)
    }
  }
  if(!near)return
  // The tiled lintel, address panel and green double leaf are visible
  // from the path. The photo does not resolve the lettering on the sign.
  f.panel(x+1.47,h+1.63,1.37,.036,.16,green)
  f.panel(x+1.5,h+2.48,.7,.18,.153,0x182d32)
  f.lightStrip(x+.58,h+2.57,.28,.15,.239,0xffe8c9)
  f.patina(x,h+2.73,w,.55,d+.142,1)
  f.panel(x,h+2.78,w,.025,d+.13,0x536458)
  for(let k=1;k<24;k++)f.panel(x-w*.5+w*k/24,h+2.79,.009,.48,d+.13,0x79887d)
  for(let k=0;k<4;k++)f.panel(x,h+2.77+k*.128,w,.008,d+.132,0x7b897b)
  for(const sign of [-1,1])for(let i=0;i<24;i++)
    f.panel(x+sign*2.76,h+.125*i,.28,.008,d+.009,0x849e94)
}

export function residenceWall(f:Face,id:number,edge:number,y:number,rise:number,top:number,bottom:number,base:number,lod:number,height:Elevation){
  const s=stairs.get(id)!,entrance=edge===s.edge,w=f.length
  const wide=entrance||edge===2||edge===10
  const count=w<11?0:wide?6:5
  f.panel(w/2,bottom,w,y+base-bottom,.012,0x972f21,f.batches.paint,3,.68)
  if(!lod)f.box(w/2,y+base-.06,w,.109,.072,.09,0x6c4635)
  if(entrance)vestibule(f,id,y,lod===0,height)
  if(!lod){
    f.box(w/2,top-.19,w+.012,.22,.146,.169,0x5c5348)
    f.patina(w/2,top-1.03,w,.89,.03,1)
    f.patina(w/2,y+.24,w,.94,.032,0)
  }
  if(!count)return
  const pitch=w/count
  for(let i=0;i<count;i++){
    const x=pitch*(i+.5),shaft=entrance&&i===count-2
    const width=shaft?2.34:1.43
    const seed=id+edge*173+i*97
    const grade=height(f.x+x*f.u,f.z+x*f.v)
    if(!lod&&i>0){
      f.panel(x-pitch/2,y+base,.06,top-y-base,.052,0x9d896f)
      f.panel(x-pitch/2+.056,y+base,.042,top-y-base,.043,0xe8cba7)
    }
    for(let j=0;j<9;j++){
      if(!j&&entrance&&Math.abs(x-w*s.center)<3.7)continue
      const sill=y+1.33+j*rise+(j>0&&!shaft?.38:0)
      if(sill<grade+.32)continue
      const h=shaft?2.02:1.56
      if(shaft)f.panel(x,sill-.38,width+.27,rise,.028,0x978a71,f.batches.brick,2.56,.55)
      opening(f,x,sill,width,h,seed+j*89,false,shaft?'landing':'inset')
      if(!lod){
        if((seed+j)%3===0)f.patina(x,sill-.66,width+.24,.58,.03,1)
        f.box(x,sill-.047,width+.16,.057,.166,.18,zinc)
        f.panel(x,sill+h,width+.18,.083,.07,0x655745)
        if(shaft)for(const sign of [-1,1])f.panel(x+sign*.55,sill,.049,h,.064,zinc)
        if(j===0)for(let k=-5;k<=5;k++)f.panel(x+width*k/12,sill,.019,h,.115,0x454637)
      }
    }
  }
  if(!lod&&entrance){
    const a=w-.67
    f.panel(a,y+2.14,.67,.305,.059,0x2e4672)
    f.text(String(studentHalls.get(id)),a,y+2.18,.201,.081,0xe9e4d1)
  }
}
