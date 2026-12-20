import {equipment,paintRecreation} from './labourRecreationPlan.ts'
import {playClearing,playSites,playTrees} from './labourParkMemory.ts'
import {artFrames,upperCourt,roundGarden,gardenRadius} from './labourParkPlan.ts'
import {distance,inArea,random,key,nearest,size,type Cell,type World} from './geography.ts'
import {gardenCenter,insideGardenBed} from './civicGardenPlan.ts'
import {decodeCrowns} from './treeSurvey.ts'
import {parkWalks} from './parkWalks.ts'
import {streetFittings} from './streetFittings.ts'
import {inBed} from './plantingPlan.ts'
import {onPaving,pavement} from './pavement.ts'
import type {Point} from './types.ts'

const cache=new WeakMap<Cell,Point[]>()
const excluded=new Set(['pitch','water','sand','parking','playground','square'])

// A plaza and a park can share the same polygon. Restore individual
// survey peaks only, keeping furniture and the central paths intact.
export function parkPockets(w:World,c:Cell){
  const saved=cache.get(c)
  if(saved)return saved
  const points:Point[]=[]
  cache.set(c,points)
  if(!c.crowns||!c.areas.some(a=>a.type==='park')||!c.areas.some(a=>a.type==='pedestrian'))return points
  const {walks,margins}=pavement(w,c)
  for(const [x,z,h] of decodeCrowns(c.i,c.j,c.crowns)){
    if(h<6||insideGardenBed(x,z)||inBed(c.areas,x,z))continue
    if(!c.areas.some(a=>a.type==='park'&&inArea(x,z,a)))continue
    if(!c.areas.some(a=>a.type==='pedestrian'&&!a.use&&inArea(x,z,a)))continue
    if(c.areas.some(a=>excluded.has(a.type)&&inArea(x,z,a)))continue
    if(w.wall(x,z,h*.22)||w.wet(x,z)||onPaving(walks,x,z)||onPaving(margins,x,z))continue
    const p:Point=[x,z]
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<=e.r.w/2+1.25))continue
    if(c.walks.some(o=>o.to&&distance(p,nearest(x,z,o.p,o.to))<2.2))continue
    if(c.items.some(o=>distance(o.p,p)<3.5)||c.covers.some(o=>distance(o.p[0],p)<4))continue
    if(parkWalks(w,c).some(f=>Math.hypot(f.x-x,f.z-z)<3))continue
    if(streetFittings(w,c).some(f=>Math.hypot(f.x-x,f.z-z)<3))continue
    points.push(p)
  }
  return points
}

// Only the park around the ring has continuous lawns confirmed in the
// aerial. Other shared surfaces keep isolated planting pockets.
export function unionLawns(c:Cell){
  return c.areas.find(a=>a.type==='park'&&inArea(...gardenCenter,a))
}

