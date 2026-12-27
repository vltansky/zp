import type {Face} from './masonry.ts'

/** Reflective sheet without bars. Samples a clear patch of the shared glass atlas. */
export function glassSheet(f:Face,x:number,y:number,w:number,h:number,d:number,tint:number){
  const buf=f.batches.glass,u=2.18/4,v=1-2.6/4,s=.04
  f.vertex(buf,[x-w/2,y,d],tint,u,v);f.vertex(buf,[x+w/2,y,d],tint,u+s,v)
  f.vertex(buf,[x+w/2,y+h,d],tint,u+s,v+s);f.vertex(buf,[x-w/2,y+h,d],tint,u,v+s)
  buf.quad()
}
