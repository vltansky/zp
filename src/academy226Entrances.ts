import type {Face} from './masonry.ts'
import type {Building,Elevation} from './types.ts'
import {academyDoors,academyFrame,academyStair} from './academy226Plan.ts'
import {floorAboveStairToe,riser,tread} from './entrances.ts'

export function academyPortals(f:Face,b:Building,height:Elevation,lod:number){
  for(const door of academyDoors){
    const {p}=academyFrame(b,door),dx=p[0]-f.x,dz=p[1]-f.z
    const x=dx*f.u+dz*f.v
    if(x<=door.width/2||x>=f.length-door.width/2||Math.abs(dx*f.v-dz*f.u)>.04)continue
    const localGrade=height(...p)
    if(door.kind!=='trehub'&&door.kind!=='dobro'){
      const y=localGrade+.055,width=door.width
      f.box(x,y-.12,width+.16,.14,.31,.40,0xa5a198)
      f.box(x,y,width,2.16,.085,.095,0x7e7265)
      f.panel(x,y+.08,width-.15,1.98,.105,door.kind==='service'?0x5d5a51:0x5b6663)
      if(lod<2){
        f.box(x,y+.10,.028,1.96,.116,.04,0x363c37)
        f.box(x-.085,y+1.02,.038,.089,.149,.055,0xaba697)
      }
      return {x,width,kind:door.kind}
    }
    const trehub=door.kind==='trehub'
    const y=trehub?floorAboveStairToe(p[0],p[1],f.u,f.v,height,academyStair):localGrade+.07
    const width=door.width
    if(trehub){
      const bottom=y-.72
      for(let i=0;i<academyStair.count;i++){
        const d=academyStair.landing+(i+1)*tread
        f.box(x,bottom,academyStair.width,y-i*riser-bottom,d,d+.03,0xa5a099)
      }
      for(const sign of [-1,1]){
        const rail=x+sign*(academyStair.width*.5-.19)
        for(const d of [.37,1.55])f.box(rail,y-(d>1?.23:0),.037,.84,d,.038,0x889a9c)
        f.poly([rail-.025,y+.83,.38],[rail+.025,y+.83,.38],
          [rail+.025,y+.61,1.56],[rail-.025,y+.61,1.56],0x91a2a3)
        f.poly([rail-.025,y+.61,1.56],[rail+.025,y+.61,1.56],
          [rail+.025,y+.83,.38],[rail-.025,y+.83,.38],0x91a2a3)
      }
    }else{
      f.box(x,y-.13,width+.63,.13,.77,.82,0x9b9995)
    }
    const wallColor=trehub?0x995747:0xaa9b83
    f.panel(x,localGrade-.08,width+.73,3.48,.044,wallColor,trehub?f.batches.paint:f.batches.brick,3)
    f.box(x,y+2.73,width+.85,trehub?.22:.43,trehub?1.12:1.35,1.48,trehub?0xbdb9aa:0x887f73,true)
    const frame=trehub?0xc7c4b7:0x819090,n=trehub?4:5,paneWidth=(width-.18)/n
    f.box(x,y,width+.14,2.66,.11,.13,frame)
    for(let i=0;i<n;i++){
      const u=x+(i+.5-n/2)*paneWidth
      f.pane(u,y+.13,paneWidth-.11,1.79,.132,2,0x889892)
      f.pane(u,y+2.05,paneWidth-.10,.51,.131,3,0x9aa6a0)
      f.box(u,y+.04,paneWidth-.08,.105,.136,.04,frame)
      if(lod<2)f.box(u+.26,y+.98,.039,.38,.17,.07,frame)
    }
    return {x,width:width+.75,kind:door.kind}
  }
}
