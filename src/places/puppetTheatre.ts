import {Face,hash,type Batches} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Regional puppet theatre, Universytetska 60: the former city Palace of
// Pioneers (theatre moved in 1986). A peach portico block with two pairs of
// Ionic columns in antis and a pediment fronts a long hall; two-storey brick
// wings close the H plan. Heights are read from the 2019 Commons photo
// (docs/places/puppet-theatre.md); the plan is the OSM footprint.
const id=60905832
type Lod=0|1|2
const peach=0xf0c9a2,white=0xf1ece2,tile=0xc99c8c,wing=0x8b8478,roof=0x6b6660,frame=0xf4f2ec,letter=0x34418f
// Datum-relative levels.
const H={plinth:1,wing:8.6,architrave:10.4,frieze:10.9,cornice:11.7,eave:12.3,ridge:17.4}
const key=(p:Point)=>`${p[0].toFixed(1)},${p[1].toFixed(1)}`
// Undirected edges, so ring orientation cannot change the classification.
const edge=(a:Point,c:Point)=>[key(a),key(c)].sort().join('|')
const front=edge([5458.48,3677.68],[5443.56,3659.03]) // portico towards the square
const cheeks=new Set([edge([5463.77,3673.47],[5458.48,3677.68]),edge([5443.56,3659.03],[5448.93,3654.75])])
// Middle of the hall's back wall: the portico block runs straight back to it.
const back:Point=[5498.74,3629.59]

function column(b:Batches,p:Point,base:number,high:number,r:number,sides:number,c:number){
  for(let i=0;i<sides;i++){
    const at=(a:number):Point=>[p[0]+r*Math.cos(a),p[1]-r*Math.sin(a)]
    const f=new Face(at(i*2*Math.PI/sides),at((i+1)*2*Math.PI/sides),b)
    f.poly([0,base,0],[f.length,base,0],[f.length,high,0],[0,high,0],c,.62)
  }
}

// Inward offsets are negative d, as in Face.box.
const toWorld=(f:Face,x:number,d:number):Point=>[f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u]

function wingFace(f:Face,y:number,bottom:number,lod:Lod,i:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.plinth-bottom,0,0x77726b,b.basement,1.4)
  f.panel(w/2,y+H.plinth,w,H.wing-H.plinth,0,wing,b.brick,2.4)
  f.box(w/2,y+H.wing-.35,w+.2,.35,.25,.3,0x9b958a)
  if(w<3)return
  const n=Math.max(1,Math.round((w-1.4)/3.6))
  for(let k=0;k<n;k++){
    const x=.7+(k+.5)*(w-1.4)/n
    for(const [j,sill] of [[0,1.5],[1,5.1]] as const){
      f.roomWindow(x,y+sill,2,2.3,.02,(i*5+k*2+j)%12)
      if(lod===2)continue
      f.box(x,y+sill-.1,2.3,.1,.12,.16,0xb7b1a6)
      if(lod===0)for(const s of [-1/3,1/3])f.box(x+s*2,y+sill,.06,2.3,.04,.05,frame)
    }
  }
}

function cheekFace(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.plinth-bottom,0,tile,b.basement,1)
  f.panel(w/2,y+H.plinth,w,H.wing-H.plinth,0,peach,b.stucco,2.4)
  if(lod<2)f.box(w/2,y+H.plinth-.1,w,.12,.12,.12,white)
}

function capital(f:Face,x:number,y:number,w:number,d:number,lod:Lod){
  f.box(x,y,w+.2,.25,d+.12,w*.8,white)
  if(lod===0)for(const s of [-1,1])f.box(x+s*(w/2+.02),y-.3,.22,.36,d+.06,.3,white)
}

// The portico front: corner pylons, three glazed bays between two pairs of
// free columns, the lettered frieze and the pediment with a blank panel.
function portico(f:Face,y:number,bottom:number,lod:Lod){
  const w=f.length,b=f.batches,pylon=4.2,span=w-2*pylon
  f.panel(w/2,bottom,w,y+H.plinth-bottom,0,tile,b.basement,1)
  f.panel(w/2,y+H.plinth,w,H.architrave-H.plinth,0,peach,b.stucco,2.4)
  for(const x of [pylon/2,w-pylon/2]){
    f.box(x,y+H.plinth,pylon,H.architrave-H.plinth,.7,.7,peach)
    if(lod<2)capital(f,x+(x<w/2?pylon/2-.35:-pylon/2+.35),y+H.architrave-.25,.7,.7,lod)
  }
  // Glazing: two storeys in the side bays, door and a tall light in the middle.
  const bay=span/3,mid=w/2
  for(const s of [-1,1]){
    const x=mid+s*bay
    f.pane(x,y+H.plinth+.6,bay-1.6,3,.02,3,0xdfe6e8)
    f.pane(x,y+5.1,bay-1.6,4.4,.02,5,0xdfe6e8)
    if(lod===2)continue
    f.box(x,y+H.plinth+3.6,bay-1.4,.9,.05,.06,frame)
    if(lod===0)for(const k of [-1,0,1])f.box(x+k*(bay-1.6)/3,y+H.plinth+.6,.07,8.6,.04,.05,frame)
  }
  f.pane(mid,y+5.1,bay-2,3.4,.02,7,0xdfe6e8)
  f.box(mid,y+H.plinth,2.6,2.8,.04,.03,0x5b6066)
  f.pane(mid,y+H.plinth+.05,2.3,2.7,.05,2,0xcfd8da)
  if(lod<2){
    f.box(mid,y+H.plinth+3.6,bay-1.6,.9,.05,.06,frame)
    if(lod===0)for(const k of [-1,1])f.box(mid+k*(bay-2)/3,y+5.1,.07,3.4,.04,.05,frame)
  }
  // Columns stand in line with the pylon fronts.
  const r=.45,sides=lod===2?6:12,top=y+H.architrave-.25
  for(const s of [-1,1])for(const t of [-.55,.55]){
    const x=mid+s*bay/2+t
    column(b,toWorld(f,x,.25),y+H.plinth,top,r,sides,white)
    if(lod<2)capital(f,x,top,1,.72,lod)
  }
  // Entablature: architrave, frieze with the name, dentil cornice.
  f.box(w/2,y+H.architrave,w+.3,H.frieze-H.architrave,.85,.85,white)
  f.box(w/2,y+H.frieze,w+.3,H.cornice-H.frieze,.8,.8,peach)
  f.box(w/2,y+H.cornice,w+.8,H.eave-H.cornice,1.15,1.15,white)
  if(lod===0)for(let x=.4;x<w;x+=.5)f.box(x,y+H.cornice-.14,.2,.14,1.02,.2,white)
  for(const [text,x] of [['ОБЛАСНИЙ',pylon+bay*.5],['ТЕАТР',mid],['ЛЯЛЬОК',w-pylon-bay*.5]] as const)
    f.text(text,x,y+H.frieze+.12,.58,.82,letter)
  pediment(f,y,lod)
}

