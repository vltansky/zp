import {lanePath} from './kerbRun.ts'
import {avenueWear,yardMarks} from './yardWear.ts'
import {device} from './deviceProfile.ts'
import {paintMemorialCourts} from './memorialCourtsPlan.ts'
import {plazaPaths,inferredWalk,outsidePlazas} from './plazaPaths.ts'
import {paintSurfaces} from './hardscape.ts'
import {asphaltSquare} from './civicPlan.ts'
import {paintShops} from './shopPaving.ts'
import {stopWalks} from './stopWalks.ts'
import {paintBands,pavement} from './pavement.ts'
import * as T from 'three'
import {random,isDrive,isRail,size,type World,type Cell} from './geography.ts'
import {asphaltProfile,asphaltRepairs,finishFor,looseRoad,wheelOffsets} from './roadFinish.ts'
import type {Area,Point,Road} from './types.ts'
import {uploadOnce} from './uploadOnce.ts'

function path(g:CanvasRenderingContext2D,p:Point[]){
  g.beginPath()
  for(const point of p)g.lineTo(...point)
}

function paintMarks(g:CanvasRenderingContext2D,marks:ReturnType<typeof yardMarks>){
  for(const {x,z,u,v,rim,cracks,depth} of marks){
    g.save()
    g.translate(x,z)
    g.rotate(Math.atan2(v,u))
    g.fillStyle='#00a000'
    if(!rim.length)g.fillRect(-1,-.65,1.89,1.25)
    else{
      g.beginPath()
      for(const p of rim)g.lineTo(...p)
      g.closePath()
      // Reserve high red AND green for broken asphalt. Give the chipped
      // surround a footprint even when the hole spans only one texel.
      g.strokeStyle='#fffc00'
      g.lineWidth=.48
      g.stroke()
      g.fillStyle=`rgb(255,252,${Math.round(185+depth*700)})`
      g.fill()
      g.strokeStyle=g.fillStyle
      g.lineWidth=.13
      g.stroke()
    }
    g.strokeStyle='#00fa00'
    g.lineWidth=.103
    for(const line of cracks){
      g.beginPath()
      for(const p of line)g.lineTo(...p)
      g.stroke()
    }
    g.restore()
  }
}

// Inside asphalt the blue finish channel carries the age of the binder.
// Keep it separate from the green grit channel, which can lighten the lip.
function streetRepairs(g:CanvasRenderingContext2D,r:Road,cell:Cell,opacity:number){
  asphaltRepairs(r,({kind,x,z,angle,length,width,seed})=>{
    const radius=Math.hypot(length,width)/2+1.2
    if(Math.abs(x-(cell.i+.5)*size)>size/2+radius||Math.abs(z-(cell.j+.5)*size)>size/2+radius)return
    const roll=random(seed)
    g.save()
    g.globalAlpha=opacity
    g.translate(x,z)
    g.rotate(angle)
    g.beginPath()
    if(kind==='edge'){
      // Broken shoulders taper in and out rather than ending in a saw cut.
      for(let i=0;i<18;i++){
        const t=i*Math.PI/9
        g.lineTo(Math.cos(t)*length*.5,Math.sin(t)*width*(.12+roll()*.38))
      }
    }else if(kind==='cut'){
      // The two parallel saw cuts cross every lane.
      const l=length/2,w=width/2
      g.moveTo(-l,-w)
      g.lineTo(l-roll()*.12,-w+roll()*.09)
      g.lineTo(l,w)
      g.lineTo(-l+roll()*.1,w-roll()*.1)
    }else{
      // Milling follows the damaged wheel path. Offset the second pass
      // along the carriageway to leave a short step at either end.
      const l=length/2,w=width/2
      const step=(.12+roll()*.42)*l,split=(roll()-.5)*w
      if(roll()<.5)g.scale(1,-1)
      g.moveTo(-l,-w)
      g.lineTo(l-step,-w)
      g.lineTo(l-step,split)
      g.lineTo(l,split)
      g.lineTo(l,w)
      g.lineTo(-l+step,w)
      g.lineTo(-l+step,split)
      g.lineTo(-l,split)
    }
    g.closePath()
    g.fillStyle=kind==='edge'?'#000092':roll()<.5?'#0000a8':'#0000d6'
    g.fill()
    g.strokeStyle='#0000ff'
    g.lineWidth=kind==='edge'?.12:.19
    g.stroke()
    g.restore()
  })
}

