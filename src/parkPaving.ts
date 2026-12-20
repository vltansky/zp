import {upperCourt,roundGarden,gardenRadius} from './labourParkPlan.ts'
import {distance,inArea,key,nearest,size,type Cell,type World} from './geography.ts'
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
    g.translate(494.66,143.38)
    g.rotate(-.063)
    for(let z=33;z<77;z+=5.5)for(let i=-1;i<=1;i++)g.strokeRect(i*5.5-2.75,z,5.5,5.5)
  }
  g.restore()
}
