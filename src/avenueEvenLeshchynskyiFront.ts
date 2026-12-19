import {leshchynskyiShops} from './avenueEvenPlan.ts'
import {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import type {Frontage} from './storefronts.ts'

// The September 2014 facade has pale rustication, a rose-brown plinth
// and a different door surround at each shop. Projection depths are estimates.
export function leshchynskyiFront(f:Face,front:Frontage,y:number,index:number,near:boolean){
  const node='node' in front.source?front.source.node:undefined
  if(node===undefined)return false
  const plan=leshchynskyiShops.get(node)
  if(!plan)return false
  const optics=plan.retail==='optician',jersey=plan.retail==='clothes'
  const {center,width}=front,door=plan.door
  const left=center-width/2,right=center+width/2
  const stone=0xe5dace,plinth=0x88675f
  const trim=optics?0x244d71:jersey?0x4b4531:0x5a3027
  const opening=optics?1.45:jersey?1.53:1.31
  const head=y+(optics?2.9:3.21),fascia=head+.04
  f.box(center,y-.2,width,head-y+.2,.168,.18,stone)
  f.box(center,y-.21,width,.63,.237,.103,plinth)
  if(near)for(let h=y+.67;h<head-.2;h+=.42)f.panel(center,h,width,.024,.174,0xaf9f90)
  f.box(door,y+.09,opening+.19,head-y-.14,.253,.113,0x372e29)
  displayGlass(f,door,y+.16,opening-.19,head-y-.32,index)
  for(const side of [-1,1])f.box(door+side*opening/2,y+.12,.12,head-y-.11,.4,.21,trim)
  f.box(door,head-.13,opening+.11,.14,.391,.2,trim)
  f.box(door,y-.036,opening+.46,.171,.489,.35,plinth)
  if(near)f.box(door+.39,y+1,.045,.43,.454,.09,0xb4a8a0)

  const openings=jersey?[[left+.21,door-opening/2-.61],[door+opening/2+.62,right-.21]]
    :optics?[[left+.28,door-opening/2-.24]]:[]
  for(const [a,b] of openings){
    const x=(a+b)/2,w=b-a
    displayGlass(f,x,y+.52,w,head-y-.66,index)
    f.box(x,y+.44,w+.05,.10,.351,.14,stone)
    f.box(x,head-.16,w+.05,.095,.318,.13,trim)
    for(const edge of [a,b])f.box(edge,y+.54,.08,head-y-.65,.331,.1,trim)
  }

  if(optics){
    f.box(center,fascia,width-.12,.62,.55,.39,0xfcf4e1)
    f.text('ОПТИКА',center,fascia+.103,.446,.568,0x243d8b,true)
    f.text('ЗІР',center,fascia+.672,.34,.376,0x315583)
    f.box(door,y+.26,opening-.14,.49,.309,.09,0x356da5)
    const x=right-.17,z=f.z+x*f.v
    const face=new Face([f.x+x*f.u,z],[f.x+x*f.u-f.v,z+f.u],f.batches)
    face.box(.53,fascia-.53,1.05,.415,.094,.178,0xf9f2e8)
    face.text('ОПТИКА',.53,fascia-.445,.245,.103,0x27397e)
  }else if(jersey){
    f.box(door,fascia-.11,3.32,.25,.43,.31,0x446441)
    const n=near?14:8
    for(let i=0;i<n;i++){
      const a=Math.PI*2*i/n,b=Math.PI*2*(i+1)/n
      const at=(t:number):[number,number,number]=>[door+1.63*Math.cos(t),fascia+.28+.48*Math.sin(t),.437]
      f.poly([door,fascia+.28,.437],at(a),at(b),at(b),0xa25b38)
    }
    f.text('JERSEY',door,fascia+.069,.413,.456,0xffe4bf)
  }else{
    f.box(door,fascia,2.87,.53,.42,.29,0xac2d28)
    f.text('МАГАЗИНЧИКЪ',door,fascia+.103,.323,.443,0xffd34f)
  }
  return true
}
