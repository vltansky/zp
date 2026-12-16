import {cell,type Chain} from './chains.ts'
import type {Face} from './masonry.ts'

export function chainFront(f:Face,chain:Chain,x:number,y:number,w:number,h:number,d:number,near:boolean){
  if(chain.id==='lviv'){
    for(const side of [-1,1]){
      const center=x+side*w*.25
      bakeryHood(f,center,y-.18,w*.49,near)
      fasciaMark(f,chain,center,y-.055,w*.49,h,1.27,near)
    }
    return
  }
  fasciaMark(f,chain,x,y,w,h,d,near)
}

function fasciaMark(f:Face,chain:Chain,x:number,y:number,w:number,h:number,d:number,near:boolean){
  const {l,t}=cell(chain)
  const height=Math.min(h*(chain.id==='atb'?1.54:chain.id==='lviv'?.71:.96),(w-.23)/chain.ratio)
  const width=height*chain.ratio
  const bottom=y+(h-height)/2
  if(chain.id==='atb'){
    f.box(x,bottom-.015,width+.03,height+.03,d+.072,.105,0xfaf9ef)
    f.panel(x,bottom,width,height,d+.078,chain.tone)
    if(near)for(let i=1;i<(w-width)/.16;i++)for(const side of [-1,1]){
      f.panel(x+side*(width/2+.08*i),y,.014,h,d+.007,0x14345e)
    }
  }
  if(chain.id==='eva'){
    for(const s of [-1,1]){
      const span=(w-width)/2
      f.panel(x+s*(w+width)/4,y+h*.31,span,h*.38,d+.008,0xfdf8ee)
    }
  }
  if(chain.id==='mavra'){
    for(const s of [-1,1]){
      const span=(w-width)/2-.09
      if(span<.2)continue
      const u=x+s*(width/2+.04),v=u+span*s
      const a=[u,y+.07,d+.01] as const,b=[v,y+.07,d+.01] as const
      const c=[v,y+h-.07,d+.01] as const,e=[u+.16*s,y+h-.07,d+.01] as const
      if(s===1)f.poly([...a],[...b],[...c],[...e],0x30251d)
      else f.poly([...b],[...a],[...e],[...c],0x30251d)
    }
  }
  // U above one shares the emissive sign pass with the ordinary shop text.
  f.imprint(x,bottom,width,height,d+.085,1024+l,t,500,120)
}

// A quarter cylinder over the entrance, with scalloped edging and brass drops.
// Keep its lower edge above the door and within the previous awning footprint.
function bakeryHood(f:Face,x:number,y:number,w:number,near:boolean){
  const count=near?16:8,navy=0x252735
  for(let i=0;i<count;i++){
    const a=Math.PI*(i/count-.5),b=a+Math.PI/count
    const u=x+Math.sin(a)*w/2,v=x+Math.sin(b)*w/2
    const l=y+.85*Math.cos(a),r=y+.85*Math.cos(b)
    f.poly([u,y,1.33],[v,y,1.33],[v,r,1.33],[u,l,1.33],navy)
    f.poly([u,l,1.33],[v,r,1.33],[v,r,.29],[u,l,.29],navy)
    if(near){
      f.poly([u,l-.03,1.341],[v,r-.03,1.341],[v,r-.016,1.341],[u,l-.016,1.341],0xd7d8dc)
      f.panel((u+v)/2,y-.066,v-u,.067,1.33,navy)
      f.panel((u+v)/2,y-.014,v-u,.017,1.34,0xece5d4)
      if(i%2)f.box(u,y-.16,.038,.096,1.34,.05,0xc59149)
    }
  }
}
