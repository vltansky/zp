import {type Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import {flake} from './flaking.ts'
import {repair} from './windowDetails.ts'

// The ZaBor view shows faded pink limewash around the arch and grey render
// below the barred windows. The extent of each worn area is interpolated.
// Keep the colour in the existing paint batch so it shares the wall light atlas.
function schoolRender(f:Face,y:number,cap:number,rise:number){
  const paint=f.batches.paint,first=paint.positions.length/3
  const cols=100,rows=20,top=3*rise+.66,bay=(f.length-4.4)/12
  const tones=[0xc98b80,0xd7988a,0xe2a899,0xe7b6a8,0xd9bcb6,0xbdbac1,0xa7adb6]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    // Jitter interior samples only. Both ends still meet the returns and
    // the lower edge sits exactly on the plinth even on a sloping site.
    const seed=157*j+i
    const x=f.length*(i+(i&&i<cols-1?(hash(seed+341)-.5)*.59:0))/(cols-1)
    const h=cap+(top-cap)*(j+(j&&j<rows-1?(hash(seed+749)-.5)*.58:0))/(rows-1)
    const axis=Math.round((x-2.2)/bay),offset=x-2.2-axis*bay
    const drip=axis%4===0?0:Math.max(0,1-Math.abs(Math.abs(offset)-.72)*2.6)
    const below=Math.max(0,1-((1.45-h+3*rise)%rise)/1.9)
    const splash=Math.max(0,1-(h-cap)/1.06)
    const wear=hash(seed)*3.1+drip*below*4.2+splash*3.4+hash(i+610)*1.26
    const tint=tones[Math.min(tones.length-1,Math.floor(wear))]
    const shade=(.81+.23*hash(seed+71))*(1-.42*Math.max(0,1-(top-h)/1.5))
    f.vertex(paint,[x,y+h,0],tint,x/3.7,(y+h)/3.7,shade)
    if(i&&j){
      const n=first+j*cols+i
      paint.indices.push(n-cols-1,n-cols,n,n-cols-1,n,n-1)
    }
  }
}

export function lanePlaster(f:Face,y:number,rise:number){
  const w=f.length,cap=.832,cut=12.39
  schoolRender(f,y,cap,rise)
  // The chalkier section below the open balcony ends before the ivy.
  // Different lengths share a grade and cap so a dark seam cannot show.
  for(const [a,b,color] of [[0,cut,0xe4e6ef],[cut,w,0xc5c4cf]]){
    const c=(a+b)/2
    f.panel(c,y-2.32,b-a,2.32+cap,.019,color,f.batches.paint,2.96,.67)
    f.patina(c,y-.19,b-a,.684,.03,1)
    f.poly([a,y+cap,.019],[b,y+cap,.019],[b,y+cap,0],[a,y+cap,0],color)
  }
  wornPlinth(f,y,2.2+(w-4.4)/3)
  const count=Math.ceil(w/.14)
  const edge=(i:number):Vertex=>[i*w/count,y+cap+.017+.023*hash(55+i)+.018*Math.sin(.26*i),.021]
  for(let i=0;i<count;i++){
    const left=edge(i),right=edge(i+1)
    const tint=left[0]<cut?0xd6c8bb:0xb3a598
    f.poly([left[0],y+cap-.016,.021],[right[0],y+cap-.016,.021],right,left,tint,.88)
  }
}


// The ZaBor photo shows a broken grey band below the white apron, with
// darker lines near grade. Individual chips are approximate. Their texture
// follows wall coordinates, including on the sides hidden by the shrubs.
function wornPlinth(f:Face,y:number,arch:number){
  const patches=[
    [-1.35,.591,.826,.193],[-.781,.267,.786,.295],[.28,.487,1.676,.357],
    [1.89,.736,.941,.201],[2.93,.19,1.943,.278],[5.16,.586,1.279,.296],
    [6.96,.41,.861,.171],[8.147,.66,1.743,.204],[10.58,.311,2.701,.214]
  ]
  for(const [i,[dx,h,w,size]] of patches.entries()){
    const x=arch+dx
    flake(f,x,y+h,w,size,.0245,90+i,i%3===0?0xb9b8b0:0xadaba5,y+.809)
    flake(f,x+w*.099,y+h-.031,w*.632,size*.634,.027,130+i,0x9a9b99,y+.812)
    for(let j=0;j<4;j++){
      const left=x+w*(hash(157*i+j)-.5)
      const base=y+h+(hash(113*i+j)-.37)*size
      const length=.036+hash(i*316+j)*.072
      flake(f,left,base,length,length*.717,.031+j*.0006,156+i+j,0xbebdb5,y+.816)
    }
  }
  for(let i=0;i<5;i++){
    const c=arch+i*2.67-.57
    f.patina(c,y-.109,2.74,.488,.034,1)
    const size=.48+.473*hash(552+i)
    flake(f,c+.183,y+.112,size,.052,.035,194+i,0x777776)
  }
}