// A band rising from (x0,y0) to (x1,y1), x0<x1, with front, top and soffit.
function rake(f:Face,x0:number,y0:number,x1:number,y1:number,h:number,d:number,t:number){
  const k=d-t
  f.poly([x0,y0,d],[x1,y1,d],[x1,y1+h,d],[x0,y0+h,d],white)
  f.poly([x0,y0+h,d],[x1,y1+h,d],[x1,y1+h,k],[x0,y0+h,k],white)
  f.poly([x0,y0,k],[x1,y1,k],[x1,y1,d],[x0,y0,d],white,.55)
}

function pediment(f:Face,y:number,lod:Lod){
  const w=f.length,base=y+H.eave,peak=y+H.ridge,d=.6
  // Tympanum, then the two raking cornices as sloped bands.
  f.poly([0,base,d],[w,base,d],[w/2,peak,d],[w/2,peak,d],peach)
  rake(f,-.4,base-.15,w/2,peak-.15,.6,1.15,.6)
  rake(f,w/2,peak-.15,w+.4,base-.15,.6,1.15,.6)
  if(lod<2){
    f.box(w/2,base+.9,3.4,2.6,d+.06,.1,white)
    if(lod===0)f.box(w/2,base+.95,3.6,.08,d+.1,.1,0xd8d2c6)
  }
}

// Steps up to the portico across the whole recess, on a tiled stylobate.
function steps(f:Face,y:number,bottom:number){
  const w=f.length
  for(let k=0;k<4;k++){
    const top=y+H.plinth*(1-k/4),d=1.4+.55*k
    f.box(w/2,bottom,w-8.4,top-bottom,d,d,0xb9b3aa)
  }
}

function hall(b:Batches,f:Face,y:number,lod:Lod){
  // Hall rectangle in the portico's frame: x along the front, d inward.
  const w=f.length,depth=-(-(back[0]-f.x)*f.v+(back[1]-f.z)*f.u)
  const c=[toWorld(f,0,0),toWorld(f,w,0),toWorld(f,w,-depth),toWorld(f,0,-depth)]
  for(let i=1;i<4;i++){
    const s=new Face(c[i],c[(i+1)%4],b),l=s.length
    s.panel(l/2,y+H.wing-.2,l,H.eave-H.wing+.2,0,peach,b.stucco,2.4)
    s.box(l/2,y+H.eave-.5,l+.4,.5,.6,.6,white)
    if(i===2){
      // Back gable: plain triangle under the roof.
      s.poly([0,y+H.eave,0],[l,y+H.eave,0],[l/2,y+H.ridge,0],[l/2,y+H.ridge,0],peach)
    }else if(lod<2)for(let x=6;x<l-4;x+=7)s.pane(x,y+H.wing+.6,2.4,1.8,.02,(i*3+x)%12,0xdfe6e8)
  }
  // Pitched roof with a small overhang past the side walls.
  const o=.5,e=y+H.eave-.15,r=y+H.ridge
  f.poly([-o,e,.6],[w/2,r,.6],[w/2,r,-depth-.4],[-o,e,-depth-.4],roof,.92)
  f.poly([w/2,r,.6],[w+o,e,.6],[w+o,e,-depth-.4],[w/2,r,-depth-.4],roof,.8)
  if(lod===0)f.box(w/2,r-.08,.3,.16,.6,depth+1,0x56524d)
}

export const place:Place={name:'puppet-theatre',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  let porch:Face|undefined
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],f=new Face(a,c,b),e=edge(a,c)
    if(e===front)porch=f
    else if(cheeks.has(e))cheekFace(f,y,bottom,lod)
    else wingFace(f,y,bottom,lod,i)
  }
  cap(b,ring,y+H.wing,roof)
  if(!porch)return false
  portico(porch,y,bottom,lod)
  steps(porch,y,bottom)
  hall(b,porch,y,lod)
  if(lod===0)for(const [x,c] of [[1.6,0x3c6fb2],[porch.length-1.6,0xece4d4]] as const){
    // Repertoire boards on the pylons (2019 photo).
    porch.box(x,y+2.3,1.6,2.6,.78,.06,c)
    porch.box(x,y+2.45,1.3,2.3,.8,.02,hash(id+x)>.5?0xf2c94c:0xe8e2d6)
  }
  return true
}}]]}
