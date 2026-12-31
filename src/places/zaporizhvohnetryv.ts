import {Face} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place,BuildingHooks} from './place.ts'
import {gate,office,monument,plaza} from './scenery/refractoryPlan.ts'

const ochre=0xe8ac57,red=0xb45e3b,stone=0x897b6f,edge=0x5a4740,roof=0x6e6058
const pale=0xe7dbc0,metal=0x514f49,brick=0x8b5546

function memorial(f:Face,elevation:Elevation,lod:number){
  const [wall,burner,tablet]=monument
  const {u,v,width,depth}=wall,d=v+depth/2
  const y=elevation(...plaza(u,v)),clad=0x653d37
  f.box(u,y-.5,width,2.87,d,depth,stone,true)
  f.box(u+.93,y+.3,width-2.1,1.8,d+.035,.045,clad)
  f.box(u+.93,y-.16,width-2.1,.47,d+.24,.26,clad)
  f.box(u-5.28,y-.32,2.08,3.09,d+.07,.99,stone,true)
  // Muted relief on the left slab. No inscription or state emblems.
  if(lod<2){
    const x=u-5.26,k=d+.11
    f.box(x,y+1.75,.24,.31,k,.08,brick)
    f.poly([x-.27,y+.88,k],[x+.22,y+1,k],[x+.15,y+1.82,k],[x-.16,y+1.79,k],brick)
    for(const s of [-1,1]){
      f.poly([x+.55*s-.08,y+.27,k],[x+.55*s+.08,y+.27,k],[x+.18*s+.08,y+1.04,k],[x+.18*s-.08,y+1.04,k],brick)
      f.poly([x+.3*s,y+1.6,k],[x+.3*s,y+1.8,k],[x+.78*s,y+2.18,k],[x+.78*s,y+1.98,k],brick)
    }
  }
  const h=elevation(...plaza(burner.u,burner.v))
  f.box(burner.u,h-.25,burner.width,.56,burner.v+burner.depth/2,burner.depth,clad,true)
  // The burner is visible but unlit in both views.
  f.box(u,h+.305,.52,.07,burner.v+.26,.52,metal,true)
  f.box(u,h+.36,.29,.04,burner.v+.145,.29,0x272423,true)
  f.box(u,h-.27,tablet.width,.92,tablet.v+tablet.depth/2,tablet.depth,stone,true)
  f.panel(u,h+.08,.78,.45,tablet.v+tablet.depth/2+.014,metal)
}

function gateFront(f:Face,y:number,h:number,lod:number){
  const m=f.length/2
  for(const side of [-1,1]){
    for(let i=0;i<=15;i++)f.box(m+side*5,y+.1+i*.55,1.66,.51,.31,.33,ochre)
    f.box(m+side*2.04,y+.58,.4,7.45,.25,.26,red)
  }
  f.box(m,y-.65,3.12,3.98,.74,.76,metal)
  f.pane(m,y+.1,2.92,3.08,.76,6,0x9ca8b2)
  f.box(m,y,.11,3.36,.82,.12,pale)
  f.box(m,y+3.33,4.9,.53,2.49,2.5,0x81888b,true)
  f.pane(m,y+4.62,1.92,2.72,.075,5,0xb9c2bb)
  f.box(m,y+7.82,9.6,.86,.4,.46,stone)
  f.poly([m-6,h,.32],[m+6,h,.32],[m,h+3.18,.32],[m,h+3.18,.32],red)
  for(const s of [-1,1]){
    const a=s<0?m-6.24:m,b=s<0?m:m+6.24,l=h+(s<0?0:3.3),r=h+(s<0?3.3:0)
    f.poly([a,l,.5],[b,r,.5],[b,r,-7.4],[a,l,-7.4],roof)
    f.poly([a,l-.24,.51],[b,r-.24,.51],[b,r,.51],[a,l,.51],edge)
  }
  if(!lod)f.panel(m,h+.3,1.36,1.18,.35,0x776859)
}

