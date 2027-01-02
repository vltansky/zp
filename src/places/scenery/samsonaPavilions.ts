import {markDoor} from '../../doorways.ts'
import {Face} from '../../masonry.ts'
import type {BuildingHooks} from '../place.ts'

const metal=0x434949,aluminium=0xb8b7ad,red=0xbc4628,canvas=0xd3cdb7

// Retain the original door bays and grade on the two mapped footprints.
// Street photos show the low roofs and the shop windows, not the tenants.
export function pavilion(west:boolean):BuildingHooks{
  return {facade({b,building:{p},bottom,top,elevation,lod}){
    if(p.length!==(west?6:4))return false
    for(const [i,a] of p.entries()){
      const f=new Face(p[(i+1)%p.length],a,b),w=f.length
      const street=i===1,display=i<4
      const hasDoor=west?i===0:street||i===3
      const bays=street?4:Math.max(1,Math.round(w/5)),span=w/bays
      f.panel(w/2,bottom,w,top-bottom,0,metal)
      f.box(w/2,top-.22,w,.22,.35,.39,metal,true)
      if(!display)continue
      for(let j=0;j<bays;j++){
        const x=(j+.5)*span,g=elevation(f.x+x*f.u,f.z+x*f.v)
        const warm=!west&&street&&j===bays-1
        const trim=warm?red:west?aluminium:metal
        f.panel(x,g-.16,span-.06,top-g-.13,.03,trim)
        f.panel(x,g-.2,span,.55,.06,metal)
        const count=lod===2?1:Math.max(2,Math.round(span/1.7)),step=(span-.24)/count
        for(let k=0;k<count;k++){
          const u=x+(k+.5-count/2)*step
          f.pane(u,g+.39,step-.075,top-g-1.33,.08,j+k,warm?0x9e7459:0x576769)
          if(!lod){
            f.panel(u,top-1.47,step-.07,.055,.095,trim)
            f.panel(u,g+.68,step-.07,.08,.095,trim)
          }
        }
        f.box(x,top-.94,span-.025,.62,.18,.17,warm?0xdb5623:trim)
        if(west&&street){
          // Low segmented hoods facing the parking bays.
          const l=j*span,r=l+span,y=top-.35
          f.poly([l,y,1.06],[r,y,1.06],[r-.94,y+.52,-.25],[l+.94,y+.52,-.25],canvas)
          f.poly([l,y,-.25],[l,y,1.06],[l+.94,y+.52,-.25], [l+.94,y+.52,-.26],aluminium)
          f.poly([r,y,1.06],[r,y,-.25],[r-.94,y+.52,-.26],[r-.94,y+.52,-.25],aluminium)
          f.box(x,y-.12,span,.12,1.06,1.1,metal,true)
        }
      }
      if(hasDoor){
        const door=west?w/2:w*5/16
        const g=elevation(f.x+door*f.u,f.z+door*f.v)
        f.panel(door,g-.08,1.56,2.64,.12,metal)
        for(const s of [-1,1]){
          f.pane(door+s*.35,g+.1,.63,2.32,.14,5,0x465856)
          if(!lod)f.box(door+s*.096,g+.88,.034,.39,.21,.08,aluminium)
        }
        if(!lod)markDoor(f,'door',door,g)
      }
    }
    return true
  }}
}