// Paint wear into the material channels, then use coverage alone for
// contact occlusion. Kept on the terrain so it follows the slope at all LODs.
function playSoil(g:CanvasRenderingContext2D){
  const rnd=random(2010)
  const {tracks:[tx,tz],swings:[sx,sz],tower:[hx,hz],roundabout:[rx,rz]}=playSites
  g.save()
  g.beginPath()
  g.moveTo(...playClearing[0])
  for(const p of playClearing.slice(1))g.lineTo(...p)
  g.closePath()
  g.lineJoin='round'
  g.strokeStyle='#60000045'
  for(const width of [1.7,.95,.46]){
    g.lineWidth=width
    g.stroke()
  }
  g.fillStyle='#350613'
  g.fill()
  const spot=(x:number,z:number,w:number,d:number,ink:string)=>{
    g.save()
    g.translate(x,z)
    g.scale(w,d)
    const fade=g.createRadialGradient(0,0,.22,0,0,1)
    fade.addColorStop(0,ink)
    fade.addColorStop(1,ink.slice(0,7)+'00')
    g.fillStyle=fade
    g.fillRect(-1,-1,2,2)
    g.restore()
  }
  for(const [x,z] of Object.values(playSites))spot(x,z,3,3,'#100029')
  for(const side of [-1,1]){
    spot(sx+side*.79,sz,.52,1.69,'#030046')
    spot(tx,tz+side*1.44,1.04,1.4,'#080035')
  }
  spot(hx,hz+2,.98,1.19,'#080035')
  for(const [x,z] of playClearing)for(let i=0;i<14;i++){
    spot(x+1.7*rnd()-.85,z+1.7*rnd()-.85,.13+rnd()*.58,.13+rnd()*.44,'#90000088')
  }
  g.globalCompositeOperation='destination-out'
  for(const [x,z] of playTrees){
    spot(x,z,4.5,4.3,'#00000053')
    for(let i=0;i<68;i++){
      const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*4.2
      spot(x+r*Math.cos(a),z+r*Math.sin(a),.45+rnd(),.32+rnd()*.63,'#00000038')
    }
  }
  spot(tx,tz,1.65,2.1,'#000000c0')
  spot(rx,rz,1.84,1.84,'#000000a8')
  spot(hx,hz,1.68,1.7,'#0000009c')
  spot(hx,hz+1.19,.95,1.43,'#00000089')
  for(const side of [-1,1]){
    spot(tx+side*.68,tz,.42,1.48,'#000000db')
    spot(sx+side*.79,sz,.63,.72,'#00000068')
    for(const end of [-1,1]){
      spot(sx+side*1.69,sz+end*.88,.32,.32,'#000000c5')
      spot(hx+side*.52,hz+end*.52,.32,.32,'#000000c5')
    }
  }
  g.restore()
}

// Paint after road strokes so even the feet of the frames on the tiled walk
// leave contact shadows. These are soft occlusion, not directional sunlight.
export function parkContacts(g:CanvasRenderingContext2D,c:Cell){
  if(c.i<3||c.i>4||c.j<1||c.j>6)return
  g.save()
  g.globalCompositeOperation='destination-out'
  const shade=(x:number,z:number,w:number,d:number,alpha:number)=>{
    if(Math.abs(x-(c.i+.5)*size)>size/2+w+1||Math.abs(z-(c.j+.5)*size)>size/2+d+1)return
    g.save();g.translate(x,z);g.scale(w,d)
    const fade=g.createRadialGradient(0,0,.15,0,0,1)
    fade.addColorStop(0,'rgba(0,0,0,'+alpha+')')
    fade.addColorStop(1,'#00000000')
    g.fillStyle=fade;g.fillRect(-1,-1,2,2)
    g.restore()
  }
  for(const [x,z] of artFrames){
    shade(x,z,.52,1.39,.53)
    for(const d of [-1,1])shade(x+.055*d,z+d*.87,.37,.25,.86)
    shade(x+1.35,z,1.1,2.22,.75)
  }
  for(const [kind,x,z,w,d] of equipment){
    shade(x,z,w*.81+.27,d*.81+.27,.69)
    if(kind==='butterflies'){
      for(const u of [-1.9,0,1.9])for(const v of [-.82,.82])shade(x+u,z+v,.35,.38,.85)
      for(const u of [-.95,.95])shade(x+u,z,.78,1.6,.55)
    }
    if(kind==='fort')for(const u of [-2,2])shade(x+u,z,1.65,1.75,.84)
    if(kind==='bench')for(const u of [-.82,.82])shade(x,z+u,.57,.34,.91)
  }
  g.restore()
}

// The generic court fill runs after the plaza masks. Restore the park soil
// after that fill but before the roads so that worn patches survive.
export function paintParkSoil(g:CanvasRenderingContext2D,c:Cell){
  if(c.i>=3&&c.i<=4&&c.j>=1&&c.j<=6)paintRecreation(g,c.areas)
  if(c.areas.some(a=>a.p===playClearing))playSoil(g)
}

