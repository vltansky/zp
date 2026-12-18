import {Face,type Vertex} from './masonry.ts'
import type {Point} from './types.ts'
import {strip} from './fittings.ts'
import {cartouche} from './poliakCrown.ts'
import {light,stone,shade,rail,plaster,order,opening,ring,type Lod} from './poliakStone.ts'

function shield(f:Face,x:number,y:number,w:number,leaf:boolean,lod:Lod){
  f.panel(x,y+.033,w-.044,.704,.052,0xb5a28d)
  f.panel(x,y+.064,w-.103,.646,.062,0xd8c7b0)
  if(lod)return
  if(leaf)strip(f,x,y+.122,x,y+.614,.091,.04,shade)
  for(const s of [-1,1]){
    if(leaf){
      for(const v of [.184,.342,.49])strip(f,x,y+v,x+s*w*.231,y+v+.11,.099,.062,light)
    }else{
      strip(f,x+s*w*.246,y+.142,x-s*w*.246,y+.583,.093,.049,light)
      ring(f,x+s*w*.171,y+.571,.066,.095,.043,stone,2*Math.PI,7)
    }
  }
}

function bracket(f:Face,x:number,y:number,lod:Lod,depth:number){
  f.box(x,y-.344,.286,.151,.045,depth,stone)
  for(const s of [-1,1]){
    const p=(v:number,d:number):Vertex=>[x+s*.104,y-v,d]
    const a=p(.345,-depth),b=p(.965,-depth+.035),c=p(.46,-.182),e=p(.338,-.051)
    if(s<0)f.poly(a,b,c,e,stone)
    else f.poly(e,c,b,a,stone)
  }
  f.poly([x-.104,y-.974,-depth],[x+.104,y-.974,-depth],[x+.104,y-.461,-.182],[x-.104,y-.461,-.182],shade)
  f.box(x,y-.512,.193,.184,-.048,.24,plaster)
  if(lod===0)ring(f,x,y-.404,.062,-.023,.035,shade,2*Math.PI,8)
}

// The 2014 close-up shows a dish fixed to the right side of the curved
// bay. Both faces remain visible when the player walks round the corner.
function dish(f:Face,y:number){
  const center:Vertex=[2.862,y,1.892]
  const point=(a:number):Vertex=>[2.949+Math.cos(a)*.386,y+Math.sin(a)*.463,2.056-Math.cos(a)*.203]
  for(let i=0;i<16;i++){
    const a=point(i*Math.PI/8),b=point((i+1)*Math.PI/8)
    f.poly(a,b,center,center,0xa8aba9)
    f.poly(b,a,center,center,0x868780)
  }
  f.box(2.839,y-.723,.056,.727,1.885,.071,shade,true)
  f.box(2.839,y-.67,.061,.06,1.918,.796,rail,true)
  f.box(2.958,y-.279,.057,.041,2.582,.57,rail,true)
  f.box(2.958,y-.297,.094,.119,2.617,.17,shade,true)
}

function section(f:Face,y:number,center:Point,north:boolean,index:number,lod:Lod){
  const w=f.length,m=w/2
  const dx=center[0]-f.x,dz=center[1]-f.z
  const u=dx*f.u+dz*f.v,d=dz*f.u-dx*f.v
  const span=north?.81:.786,up=north?2.788:2.653
  const radial=(h:number):Vertex=>[u,y+h,d]
  const slab=(h:number,x:number):Vertex=>[x,y+h,0]
  f.poly(slab(-.192,w),slab(-.192,0),radial(-.192),radial(-.192),0x9d8978,.58)
  f.poly(slab(up,0),slab(up,w),radial(up),radial(up),north?0x65504a:0x87483f)
  f.box(m,y-.195,w+.05,.195,.099,.19,plaster,true)
  f.box(m,y,w+.053,span,.044,.158,0xcab79f)
  f.box(m,y+span-.031,w+.059,.08,.085,.164,light)
  f.pane(m,y+span,w,up-span,.006,index%2===0?5:1,north?0xbfc8c4:0xb3c5cf)
  f.box(m,y+up-.124,w+.166,.141,.181,.322,north?0x664e40:0x873831,true)
  for(const a of [0,w])f.box(a,y+span,.07,up-span-.09,.064,.132,0xd9d9d1)
  if(lod===2)return
  const plates=Math.max(1,Math.round(w/.475))
  for(let j=0;j<plates;j++)shield(f,(j+.5)*w/plates,y,w/plates,(index+j)%2===0,lod)
  bracket(f,m,y,lod,north?1.198:1.47)
  if(lod)return
  for(const v of [.32,.65])f.panel(m,y+span+(up-span)*v,w,.023,.028,north?0xacaba6:0xdbe5e6)
  if(!north)f.panel(m,y+span,.031,up-span-.112,.032,0xdbe5e6)
  for(let j=0;j<8;j++)f.box(w*(j+.5)/8,y+up-.136,.043,.019,.13,.345,0xa69786)
}