// A square has no lanes to follow, so mended rectangles, poured seams and
// blown sand lie anywhere. Everything is seeded by the ring, not by the page.
function squareRepairs(g:CanvasRenderingContext2D,a:Area){
  const xs=a.p.map(p=>p[0]),zs=a.p.map(p=>p[1])
  const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z
  const roll=random(Math.imul(Math.round(xs[0]*8),73856093)^Math.round(zs[0]*8))
  g.save()
  g.beginPath()
  for(const p of a.p)g.lineTo(...p)
  g.closePath()
  g.clip()
  for(let i=w*h/170;i>0;i--){
    const u=x+roll()*w,v=z+roll()*h,r=1.4+roll()*3
    const sand=g.createRadialGradient(u,v,0,u,v,r)
    sand.addColorStop(0,'#006e00');sand.addColorStop(1,'#006e0000')
    g.fillStyle=sand;g.fillRect(u-r,v-r,2*r,2*r)
  }
  for(let i=w*h/95;i>0;i--){
    g.save()
    g.translate(x+roll()*w,z+roll()*h)
    g.rotate(.69+(roll()-.5)*.24)
    const l=1.2+roll()*3.4,b=.8+roll()*1.9
    g.beginPath()
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.lineTo(s*l/2+(roll()-.5)*.3,t*b/2+(roll()-.5)*.3)
    g.closePath()
    g.fillStyle=['#000054','#000078','#00009a'][Math.floor(roll()*3)]
    g.fill()
    g.strokeStyle='#0000d0';g.lineWidth=.13;g.stroke()
    g.restore()
  }
  for(let i=w*h/240;i>0;i--){
    let u=x+roll()*w,v=z+roll()*h,heading=roll()*Math.PI*2
    g.beginPath();g.moveTo(u,v)
    for(let k=6+roll()*12;k>0;k--){
      heading+=(roll()-.5)*.8
      u+=Math.cos(heading)*.9;v+=Math.sin(heading)*.9
      g.lineTo(u,v)
    }
    g.strokeStyle='#0000c4';g.lineWidth=.1+roll()*.14;g.stroke()
  }
  g.restore()
}

// Paint the same longitudinal pattern through bends. Widths are metres,
// red is tyre polish. A quiet street has neither a steady oil stripe nor
// the broad, overlapping bands left by steady traffic on a main route.
const treatments={
  avenue:{outer:1.22,inner:.54,band:'55',track:'ba',oil:'39',repair:.52},
  arterial:{outer:1,inner:.48,band:'49',track:'aa',oil:'45',repair:.77},
  local:{outer:.82,inner:.38,band:'22',track:'64',oil:'',repair:1},
  yard:{outer:.94,inner:.46,band:'12',track:'34',oil:'',repair:0}
}
const gutter=[[.55,'#008a00'],[1.05,'#005c00'],[1.65,'#002e00']] as const
function draw(g:CanvasRenderingContext2D,r:Road,lod:number,edge:boolean,cell:Cell){
  const finish=finishFor(r),w=r.w,drive=isDrive(r),soft=looseRoad(r)
  const line=(width:number,ink:string)=>{
    if(width<=0)return
    g.lineWidth=width
    g.strokeStyle=ink
    g.stroke()
  }
  // The lot around it carries the wear.
  if(r.open)return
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
  const profile=asphaltProfile(r,finish)
  const style=profile&&treatments[profile]
  const core=finish==='sand'||finish==='pavers'?'#0000ff':
    finish==='gravel'?'#00ed00':finish==='compacted'?'#004600':'#000000'
  // Sand and damp collect against a kerb and thin out over the first metre.
  if(curb&&core==='#000000')for(const [inset,ink] of gutter)line(w-inset,ink)
  if(profile==='yard'){
    // Shallow exposed aggregate along both shoulders, feathered by the
    // grit scan. Low green keeps the edges out of the pothole range.
    line(w-.16,'#007b00')
    line(w-.54,'#003b00')
    line(Math.max(.32,w-1.04),core)
  }else line(Math.max(.32,w-(curb?core==='#000000'?2.3:.82:.38)),core)
  if(finish==='plates'){
    g.lineCap='butt'
    g.setLineDash([.22,2.16])
    line(w,'#00ff00')
    g.setLineDash([])
    g.lineCap='round'
  }
  if(!drive||finish==='plates'||finish==='pavers')return
  if(lod===0)for(const [i,shift] of wheelOffsets(r).entries()){
    path(g,lanePath(r,shift))
    // Retain the material channels under the worn bands.
    if(style){
      line(style.outer,'#'+style.band+'0000')
      line(style.inner,'#'+style.track+'0000')
      if(i%2&&style.oil){path(g,lanePath(r,shift-.77));line(.35,'#'+style.oil+'0000')}
    }else{
      line(.87,(soft?'#72':'#48')+core.slice(3))
      line(.42,(soft?'#fb':'#ca')+core.slice(3))
    }
  }
  // Adjacent paving passes leave a darker binder joint. Keep it slightly
  // off the stripe, underneath subsequent repairs and away from end caps.
  if(!lod&&(profile==='avenue'||profile==='arterial')){
    const lanes=wheelOffsets(r).length/2
    g.save()
    g.lineCap='butt'
    for(let i=1;i<lanes;i++){
      path(g,lanePath(r,w*(i/lanes-.5)+.23))
      line(.19,'rgba(0,0,189,.38)')
    }
    g.restore()
  }
  if(style&&profile!=='yard')streetRepairs(g,r,cell,style.repair)
}

