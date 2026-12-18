import type {Area,Road} from './types.ts'

export function plazaPaths(areas:Area[]){
  return areas.filter(a=>!a.use&&(a.type==='pedestrian'||a.type==='square'))
    .map(a=>[a.p,...a.holes??[]])
}

export const inferredWalk=(r:Road)=>
  !r.surface&&!r.footway&&!r.bridge&&(r.type==='footway'||r.type==='pedestrian')

// Invert polygons separately to prevent even-odd cancellation where two
// squares overlap. Both the surface and wear masks need the filter gutter.
export function outsidePlazas(g:CanvasRenderingContext2D,plazas:ReturnType<typeof plazaPaths>,
  x:number,z:number,size:number,draw:()=>void){
  if(!plazas.length)return draw()
  g.save()
  for(const rings of plazas){
    g.beginPath()
    g.rect(x-2,z-2,size+4,size+4)
    for(const ring of rings){
      g.moveTo(...ring[0])
      for(let i=1;i<ring.length;i++)g.lineTo(...ring[i])
      g.closePath()
    }
    g.clip('evenodd')
  }
  draw()
  g.restore()
}
