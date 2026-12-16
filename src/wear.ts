import {paintSurfaces} from './hardscape.ts'
import {stopWalks} from './stopWalks.ts'
import {paintBands,pavement} from './pavement.ts'
import * as T from 'three'
import {isDrive,isRail,size,type World,type Cell} from './geography.ts'
import {finishFor,looseRoad,wheelOffsets} from './roadFinish.ts'
import type {Point,Road} from './types.ts'

// Offsets are sampled at the same vertices as the lane dividers. Use the
// full polyline so paths meet at bends and across neighbouring tile edges.
function path(g:CanvasRenderingContext2D,p:Point[],offset=0){
  g.beginPath()
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[a,b]=p[Math.max(0,i-1)],[c,d]=p[Math.min(p.length-1,i+1)]
    const k=offset/(Math.hypot(a-c,b-d)||1)
    const u=x+k*(d-b),v=z-k*(c-a)
    if(i===0)g.moveTo(u,v)
    else g.lineTo(u,v)
  }
}

function draw(g:CanvasRenderingContext2D,r:Road,lod:number,edge:boolean){
  const finish=finishFor(r),w=r.w,drive=isDrive(r),soft=looseRoad(r)
  const line=(width:number,ink:string)=>{
    if(width<=0)return
    g.lineWidth=width
    g.strokeStyle=ink
    g.stroke()
  }
  path(g,r.p)
  // Draw rims first. Filling the union of carriageways afterwards avoids
  // round gutter marks across intersections and joins of adjacent ways.
  if(finish==='authored'){if(!edge)line(w,'#000000');return}
  const curb=drive&&w>=5.4&&!soft
  if(edge){
    line(w+(curb?.54:.39),curb?'#00fc00':'#008000')
    line(w-.1,curb?'#00ae00':'#005400')
    return
  }
  const core=finish==='sand'||finish==='pavers'?'#0000ff':
    finish==='gravel'?'#00ed00':finish==='compacted'?'#004600':'#000000'
  line(Math.max(.32,w-(curb?.82:.38)),core)
  if(finish==='plates'){
    g.lineCap='butt'
    g.setLineDash([.22,2.16])
    line(w,'#00ff00')
    g.setLineDash([])
    g.lineCap='round'
  }
  if(!drive||lod>0||finish==='plates'||finish==='pavers')return
  for(const shift of wheelOffsets(r)){
    path(g,r.p,shift)
    // Retain the material channels under the worn bands.
    line(.87,(soft?'#72':'#48')+core.slice(3))
    line(.42,(soft?'#fb':'#ca')+core.slice(3))
  }
}

// Pages without roads can still meet a street page inside the near field.
// Share a neutral sample so both sides use identical ground and grass shading.
export const blankWear=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
blankWear.needsUpdate=true

// The page's RGB mask is already used by surface blending and its alpha by
// ambient light. This smaller map carries wheel wear, grit and finish tint.
export function roadWear(w:World,cell:Cell,lod:number,walks?:ReturnType<typeof pavement>['walks']){
  if(lod===2)return
  const plots=cell.covers.filter(r=>r.play&&r.play[0].kind!=='rope')
  if(!plots.length&&!cell.roads.some(r=>!r.bridge&&!isRail(r)))return blankWear
  const canvas=document.createElement('canvas')
  const density=lod===0?3:1
  canvas.width=canvas.height=(size+2)*density
  const g=canvas.getContext('2d',{alpha:false})!
  g.scale(density,density)
  g.translate(1-cell.i*size,1-cell.j*size)
  g.lineCap=g.lineJoin='round'
  // The blue finish channel gives exposed soil a pale granular surface.
  // Keep roads and footways last so their own surveyed finish survives.
  for(const plot of plots){
    g.beginPath()
    for(const [x,z] of plot.p)g.lineTo(x,z)
    g.closePath()
    g.fillStyle=plot.surface==='sand'?'#0000ff':'#0000cb'
    g.fill()
  }
  // Carriageways own intersections with footpaths just as in the base mask.
  // A red sample over the blue ground channel identifies small grey
  // pavers. Vehicle ribbons overwrite it at crossings before rendering.
  paintBands(g,stopWalks(w,cell),true)
  paintBands(g,walks??pavement(w,cell).walks,true)
  for(const drive of [false,true]){
    if(drive)paintSurfaces(g,cell,true)
    const roads=cell.roads.filter(r=>!r.bridge&&!isRail(r)&&isDrive(r)===drive&&!r.footway)
    for(const r of roads)draw(g,r,lod,true)
    for(const r of roads)draw(g,r,lod,false)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.anisotropy=2
  return texture
}
