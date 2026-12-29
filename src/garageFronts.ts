import {markFront} from './damageFronts.ts'
import type {Point,Elevation,Building} from './types.ts'
import type {Face} from './masonry.ts'
import {hash,pick} from './buildingStyle.ts'
import {sheet} from './cladding.ts'

type Obstacle=(x:number,z:number,r:number)=>boolean
const paints=[0x676a57,0x586962,0x805047,0x64727a,0x625855,0x536257,
  0x486065,0x415467,0x8c887b,0x754941,0x594a41,0x728578,0x71715e,0x515761,
  0x375c56,0x4f6579,0x797d78,0x876950,0x6e3531,0x58757c,0x667258,0x727986,
  0x595456,0x808f92,0x545850,0x6d5148]

// Clockwise building rings put the approach on the left. A single box
// opens on its narrow end, a shared strip along its long side.
export function garageFronts(ring:Point[],blocked?:Obstacle){
  const sides=ring.map(([x,z],i)=>{
    const [a,b]=ring[(i+1)%ring.length],length=Math.hypot(a-x,b-z)
    const u=(a-x)/length,v=(b-z)/length
    const depth=Math.max(...ring.map(([px,pz])=>(px-x)*v-(pz-z)*u))
    const score=[1.45,3,5,7].filter(d=>!blocked?.((x+a)/2-v*d,(z+b)/2+u*d,.82)).length
    return {i,length,depth,score,u,v}
  })
  const row=sides.some(s=>s.length>=9)
  // Steel boxes are mapped from 2.1 m wide; their end still takes a door.
  // A ring deeper than its longest straight side (an L or a bent row) opens
  // on that side, so every mapped garage shows at least one door.
  const open=sides.filter(s=>s.score&&s.length>=2&&s.depth>=3)
  let candidates=open.filter(s=>row?s.length>=Math.max(8,s.depth*.95):s.length<=s.depth*1.1)
  if(!candidates.length&&row)candidates=open.filter(s=>s.length>=8)
  // A deep single bay between parallel garages may have no exposed long wall.
  // Prefer an accessible end over placing doors against either neighbour.
  if(!candidates.length&&row)candidates=open.filter(s=>s.length<s.depth)
  candidates.sort((a,b)=>b.score-a.score||b.length-a.length)
  const front=candidates[0],indices=new Set<number>()
  if(front){
    indices.add(front.i)
    if(row&&front.depth>=10){
      const back=candidates.find(s=>s.u*front.u+s.v*front.v<-.94)
      if(back)indices.add(back.i)
    }
  }
  return indices
}

// Keep the finish consistent around corners. Individual owners repaint the
// leaves independently, while a whole row shares its masonry and coping.
export function metalBox(b:Building){
  return b.material==='metal'||b.material==='steel'||(!b.material&&b.type==='garage'&&hash(b.id+51)<.8)
}

export function garageWall(f:Face,b:Building,bottom:number,top:number,lod:number,front:boolean){
  const id=b.id,w=f.length,metal=metalBox(b)
  const brick=!metal&&(b.material==='brick'||!b.material&&hash(id+267)<.7)
  const wall=metal?pick(paints,id+6):brick?pick([0xc3bba6,0xb6ad99,0xcac6b9,0xa88169],id)
    :pick([0xb1a992,0xaba89d,0x96948a,0xc1b59c],id)
  const skin=metal?f.batches.steel:brick?f.batches.brick:f.batches.stucco
  f.panel(w/2,bottom,w,top-bottom,0,wall,skin,metal?1.8:3.64)
  if(lod===2)return
  f.box(w/2,top-.095,w+.055,.1,.075,.1,metal?0x453e39:0x605c55)
  if(lod)return
  if(metal&&!front){
    const count=Math.ceil(w/1.25)
    for(let i=0;i<count;i++)f.box(.025+i*w/count,top-2.52,.046,2.49,.033,.04,0x49453e)
    f.panel(w/2,top-2.5,w,.17,.012,0x704e39)
  }else if(!metal&&w>1.5){
    f.patina(w/2,top-1.6,w,1.5,.012,id%4)
    if(!front&&w>5){
      for(let i=0;i<Math.floor(w/3.4);i++){
        const u=1.65+i*3.4
        f.panel(u,top-.56,.38,.21,.025,0x34302d)
        for(let j=0;j<3;j++)f.panel(u,top-.53+.06*j,.38,.026,.035,0x756c60)
      }
    }
  }
}