// Sliding cars rub the same circles over and over. Red is tyre polish: bare wet
// asphalt through the packed snow in winter. In summer it is barely visible.
function paintCircles(g:CanvasRenderingContext2D,cell:Cell){
  for(const {p,parking} of cell.areas){
    if(!parking?.circles)continue
    // Roads drawn before end inside the lot. Their worn rims would lie across
    // the open sheet, and in winter snow piles up on them.
    path(g,p)
    g.fillStyle='#000000'
    g.fill()
    for(const {x,z,r,from,sweep} of parking.circles){
      // The front wheels cut inside the sliding rear ones.
      for(const [inset,width,ink] of [[.7,3.4,'#a000002e'],[0,.62,'#e00000c8'],[1.45,.42,'#d00000a0']] as const){
        g.beginPath()
        g.arc(x,z,r-inset,from,from+sweep)
        g.lineWidth=width
        g.strokeStyle=ink
        g.stroke()
      }
    }
  }
}

// Pages without roads can still meet a street page inside the near field.
// Share a neutral sample so both sides use identical ground and grass shading.
export const blankWear=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
blankWear.needsUpdate=true

// The page's RGB mask is already used by surface blending and its alpha by
// ambient light. This smaller map carries wheel wear, grit and finish tint.
const playPlots=(cell:Cell)=>cell.covers.filter(r=>r.play&&r.play[0].kind!=='rope')
// Distant pages carry no wear. Pages without roads or play plots share the blank sample.
export function wearKind(cell:Cell,lod:number){
  if(lod===2)return 'none'
  return !playPlots(cell).length&&!cell.areas.some(a=>asphaltSquare(a)||a.parking?.circles)&&!cell.roads.some(r=>!r.bridge&&!isRail(r))?'blank':'paint'
}
export function roadWear(w:World,cell:Cell,lod:number,walks?:ReturnType<typeof pavement>['walks']){
  const kind=wearKind(cell,lod)
  if(kind!=='paint')return kind==='blank'?blankWear:undefined
  const canvas=document.createElement('canvas')
  paintWear(w,cell,lod,canvas,walks)
  return wearTexture(canvas)
}
// The terrain worker paints the same map on an OffscreenCanvas. Its bitmap
// moves into a canvas without a copy, as the page's base mask does.
export function workerWear(cell:Cell,lod:number,bitmap?:ImageBitmap){
  const kind=wearKind(cell,lod)
  if(kind!=='paint'||!bitmap)return kind==='blank'?blankWear:undefined
  const canvas=document.createElement('canvas')
  canvas.width=bitmap.width;canvas.height=bitmap.height
  const target=canvas.getContext('bitmaprenderer')
  if(target)target.transferFromImageBitmap(bitmap)
  else{
    try{canvas.getContext('2d')!.drawImage(bitmap,0,0)}
    finally{bitmap.close()}
  }
  return wearTexture(canvas)
}
function wearTexture(canvas:HTMLCanvasElement){
  const texture=uploadOnce(new T.CanvasTexture(canvas))
  texture.anisotropy=Math.min(2,device.anisotropy)
  return texture
}
export function paintWear(w:World,cell:Cell,lod:number,canvas:HTMLCanvasElement|OffscreenCanvas,walks?:ReturnType<typeof pavement>['walks']){
  const plots=playPlots(cell)
  const density=lod===0?3:1
  canvas.width=canvas.height=(size+2)*density
  const g=canvas.getContext('2d',{alpha:false}) as CanvasRenderingContext2D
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
  for(const a of cell.areas)if(asphaltSquare(a))squareRepairs(g,a)
  // Carriageways own intersections with footpaths just as in the base mask.
  // A red sample over the blue ground channel identifies small grey
  // pavers. Vehicle ribbons overwrite it at crossings before rendering.
  paintShops(g,w,cell,lod,true)
  paintBands(g,stopWalks(w,cell),true)
  paintBands(g,walks??pavement(w,cell).walks,true)
  const plazas=plazaPaths(cell.areas)
  for(const drive of [false,true]){
    if(drive){
      paintSurfaces(g,cell,true)
      paintMemorialCourts(g,cell.i*size,cell.j*size,size,true)
    }
    const roads=cell.roads.filter(r=>!r.bridge&&!isRail(r)&&isDrive(r)===drive&&!r.footway)
    if(!drive&&plazas.length){
      outsidePlazas(g,plazas,cell.i*size,cell.j*size,size,()=>{
        for(const r of roads)draw(g,r,lod,true,cell)
        for(const r of roads)if(inferredWalk(r))draw(g,r,lod,false,cell)
      })
      for(const r of roads)if(!inferredWalk(r))draw(g,r,lod,false,cell)
    }else{
      for(const r of roads)draw(g,r,lod,true,cell)
      for(const r of roads)draw(g,r,lod,false,cell)
    }
    if(drive)paintCircles(g,cell)
    // Paint broken patches after overlapping carriageways at junctions.
    // Otherwise a later road can erase the mark while the wheel still hits it.
    if(drive&&lod===0)for(const r of roads){
      if(r.type==='service')paintMarks(g,yardMarks(r))
      const avenue=avenueWear(r)
      if(avenue)paintMarks(g,avenue.holes)
    }
  }
}
