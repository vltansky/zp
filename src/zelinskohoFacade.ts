import type {Face,Vertex} from './masonry.ts'

export function zelinskohoEnd(f:Face,y:number,bottom:number,top:number,lod:number){
  const w=f.length,center=w*.54,head=y+2.42
  const brick=0xb9a98e,trim=0x807760,wood=0x5f4b36
  f.panel(w/2,bottom,w,top-bottom,0,brick,f.batches.brick,2.7)
  f.panel(w/2,bottom,w,y+.40-bottom,.025,0x777368,f.batches.basement)
  // The parapet steps across the photographed street end. The roof slab
  // stays at the lower datum so the distant silhouette retains both steps.
  for(const [start,end,step] of [[0,.45,0],[.45,.72,.24],[.72,1,.49]]){
    const span=(end-start)*w,mid=(end+start)*w*.5
    if(step)f.box(mid,top,span,step,.007,.23,brick,true)
    f.box(mid,top+step-.067,span,.076,.061,.26,trim,true)
  }
  f.box(w/2,top-.50,w,.064,.045,.15,trim,true)
  const radius=1.79,steps=lod===2?8:18
  const point=(i:number,r:number,d:number):Vertex=>[
    center+Math.cos(i*Math.PI/steps)*r,head+Math.sin(i*Math.PI/steps)*r,d,
  ]
  // The opaque fanlight has radial divisions. Keeping the infill on the
  // wall avoids implying a public doorway behind the foliage in the photo.
  const base:Vertex=[center,head,.024]
  for(let i=0;i<steps;i++){
    const a=point(i,radius,.031),b=point(i+1,radius,.031)
    f.poly(base,a,b,base,i<steps*.45?0x77634c:0x887453)
    f.poly(a,point(i,radius+.15,.066),point(i+1,radius+.15,.066),b,i%3?trim:0x90846c)
  }
  f.box(center,head-.08,radius*2+.21,.10,.088,.17,wood,true)
  for(const a of [Math.PI*.23,Math.PI*.5,Math.PI*.77]){
    const end:Vertex=[center+Math.cos(a)*radius,head+Math.sin(a)*radius,.069]
    f.poly([center-.038,head,.069],[center+.038,head,.069],
      [end[0]+.038,end[1],end[2]],[end[0]-.038,end[1],end[2]],wood)
  }
}
