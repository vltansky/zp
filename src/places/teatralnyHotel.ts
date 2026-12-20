import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Hotel Teatralnyi, Troitska 23 (1950s, by the Magar theatre). Four storeys
// over a granite socle; heights and the bay rhythm come from Commons photos
// (docs/places/teatralnyi-hotel.md), the U-shaped plan from OSM.
const id=129558894
const stucco=0xd6c6a5,trim=0xe4d9c0,granite=0x5f5a55,joint=0x3a3734,wood=0x6b3f24,
  rail=0x3c4448,glassDark=0x3b4650,lettering=0x6a5a3e
// The 56.8 m edge facing Troitska. Every other edge is a courtyard or side wall.
const front=new Set(['5339.28,4190.89','5295.28,4226.79'])
// The two 40 m wing sides along the cross streets, as unordered end pairs.
const flanks=new Set(['5314.2,4160.28|5339.28,4190.89','5269.4,4195.19|5295.28,4226.79'])
const pair=(a:Point,c:Point)=>[key(a),key(c)].sort().join('|')
const key=(p:Point)=>`${p[0]},${p[1]}`
// Floor sills above the datum: socle, ground, then three upper storeys.
const H={socle:1.6,ground:6,floors:[6,9.7,13.3],frieze:16.7,cornice:17.6}
const bays=13,centre=[5,6,7]

function window(f:Face,x:number,y:number,w:number,h:number,idx:number,lod:number){
  f.pane(x,y,w,h,.02,idx,0xdfe2df)
  if(lod===2)return
  f.box(x,y-.2,w+.35,.2,.18,.24,trim)
  f.box(x,y+h+.05,w+.25,.22,.14,.18,trim)
}

function balustrade(f:Face,x:number,y:number,w:number,depth:number,lod:number){
  // Apron under the arched ground windows and the upper balconies.
  f.box(x,y+.78,w,.12,depth,depth,trim,true)
  f.box(x,y-.12,w,.12,depth,depth,trim,true)
  if(lod>0){f.box(x,y,w,.78,depth-.08,.12,trim);return}
  for(let s=-w/2+.15;s<=w/2-.1;s+=.24)f.box(x+s,y,.1,.78,depth-.06,.1,trim)
}

function groundArch(f:Face,x:number,gy:number,i:number,lod:number){
  // Ground floor: arched niche with a balustered apron and a keystone.
  f.pane(x,gy+.9,1.45,2.3,.02,i%6,0xdfe2df)
  if(lod<2){
    f.panel(x,gy+.9,2.1,3.35,.01,0xcdbc99)
    for(const s of [-1,1])f.box(x+s*.95,gy+.9,.22,2.7,.14,.14,trim)
    const steps=lod?3:6
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps,half=1.07*Math.sqrt(1-t*t)
      for(const s of [-1,1])f.box(x+s*(half-.08),gy+3.6+k*1.07/steps,.18,1.07/steps,.14,.14,trim)
    }
    if(lod===0)f.box(x,gy+4.55,.5,.42,.2,.2,trim)
  }
  balustrade(f,x,gy,1.9,.28,lod)
}

function socle(f:Face,y:number,bottom:number,n:number,lod:number){
  // Rough-faced granite socle with horizontal joints and basement lights.
  const w=f.length
  f.panel(w/2,bottom,w,y+H.socle-bottom,0,granite,f.batches.basement,1.2)
  f.box(w/2,y+H.socle-.18,w+.1,.18,.2,.25,trim)
  if(lod===2)return
  for(let k=y+.45;k<y+H.socle;k+=.55)f.box(w/2,k,w,.05,.02,.05,joint)
  for(let i=0;i<n;i++)if(y-bottom>.5)f.panel(w*(i+.5)/n,Math.max(bottom,y-.6)+.1,1.1,.9,.03,0x2a2d30)
}

