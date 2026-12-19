import type {Face} from './masonry.ts'
import type {Elevation,Point} from './types.ts'
import {ryabaAt,ryabaEntry,ryabaId,sportyDoor,sportyId,sportySign} from './lobanovCourtyardPlan.ts'

function projection(f:Face,p:Point){
  const dx=p[0]-f.x,dz=p[1]-f.z
  const x=dx*f.u+dz*f.v
  if(x>.53&&x<f.length-.53&&Math.abs(dx*f.v-dz*f.u)<.045)return x
}

export function sportyPortal(f:Face,id:number,height:Elevation){
  if(id!==sportyId)return
  const sign=projection(f,sportySign)
  if(sign!==undefined)f.text('ул. СПОРТИВНАЯ – 7',sign,height(f.x+sign*f.u,f.z+sign*f.v)+2.34,.23,.06,0xe2dbbc)
  const x=projection(f,sportyDoor)
  if(x===undefined)return
  const y=height(...sportyDoor)
  f.box(x,y,1.39,2.17,.08,.10,0x8a7a67)
  f.box(x,y+.036,1.21,2.05,.13,.11,0x4f4239)
  f.box(x-.42,y+1.03,.067,.048,.16,.05,0xb6ae92)
  f.box(x,y+.01,1.43,.073,.33,.35,0xa4a091)
  return x
}

export function ryabaCourtyardFace(f:Face,id:number,height:Elevation){
  if(id!==ryabaId)return false
  const entrance=projection(f,ryabaEntry)
  const rear=projection(f,ryabaAt(0,12.52))
  const x=entrance??rear
  if(x===undefined)return false
  const p=entrance===undefined?ryabaAt(0,12.52):ryabaEntry
  const y=height(...p)
  const front=entrance!==undefined
  const width=front?2.60:1.29,half=width/2,shoulder=front?2.30:1.79
  const frame=front?0xa4967c:0x796c59
  f.panel(x,y,width+.27,shoulder,.055,frame)
  f.box(x,y+.12,width,shoulder-.16,.09,.095,front?0x594d40:0x4e6669)
  for(let i=0;i<10;i++){
    const a=Math.PI*i/10,b=Math.PI*(i+1)/10
    const u=half*Math.cos(a),v=half*Math.cos(b)
    f.poly([x+v,y+shoulder,.094],[x+u,y+shoulder,.094],
      [x+u,y+shoulder+half*Math.sin(a),.094],[x+v,y+shoulder+half*Math.sin(b),.094],0x51483b)
  }
  if(front){
    for(let i=0;i<3;i++)f.box(x,y-.04+i*.12,2.8-i*.14,.16,1.18-i*.26,.40,0xa39a88)
  }
  for(const dx of front?[-10,-6,-3.6,3.6,6,10]:[-4.7,-2.4,2.4,4.7]){
    f.pane(x+dx,y+.96,.99,1.15,.073,2,0x8d978c)
    f.box(x+dx,y+3.59,1.13,.07,.12,.20,0x968872)
    f.pane(x+dx,y+3.66,.99,1.17,.073,3,0x88968f)
    f.box(x+dx,y+.9,1.13,.070,.12,.20,0x968872)
  }
  return true
}