function officeFront(f:Face,y:number,h:number){
  const m=f.length/2
  f.box(m,y+.36,7.58,8.8,.17,.19,ochre)
  for(const s of [-1,1])f.box(m+s*3.15,y-.25,.55,8.37,.64,.72,pale)
  f.box(m,y+8.68,7.65,.41,.72,.8,ochre)
  f.box(m,h-.37,7.85,.46,.81,.92,stone)
  // Optimistychna view: continuous light archivolt and two pilasters.
  // No evidence of a public passage. Stop at the original wall plane.
  f.panel(m,y-.2,5.58,5.78,.23,0x51453b)
  for(const s of [-1,1]){
    f.box(m+s*2.92,y-.25,.29,5.84,.66,.45,pale,true)
    f.box(m+s*3.15,y+5.38,.89,.29,.83,.68,pale,true)
    f.box(m+s*3.15,y-.32,.87,.86,.82,.7,stone,true)
  }
  for(let i=0;i<16;i++){
    const ray=(k:number,r:number,d:number):[number,number,number]=>[m+r*Math.cos(k*Math.PI/16),y+5.56+r*Math.sin(k*Math.PI/16),d]
    f.poly(ray(i,2.79,.24),ray(i+1,2.79,.24),ray(i,0,.24),ray(i,0,.24),0x51453b)
    f.poly(ray(i,2.79,.72),ray(i,3.08,.72),ray(i+1,3.08,.72),ray(i+1,2.79,.72),pale)
    f.poly(ray(i,2.79,.72),ray(i+1,2.79,.72),ray(i+1,2.79,.23),ray(i,2.79,.23),stone)
  }
  f.poly([m-4,h,.69],[m+4,h,.69],[m,h+1.28,.69],[m,h+1.28,.69],ochre)
  f.box(m+6.65,y-.35,3.54,3.84,.19,.24,ochre)
  f.pane(m+6.65,y+.12,2.53,2.83,.24,7,0x79766a)
  f.box(m+6.65,y+3.12,4.95,.45,1.4,1.49,pale,true)
}

const shell:BuildingHooks['shell']=({building,b,y,bottom,lod,elevation})=>{
  const p=building.p,h=y+9.5,entry=building.id===gate
  const depth=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%4],a,b),w=f.length,m=w/2
    f.panel(m,bottom,w,y+.48-bottom,0,stone,b.basement)
    f.panel(m,y+.48,w,9.02,0,ochre,b.stucco)
    f.box(m,h-.36,w+.32,.29,.22,.26,red)
    f.box(m,h-.11,w+.63,.19,.34,.36,edge)
    const front=i===3,end=i%2===0
    if(end)f.poly([0,h,0],[w,h,0],[m,h+3.3,0],[m,h+3.3,0],entry?ochre:stone)
    else f.poly([-.35,h,.36],[w+.35,h,.36],[w+.35,h+3.3,-depth/2],[-.35,h+3.3,-depth/2],roof)
    const count=end?4:front?(entry?10:14):14
    const gap=front?(entry?11.52:7.8):0,step=(w-gap)/count
    for(let j=0;j<count;j++){
      const x=step*(j+.5)+(j>=count/2?gap:0)
      if(front&&j!==0&&j!==count/2)f.box(x-step/2,y+.48,entry?.68:1.1,8.68,.17,.18,red)
      for(let k=0;k<2;k++){
        const sill=y+1.02+k*4.1,ww=entry?1.37:1.61
        f.panel(x,sill-.09,ww+.22,2.85,.038,edge)
        f.pane(x,sill,ww,2.7,.054,(j+k*3)%12,0xb6b9ad)
        if(!lod){
          f.box(x,sill-.12,ww+.27,.11,.19,.19,pale)
          f.panel(x,sill,.07,2.7,.075,metal)
          f.panel(x,sill+2.1,ww,.072,.075,metal)
        }
      }
      if(entry&&front){
        f.panel(x,y+3.97,1.16,.86,.08,0x8b806c)
        if(!lod)for(const s of [-1,1])f.panel(x+s*.25,y+4.1,.24,.59,.09,stone)
      }
    }
    if(front){
      if(entry){
        gateFront(f,y,h,lod)
        memorial(f,elevation,lod)
      }else officeFront(f,y,h)
    }
  }
  return true
}
export const place:Place={name:'zaporizhvohnetryv',buildings:[[office,{shell}],[gate,{shell}]]}