function frontWall(f:Face,y:number,bottom:number,lod:number){
  const w=f.length,bay=w/bays,b=f.batches
  socle(f,y,bottom,bays,lod)
  f.panel(w/2,y+H.socle,w,H.cornice-H.socle,0,stucco,b.stucco,2.4)
  for(let i=0;i<bays;i++){
    const x=bay*(i+.5),mid=centre.includes(i)
    if(mid)continue
    const gy=y+H.socle+.2
    groundArch(f,x,gy,i,lod)
    for(const [n,fy] of H.floors.entries())window(f,x,y+fy+.6,1.5,2.15,(i+n*3)%12,lod)
    // Balconies on the two outer bays of each wing, second and third storeys.
    if(i<2||i>=bays-2)for(const fy of H.floors.slice(0,2)){
      f.box(x,y+fy+.45,2.2,.16,1,1,trim,true)
      if(lod<2)balustrade(f,x,y+fy+.62,2.2,1,lod)
    }
  }
  // Central risalit: projecting bay with pilasters, lettering and the
  // arched entrance window over a timber door and canopy.
  const l=bay*centre[0],r=bay*(centre.at(-1)!+1),cx=(l+r)/2,cw=r-l
  f.box(cx,y+H.socle,cw,H.cornice-H.socle,.35,.35,stucco)
  for(const x of [l,l+bay,r-bay,r])f.box(x,y+H.socle,.75,H.frieze-H.socle,.6,.25,trim)
  for(const i of centre){
    const x=bay*(i+.5)
    for(const [n,fy] of H.floors.entries())f.pane(x,y+fy+.6,1.6,2.25,.37,(i+n)%12,0xdfe2df)
    if(lod<2)f.box(x,y+H.floors[1]-.15,2.4,.7,.4,.05,trim)
    if(i!==6){
      f.pane(x,y+H.socle+1.5,1.5,2.4,.37,i,0xdfe2df)
      continue
    }
    // Double timber door with glazed leaves, flush in the risalit.
    f.panel(x,y,2.5,3.4,.36,wood)
    if(lod<2)for(const s of [-.55,.55])f.pane(x+s,y+1.1,.75,1.9,.37,3,0x8a6a4a)
    if(lod<2)f.box(x,y+3.3,2.9,.3,1.6,1.6,lettering,true)
    const ay=y+3.9,steps=lod===2?3:lod?6:10
    f.pane(x,ay,2.8,.9,.37,2,0xdfe2df)
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps
      f.panel(x,ay+.9+k*1.4/steps,2.8*Math.sqrt(1-t*t),1.4/steps,.37,glassDark)
    }
  }
  f.box(cx,y+H.ground-.45,cw-.2,.45,.4,.05,trim)
  if(lod<2){
    // Bronze letters spread over the three bays, as on hotel-00.
    for(const [j,word] of ['ГОТЕЛЬ','ТЕАТРАЛЬНИЙ','HOTEL'].entries())
      f.text(word,bay*(centre[j]+.5),y+H.ground-.42,.4,.43,lettering)
    // Socle steps up to the door.
    for(let k=0;k<4;k++)f.box(cx,y-.6+k*.15,4.6-k*.4,.15,2.2-k*.4,2.2-k*.4,granite,true)
  }
  cornice(f,y,lod)
}

function cornice(f:Face,y:number,lod:number){
  const w=f.length
  f.box(w/2,y+H.frieze,w+.1,H.cornice-H.frieze,.2,.25,trim)
  if(lod===0)for(let x=.3;x<w;x+=.45)f.box(x,y+H.cornice-.25,.2,.22,.55,.35,trim)
  f.box(w/2,y+H.cornice-.05,w+1,.4,.85,.95,trim)
  // Low steel railing along the roof edge.
  if(lod===2)return
  f.box(w/2,y+H.cornice+1.05,w,.05,.1,.05,rail)
  for(let x=.2;x<w;x+=2)f.box(x,y+H.cornice+.35,.05,.7,.1,.05,rail)
}

// Street sides repeat the front's arched ground floor and carry balconies on
// alternate bays (hotel-04); courtyard walls stay plain.
function sideWall(f:Face,y:number,bottom:number,street:boolean,lod:number){
  const w=f.length,b=f.batches,n=Math.max(1,Math.floor(w/(street?4.3:4)))
  socle(f,y,bottom,street?n:0,lod)
  f.panel(w/2,y+H.socle,w,H.cornice-H.socle,0,stucco,b.stucco,2.4)
  if(street&&lod<2)f.box(w/2,y+H.floors[1]-.1,w,.3,.12,.15,trim)
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    if(street)groundArch(f,x,y+H.socle+.2,i,lod)
    else window(f,x,y+H.socle+1.5,1.4,2.1,i%12,lod)
    for(const [k,fy] of H.floors.entries()){
      window(f,x,y+fy+.6,1.4,2.1,(i+k*5)%12,lod)
      if(!street||lod===2||(i+k)%2===0||i===0||i===n-1)continue
      f.box(x,y+fy+.45,2,.16,.9,.9,trim,true)
      balustrade(f,x,y+fy+.62,2,.9,lod)
    }
  }
  if(street)cornice(f,y,lod)
  else{
    f.box(w/2,y+H.frieze,w,H.cornice-H.frieze,.15,.2,trim)
    f.box(w/2,y+H.cornice-.05,w+.6,.35,.6,.7,trim)
  }
}

export const place:Place={name:'teatralnyi-hotel',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],f=new Face(a,c,b)
    if(front.has(key(a))&&front.has(key(c)))frontWall(f,y,bottom,lod)
    else sideWall(f,y,bottom,flanks.has(pair(a,c)),lod)
  }
  cap(b,ring,y+H.cornice+.35,0x6f6c66)
  return true
}}]]}