// The July 2015 photograph shows three different casements in a single
// vertical stack. Keep one actual room aperture per window, including at night.
function casement(f:Face,x:number,y:number,w:number,h:number,level:number){
  const wood=level===2,barred=level===0
  const frame=wood?0x504039:barred?0xb0acab:0xfafbf9
  const id=wood?9:barred?8:3,tone=wood?0x8a899b:barred?0xe6efff:0xffffff
  f.roomWindow(x,y,w,h,.042,id,tone)
  const surround=wood?0x8b705d:barred?0x89796b:0xbeb1a3
  for(const s of [-1,1]){
    f.box(x+s*(w*.5+.023),y-.02,.053,h+.062,.099,.109,surround)
    f.box(x+s*(w*.5-.035),y,.071,h,.086,.052,frame)
    f.box(x,y+(s<0?0:h-.056),w,.055,.083,.056,frame)
  }
  f.box(x,y+.027,wood?.074:.058,h-.053,.091,.06,frame)
  if(wood)f.box(x,y+h*.713,w,.061,.094,.06,frame)
  if(!barred)f.box(x+.029,y+h*.33,.015,.113,.111,.029,wood?0x796454:0xd3d2ce)
  f.box(x,y+h,w+.097,.052,.115,.121,surround)
  f.box(x,y-.041,w+.117,.054,.216,.228,surround)
  f.box(x,y-.029,w+.125,.023,.227,.054,wood?0x564234:0xcacbc5)
  if(!barred)return
  const iron=0x362d2c,d=.181
  for(const s of [-1,1]){
    f.box(x+s*(w/2-.02),y,.041,h,d,.154,iron)
    f.box(x,y+(s<0?0:h-.029),w,.029,d+.003,.033,iron)
  }
  const cells=w>1?4:3,pitch=(w-.08)/cells
  for(let i=0;i<cells;i++){
    const mid=x+(i+.5-cells*.5)*pitch
    for(let j=0;j<7;j++)for(const s of [-1,1]){
      const v=y+.012+j*(h-.024)/7,k=(h-.024)/7
      const end=mid+s*pitch*.42
      strip(f,mid,v,end,v+k*.38,d,.019,iron)
      strip(f,end,v+k*.38,end,v+k*.62,d,.019,iron)
      strip(f,end,v+k*.62,mid,v+k,d,.019,iron)
    }
    if(i>0)f.box(mid-pitch*.5,y,.021,h,d+.007,.028,iron,true)
  }
}

// The bay with the white balcony has two narrow windows instead of one, both on
// the ground floor and under the eaves (Street View, July 2015).
export const pair={offset:.74,width:.83}

export function laneWindows(f:Face,x:number,y:number,rise:number){
  casement(f,x,y+1.707,1.37,1.511,0)
  casement(f,x,y+rise+1.38,1.38,1.773,1)
  casement(f,x,y+rise*2+1.126,1.344,1.774,2)
}

// Two small areas of exposed render above the AC. A shallow bevel bounds
// each patch. Their original cause and date are unknown.
function scar(f:Face,x:number,y:number,sx:number,sy:number){
  const point=(k:number,r:number,d:number):Vertex=>{
    const a=k*Math.PI/10
    return [x+r*(sx*Math.cos(a)-.035*Math.sin(a)),y+r*sy*Math.sin(a),d]
  }
  const center:Vertex=[x,y,.025]
  for(let k=0;k<20;k++){
    f.poly(center,point(k,.81,.027),point(k+1,.81,.027),center,0xc3bcac,.86+.073*hash(41+k))
    f.poly(point(k,.81,.027),point(k,1,.046),point(k+1,1,.046),point(k+1,.81,.027),k<10?0x8f7d6d:0xd9b79b)
  }
}

export function laneRepairs(f:Face,x:number,y:number){
  for(const [dx,h,width,tall] of [[.51,4.58,1.34,2.95],[-.31,4.09,2.45,1.54],[1.01,6.73,.88,3.66],
    [2.28,3.47,1.29,3.81],[.23,1.42,2.45,1.05],[3.42,1.39,3.85,1.54],[.37,9.04,2.36,1.91]]){
    f.patina(x+dx,y+h-tall/2,width,tall,.029,3)
  }
  // Pale render showing through below the sill and along the damp lower edge.
  for(const [dx,h,w,size,seed] of [[.59,4.33,.83,.43,305],[.83,4.61,.46,.28,309],
    [1.41,1.29,.29,.61,317],[2.45,1.16,.53,.39,321],[4.58,1.29,.38,.58,337]]){
    flake(f,x+dx,y+h,w,size,.026,seed,0xb3b7ba)
  }
  repair(f,x+.25,y+7.41,.617,.428,19,0xcab5a0)
  scar(f,x-1.34,y+6.96,.137,.102)
  scar(f,x+.165,y+7.422,.16,.141)
  for(const [j,dx,h,width,tall] of [[1,.81,3.99,.69,1.64],[2,.74,5.04,.49,.81],[3,1.73,4.65,.31,.8],[4,-.14,3.49,1.03,.61],[5,.28,1.02,1.31,.26],[6,1.81,3.18,.31,.59]]){
    repair(f,x+dx,y+h,width,tall,j,j%2?0xa7b2c4:0xb4acaa)
  }
}