export function garageDoors(f:Face,id:number,top:number,height:Elevation,lod:number,blocked?:Obstacle){
  const n=f.length>=8?Math.round(f.length/3.35):1,step=f.length/n
  for(let i=0;i<n;i++){
    const u=(i+.5)*step,x=f.x+u*f.u,z=f.z+u*f.v
    if(blocked?.(x-1.55*f.v,z+1.55*f.u,1.02))continue
    const seed=id+17*i+Math.round(f.x)*113+Math.round(f.z)*19,paint=pick(paints,seed)
    const w=Math.min(step-.23,2.63+hash(seed+3)*.25)
    const y=height(x,z)-.04,h=Math.min(2.11+hash(seed+5)*.19,top-y-.15)
    if(h<1.83)continue
    if(lod===2){
      f.panel(u,y,w,h,.07,paint)
      continue
    }
    markFront(f,'gate',u,y,w,h,.15)
    f.box(u,y,w+.13,h+.07,.064,.08,0x343535)
    const corrugated=hash(seed+11)<.23
    const wicket=!corrugated&&w>2.3&&hash(seed+8)<.31
    for(const s of [-1,1]){
      const a=u+s*w*.25
      const tint=s>0&&hash(seed+71)<.09?pick(paints,seed+9):paint
      if(!lod&&corrugated)sheet(f,a,y,w*.5-.029,h,.071,tint,.126)
      else f.panel(a,y,w*.5-.029,h,.071,tint,f.batches?.steel,1.72)
      if(lod)continue
      f.panel(a,y,w*.5-.03,.06+hash(seed+2)*.11,.075,0x714f3e)
      for(let j=0;j<5;j++){
        const t=hash(seed+j*31+s)
        f.panel(a+(j-2)*w*.083,y+.07,.032+t*.07,.017+t*t*.19,.077,0x76523e)
      }
      for(const v of [.33,h-.45])f.box(u+s*w*.49,y+v,.068,.18,.103,.052,0x48433c)
      f.box(u+s*.047,y+.92,.079,.14,.099,.055,0x443f37)
      if(s>0&&wicket){
        f.panel(a,y+.12,.9,1.85,.082,0x363636)
        f.panel(a,y+.15,.84,1.79,.085,tint,f.batches.steel,1.72)
        f.box(a-.31,y+.94,.12,.035,.139,.055,0x302f2e)
      }else if(!corrugated&&hash(seed+15)<.34){
        for(const v of [.33,h-.32])f.box(a,y+v,w*.46,.045,.097,.027,0x514b44)
      }
    }
    if(lod)continue
    if(top-y-h>.22)f.box(u,y+h+.08,w+.23,.052,.19+hash(seed+13)*.21,.47,0x514c45)
    f.box(u,y+.85,.102,.12,.142,.055,0x1f2424)
    if(hash(seed+6)<.52)f.text(String(1+i+Math.floor(hash(id+23)*61)),u-w*.28,y+h-.44,.19,.105,0xd6cdb6)
    if(!wicket)for(let j=0;j<4;j++)f.panel(u+w*.32,y+h-.24+j*.043,.29,.024,.081,0x292b29)
    // Sloped concrete apron follows the lane grade at both outer corners.
    const run=.8+hash(seed+33)*.65,r=w/2+.04
    const lip=(s:number)=>height(x+s*r*f.u-run*f.v,z+s*r*f.v+run*f.u)+.032
    f.poly([u-r,lip(-1),run],[u+r,lip(1),run],[u+r,y+.09,.08],[u-r,y+.09,.08],0x948e82)
  }
}

// One collision outline per surveyed roof. Only its render shells step down
// the hill, on bay boundaries, so seams never cut through a gate.
export function garageSections(b:Building,height:Elevation):Building[]{
  if(!b.garageEdges||b.type!=='garages')return [b]
  const edge=b.garageEdges[0],ring=b.p
  const [a,c,d,e]=[0,1,2,3].map(i=>ring[(edge+i)%4])
  const length=Math.hypot(c[0]-a[0],c[1]-a[1])
  if(length<10)return [b]
  const blend=(u:Point,v:Point,t:number):Point=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t]
  const count=Math.round(length/3.35)
  const levels=Array.from({length:count+1},(_,i)=>height(...blend(a,c,i/count)))
  if(Math.max(...levels)-Math.min(...levels)<1)return [b]
  const sections:Building[]=[]
  for(let start=0;start<count;){
    let stop=start+1
    while(stop<count&&stop-start<4&&Math.abs(levels[stop+1]-levels[start])<.85)stop++
    const l=start/count,r=stop/count
    sections.push({...b,garageEdges:b.garageEdges.length===2?[0,2]:[0],
      p:[blend(a,c,l),blend(a,c,r),blend(e,d,r),blend(e,d,l)]})
    start=stop
  }
  return sections
}

export function garageTop(b:Building,height:Elevation,averageTop:number){
  if(!b.garageEdges)return averageTop
  // On cross-slopes the uphill gate still needs full vehicle headroom.
  for(const i of b.garageEdges){
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%4]
    averageTop=Math.max(averageTop,height((x+a)/2,(z+c)/2)+2.48)
  }
  return averageTop
}

export function garageBays(b:Building,ring:Point[],blocked?:Obstacle){
  if(!b.garageEdges)return garageFronts(ring,blocked)
  if(b.type==='garage'&&blocked){
    const clear=(i:number)=>{
      const [x,z]=ring[i],[a,c]=ring[(i+1)%4],w=Math.hypot(a-x,c-z)
      return [1.55,3.25].every(d=>!blocked((x+a)/2-d*(c-z)/w,(z+c)/2+d*(a-x)/w,1.02))
    }
    const i=b.garageEdges[0]
    if(!clear(i)){
      // Some small roofs cover adjacent boxes opening on the longer side.
      const opposite=(i+2)%4
      if(clear(opposite))return new Set([opposite])
      const [x,z]=ring[i],[a,c]=ring[(i+1)%4]
      if(Math.hypot(a-x,c-z)>=3.75){
        const side=[(i+1)%4,(i+3)%4].find(clear)
        if(side!==undefined)return new Set([side])
      }
    }
  }
  return new Set(b.garageEdges)
}