function urn(f:Face,x:number,y:number,lod:Lod){
  f.box(x,y,.98,.26,.803,1,stone,true)
  f.box(x,y+.214,.698,.327,.652,.712,plaster,true)
  f.box(x,y+.51,.874,.135,.731,.874,light,true)
  const parts=lod===2?5:10
  const p=(i:number,r:number,h:number):Vertex=>[x+r*Math.sin(i*2*Math.PI/parts),y+h,.296+r*Math.cos(i*2*Math.PI/parts)]
  for(const [v,r,h,t,c] of [[.634,.175,.123,.282,stone],[.749,.281,.26,.229,plaster],[1,.229,.281,.042,stone]]){
    for(let i=0;i<parts;i++)f.poly(p(i,r,v),p(i+1,r,v),p(i+1,t,v+h),p(i,t,v+h),c)
  }
}

// Use the long wall once per building. The short returns keep the directions
// of p[1] -> p[0] in city.json, independently of the adjusted gallery joint.
export function cornerBalcony(f:Face,y:number,top:number,north:boolean,lod:Lod){
  const origin:Point=north?[f.x,f.z]:[f.x+f.u*f.length,f.z+f.v*f.length]
  const [x,z]=origin
  const along=Math.atan2(f.v,f.u),side=north?Math.atan2(37.62,-29.7):Math.atan2(39.23,-28.9)
  const start=north?side:along+Math.PI*2,end=north?along:side
  const axis=(start+end)*.5
  const point=(a:number,u:number,d:number):Point=>[x+Math.cos(a)*u-Math.sin(a)*d,z+Math.sin(a)*u+Math.cos(a)*d]
  const face=new Face(point(axis,-2,0),point(axis,2,0),f.batches)
  const r=north?1.389:1.773
  const pts:Point[]=[]
  const wings=north?5:1,span=north?.744:.627
  for(let i=wings;i>0;i--)pts.push(point(start,-span*i,r))
  const n=north?2:4
  for(let i=0;i<=n;i++)pts.push(point(start+(end-start)*i/n,0,r))
  for(let i=1;i<=wings;i++)pts.push(point(end,span*i,r))
  for(let i=1;i<pts.length;i++)section(new Face(pts[i-1],pts[i],f.batches),y,origin,north,i,lod)
  const w=north?1.372:1.613
  face.box(2,y-1.203,w,.389,.548,.913,plaster,true)
  face.box(2,y-.919,w+.336,.198,.762,1.103,stone,true)
  face.box(2,y-.749,w+.487,.14,.876,1.164,light,true)
  for(const sign of [-1,1])face.box(2+sign*.349,y-1.813,.238,.617,.37,.527,stone)
  face.box(2,y+2.461,1.357,top-y-2.545,.44,1.134,plaster,true)
  for(const s of [-1,1])order(face,2+s*.811,y+.19,top-y-.501,.442,lod,true,.525)
  face.box(2,top-.221,2.64,.335,.727,1.425,stone,true)
  face.box(2,top+.102,2.85,.152,.859,1.653,plaster,true)
  if(north)urn(face,2,top+.219,lod)
  else{
    opening(face,2,top-3.448,.716,2.473,8,lod,false,.475)
    cartouche(face,2,top+.611,lod,true)
    if(lod===0)dish(face,y+1.091)
  }
}