export function paintParkPaving(g:CanvasRenderingContext2D,w:World,c:Cell){
  if(!c.areas.some(a=>a.type==='pedestrian'))return
  const park=unionLawns(c)
  g.save()
  g.fillStyle='#d10000'
  if(park){
    g.beginPath()
    for(const ring of [park.p,...park.holes??[]]){
      g.moveTo(...ring[0])
      for(const p of ring.slice(1))g.lineTo(...p)
      g.closePath()
    }
    g.clip('evenodd')
    g.fill('evenodd')
    // The radial walks have no surface tag. Restore them inside this
    // mask before the general plaza pass hides inferred routing lines.
    g.lineJoin=g.lineCap='round'
    for(const edge of [true,false]){
      const pad=edge?.34:0
      g.strokeStyle=g.fillStyle=edge?'#00009d':'#0000df'
      g.beginPath()
      g.arc(...gardenCenter,19.55+pad/2,0,Math.PI*2)
      g.fill()
      for(const r of c.roads){
        if(r.type!=='footway'||r.bridge)continue
        g.beginPath()
        g.moveTo(...r.p[0])
        for(const p of r.p.slice(1))g.lineTo(...p)
        g.lineWidth=Math.max(r.w,3.28)+pad
        g.stroke()
      }
    }
  }else{
    // Draw neighbours in the one-metre texture gutter as well. The
    // collision centre is owned by a single page even at tile seams.
    for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
      const owner=w.cells.get(key(i,j))
      if(!owner)continue
      for(const [x,z] of parkPockets(w,owner)){
        if(Math.abs(x-(c.i+.5)*size)>size/2+3||Math.abs(z-(c.j+.5)*size)>size/2+3)continue
        g.beginPath()
        g.arc(x,z,1.35,0,Math.PI*2)
        g.fill()
      }
    }
  }
  g.restore()
}

// Paint the bands after the road strokes so the asphalt does not split
// the tiled promenade. Check the owner geometrically on worker copies.
export function paintUpperCourt(g:CanvasRenderingContext2D,c:Cell){
  if(c.i!==3||c.j<0||c.j>2)return
  g.save()
  if(c.areas.some(a=>a.p[0][0]===upperCourt[0][0]&&a.p[0][1]===upperCourt[0][1])){
    g.beginPath()
    g.moveTo(...upperCourt[0])
    for(const p of upperCourt.slice(1))g.lineTo(...p)
    g.closePath()
    g.moveTo(roundGarden[0]+gardenRadius,roundGarden[1])
    g.arc(...roundGarden,gardenRadius,0,2*Math.PI)
    g.clip('evenodd')
    g.fillStyle='#0000e9'
    g.fillRect(440,116,74,256)
    g.strokeStyle='#0048b7'
    g.lineWidth=.36
    // Red brick borders around square fields of pale block paving.
    for(const x of [490.9,496.65,500.55,506.3]){
      g.beginPath();g.moveTo(x,221);g.lineTo(x,347);g.stroke()
    }
    for(let z=221;z<348;z+=5.75){
      g.beginPath();g.moveTo(490.9,z);g.lineTo(506.3,z);g.stroke()
    }
    // Concentric bands seen at the end of the promenade. Grade stays continuous.
    g.save()
    for(const r of [18,21,24,27]){
      g.beginPath();g.arc(502,380,r,Math.PI*1.28,Math.PI*1.72)
      g.strokeStyle='#0048b7';g.lineWidth=.72;g.stroke()
      g.strokeStyle='#0000fc';g.lineWidth=.16;g.stroke()
    }
    g.restore()
    g.translate(494.66,143.38)
    g.rotate(-.063)
    for(let z=33;z<77;z+=5.5)for(let i=-1;i<=1;i++){
      const x=i*5.5-2.75
      g.strokeRect(x,z,5.5,5.5)
      g.fillStyle='#003eb9'
      g.fillRect(x+2.32,z+2.32,.86,.86)
    }
  }
  g.restore()
}
