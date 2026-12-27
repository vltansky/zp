import {Swing} from './swing.ts'
import {courtPaint} from './courtPaint.ts'
import {playStructure} from './playStructures.ts'
import {BoxGeometry, type BufferGeometry, CylinderGeometry, MeshBasicMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3} from 'three'
import {inArea} from './geography.ts'
import {courtPosts,type MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation,Point} from './types.ts'

export const round=new CylinderGeometry(.5,.5,1,8)
export const dome=new SphereGeometry(.5,8,5)
export const wornSteel=0x696e69
const roofSlopes=[-1,1].map(side=>new BoxGeometry(1,.14,1).rotateX(side*.45))
const paintStrip=new PlaneGeometry(1,1).rotateX(-Math.PI/2)
const paintMaterial=new MeshBasicMaterial({
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,transparent:true,depthWrite:false
})
// At eye level a transverse stripe can be thinner than one pixel.
// Expand only the colour pass and blend the fraction of a pixel covered
// by paint. The original stamp still bounds shadows and the CPU geometry.
paintMaterial.onBeforeCompile=shader=>{
  const varying='varying float stripeDistance;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.z*=16.0;
    stripeDistance=transformed.z;
  `)
  shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float pixelWidth=max(fwidth(stripeDistance),0.0001);
    float coverage=clamp(0.5+0.5*pixelWidth-abs(stripeDistance),0.0,min(pixelWidth,1.0));
    diffuseColor.a*=coverage/pixelWidth;
  `)
}
const up=new Vector3(0,1,0),cross=new Vector3(0,0,1)
type Local=[x:number,y:number,z:number]

export function detailFrame(batch:Batch,point:Point,angle:number,height:Elevation){
  const c=Math.cos(angle),s=Math.sin(angle),y0=height(...point)
  const x=(u:number,v:number)=>point[0]+u*c-v*s
  const z=(u:number,v:number)=>point[1]+u*s+v*c
  const ground=(u:number,v:number)=>height(x(u,v),z(u,v))-y0
  const block=([u,y,v]:Local,w:number,h:number,d:number,color:number,rot=0,geometry?:BufferGeometry)=>
    batch.block(x(u,v),y0+y,z(u,v),w,h,d,color,-angle+rot,geometry)
  const rod=([u,y,v]:Local,[u2,y2,v2]:Local,d:number,color:number,width=d)=>
    batch.rod(x(u,v),y0+y,z(u,v),x(u2,v2),y0+y2,z(u2,v2),d,color,width)
  const shadow=(u:number,v:number,w:number,d=w)=>batch.shadow(x(u,v),height(x(u,v),z(u,v)),z(u,v),w,d,-angle)
  const stripe=([u,y,v]:Local,[u2,y2,v2]:Local,width:number,color:number)=>{
    const du=u2-u,dv=v2-v,dy=y2-y,length=Math.hypot(du,dv,dy)
    const rotation=new Quaternion().setFromAxisAngle(up,-angle-Math.atan2(dv,du))
      .multiply(new Quaternion().setFromAxisAngle(cross,Math.atan2(dy,Math.hypot(du,dv))))
    batch.stamp(paintStrip,paintMaterial,(x(u,v)+x(u2,v2))/2,y0+(y+y2)/2,(z(u,v)+z(u2,v2))/2,length+.011,1,width,rotation,color)
  }
  return {block,rod,shadow,ground,stripe,batch,x,z,y0,angle}
}

function footprint(p:Point[],aspect:number,maxLength:number){
  if(p.length<3)return
  const polygon={type:'detail',p}
  let angle=0,longest=0
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[x2,z2]=p[(i+1)%p.length],length=Math.hypot(x2-x,z2-z)
    if(length>longest){longest=length;angle=Math.atan2(z2-z,x2-x)}
  }
  const c=Math.cos(angle),s=Math.sin(angle)
  const u=p.map(([x,z])=>x*c+z*s),v=p.map(([x,z])=>z*c-x*s)
  const uMin=Math.min(...u),uMax=Math.max(...u),vMin=Math.min(...v),vMax=Math.max(...v)
  const w=uMax-uMin,h=vMax-vMin
  const initial=Math.min(w,h*aspect,maxLength)*.88
  for(const scale of [1,.82,.64,.46,.30]){
    const length=initial*scale,width=length/aspect
    for(const [a,b] of [[.5,.5],[.3,.5],[.7,.5],[.5,.3],[.5,.7]]){
      const cx=uMin+w*a,cz=vMin+h*b
      const point=(u:number,v:number):Point=>[(cx+u)*c-(cz+v)*s,(cx+u)*s+(cz+v)*c]
      if([-1,0,1].every(i=>[-1,0,1].every(j=>inArea(...point(i*length/2,j*width/2),polygon)))){
        return {point:point(0,0),angle,length,width}
      }
    }
  }
}

function playSet(frame:ReturnType<typeof detailFrame>,lod:number,vary:number){
  const {block,rod,shadow,ground}=frame
  const steel=vary%2?0x48796c:0x426d86,wood=0xa18b63,slide=0xadc0be
  const deck=ground(-.64,0)+.99
  for(const u of [-1.2,-.08])for(const v of [-.53,.53]){
    rod([u,ground(u,v)-.06,v],[u,deck+1.23,v],.078,steel)
  }
  block([-.64,deck,0],1.21,.085,1.12,wood)
  for(const side of [-1,1]){
    rod([-.64,deck+1.15,0],[-.64,deck+.87,side*.69],.062,0x844e3d)
    rod([-1.19,deck+.49,side*.54],[-.08,deck+.49,side*.54],.044,0x9b7344)
    rod([-.04,deck-.03,side*.22],[1.5,ground(1.5,0)+.13,side*.22],.079,steel)
  }
  rod([-1.34,deck+1.23,0],[.05,deck+1.23,0],.08,0x844e3d)
  for(const [i,side] of [-1,1].entries()){
    block([-.64,deck+1.105,side*.33],1.37,.24,.73,0x965948,0,roofSlopes[i])
  }
  rod([0,deck-.03,0],[1.5,ground(1.5,0)+.104,0],.42,slide,.052)
  rod([1.5,ground(1.5,0)+.104,0],[1.87,ground(1.87,0)+.10,0],.42,slide,.052)
  for(const v of [-.38,.38]){
    rod([-2.04,ground(-2.04,v),v],[-1.18,deck,v],.074,steel)
  }
  for(let i=1;i<=4;i++){
    const u=-2.04+i*.173,y=ground(-2.04,0)+(deck-ground(-2.04,0))*i/5
    block([u,y,0],.21,.047,.77,wood)
  }
  if(lod===0){
    for(const v of [-.54,.54])for(const u of [-1.02,-.77,-.52,-.27]){
      block([u,deck+.28,v],.085,.43,.026,0xa47e49)
    }
  }
  shadow(-.45,0,3.1,1.8)
}

function swings(frame:ReturnType<typeof detailFrame>,lod:number){
  const {block,rod,shadow,ground}=frame
  const steel=0x6b746c,beam=ground(0,0)+2.24
  for(const u of [-1.36,1.36])for(const v of [-.75,.75]){
    rod([u,ground(u,v)-.06,v],[u,beam,0],.075,steel)
    if(lod===0)block([u,ground(u,v)+.028,v],.18,.055,.17,0x99968a,0,round)
  }
  rod([-1.46,beam,0],[1.46,beam,0],.086,0x657663)
  for(const u of [-.65,.65]){
    const seat=ground(u,0)+.56
    const {batch,x,z,y0,angle}=frame
    batch.swing=new Swing(x(u,0),y0+beam-.032,z(u,0),angle).seat(x(u,0),y0+seat+.0275,z(u,0),angle)
    for(const side of [-1,1])rod([u+.15*side,beam-.032,0],[u+.19*side,seat,0],.016,0x7c8078)
    block([u,seat,0],.42,.055,.25,0x655144)
    batch.swing=undefined
  }
  shadow(0,0,3.2,1.65)
}

function tableTennis(frame:ReturnType<typeof detailFrame>,lod:number){
  const {block,rod,ground,shadow}=frame
  const base=.76,green=0x4f736f,white=0xc2c4b0
  block([0,base-.039,0],2.74,.078,1.525,green)
  block([0,base+.078,0],.018,.156,1.53,0x5e6661)
  for(const u of [-.76,.76]){
    for(const v of [-.43,.43])rod([u,ground(u,v)-.03,v],[u,base-.08,v],.062,wornSteel)
    rod([u,.29,-.43],[u,.29,.43],.059,wornSteel)
  }
  if(lod!==0)return
  for(const u of [-1.34,1.34])block([u,base+.002,0],.022,.005,1.472,white)
  for(const v of [-.735,0,.735])block([0,base+.002,v],2.69,.005,.018,white)
  shadow(0,0,3.3,1.9)
}

function court(frame:ReturnType<typeof detailFrame>,sport:string,length:number,width:number,lod:number){
  const {block,rod,ground,stripe}=frame
  const half=length/2,side=width/2,paint=0xafada0
  // Tilt each strip between terrain samples and overlap their join slightly.
  const mark=(u:number,v:number,u2:number,v2:number)=>{
    const pieces=Math.ceil(Math.hypot(u2-u,v2-v)/1.25)
    const point=(t:number):Local=>{
      const x=u+(u2-u)*t,z=v+(v2-v)*t
      return [x,ground(x,z)+.026,z]
    }
    for(let i=0;i<pieces;i++)stripe(point(i/pieces),point((i+1)/pieces),sport==='soccer'||sport==='football'?.11:.065,paint)
  }
  if(lod<2){
    for(const z of [-side,side])mark(-half,z,half,z)
    for(const x of [-half,half])mark(x,-side,x,side)
    if(sport==='tennis'){
      const singles=side*.75,service=half*.56
      for(const v of [-singles,singles])mark(-half,v,half,v)
      for(const u of [-service,service])mark(u,-singles,u,singles)
      mark(-service,0,service,0)
    }else{
      mark(0,-side,0,side)
      courtPaint(sport,half,side,lod,mark)
    }
  }
  if(sport==='tennis'||sport==='volleyball'){
    const top=sport==='tennis'?1.07:2.32
    for(const v of [-side,side])rod([0,ground(0,v),v],[0,top,v],.068,0x4e6665)
    rod([0,top,-side],[0,top,side],.033,0xbab8a5)
    if(lod===0){
      const depth=sport==='tennis'?.78:.85
      for(let i=1;i<5;i++)rod([0,top-i*depth/5,-side],[0,top-i*depth/5,side],.012,0x555d51)
      for(let i=1;i<34;i++){
        const v=width*i/34-side
        rod([0,top-depth,v],[0,top,v],.009,0x555d51)
      }
    }
    return
  }
  const posts=courtPosts(half,width,sport==='basketball')
  for(const dir of [-1,1]){
    const u=dir*posts.end
    if(sport==='basketball'){
      const base=ground(u,0),out=u-dir*.82
      rod([u,base-.04,0],[u,base+3.48,0],.103,wornSteel)
      rod([u,base+3.45,0],[out,base+3.45,0],.072,wornSteel)
      block([out,base+3.32,0],.058,.68,1.11,0xa9ad9e)
      const front=out-dir*.031
      if(lod<2){
        for(const v of [-.265,.265])block([front,base+3.25,v],.008,.36,.021,0xeee4cb)
        for(const y of [3.075,3.425])block([front,base+y,0],.008,.021,.55,0xeee4cb)
      }
      const r=.226,cx=out-dir*.28
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=(i+1)*Math.PI/6
        rod([cx+Math.cos(a)*r,base+3.05,Math.sin(a)*r],[cx+Math.cos(b)*r,base+3.05,Math.sin(b)*r],.022,0x98543a)
        if(lod===0)rod([cx+Math.cos(a)*r,base+3.05,Math.sin(a)*r],[cx+Math.cos(b)*.124,base+2.69,Math.sin(b)*.124],.012,0xbcb9a9)
      }
      continue
    }
    const goal=2*posts.span,h=Math.min(1.91,goal*.62),back=u+dir*.06,front=dir*posts.post
    const g=ground(u,0)+h
    for(const v of [-goal/2,goal/2]){
      rod([front,ground(front,v)-.05,v],[front,g,v],.07,0xb9b8a7)
      rod([front,g,v],[back,ground(back,v),v],.039,0x939387)
    }
    rod([front,g,-goal/2],[front,g,goal/2],.07,0xc6c4b3)
    if(lod===0)for(let i=0;i<12;i++){
      const v=(i/11-.5)*goal
      rod([front,g,v],[back,ground(back,v)+.02,v],.014,0x888979)
    }

  }
}

export function drawPlay(batch:Batch,record:MapDetail,height:Elevation,lod:number){
  if(record.kind==='stadium')return
  if(record.kind==='playground'){
    if(lod===2)return
    if(record.play){
      const style=record.id==='osm/n4317791691'?0:record.id==='mtm/170'?2:
        record.id.split('').reduce((n,s)=>(n*31+s.charCodeAt(0))>>>0,0)%4
      for(const p of record.play)playStructure(batch,height,detailFrame(batch,[p.x,p.z],p.angle,height),p,lod,style,record.id)
      return
    }
    const plot=footprint(record.p,1.55,11)
    if(!plot||plot.length<4.25)return
    const offset=plot.length>8?plot.length*.21:0
    const [x,z]=plot.point,c=Math.cos(plot.angle),s=Math.sin(plot.angle)
    playSet(detailFrame(batch,[x-offset*c,z-offset*s],plot.angle,height),lod,record.id.charCodeAt(record.id.length-1))
    if(offset)swings(detailFrame(batch,[x+offset*c,z+offset*s],plot.angle,height),lod)
    return
  }
  const sport=record.sport?.split(';')[0]?.trim().toLowerCase()
  if(sport==='table_tennis'){
    const plot=footprint(record.p,1.8,4)
    if(plot&&plot.length>=3.1)tableTennis(detailFrame(batch,plot.point,plot.angle,height),lod)
    return
  }
  if(sport!=='soccer'&&sport!=='football'&&sport!=='basketball'&&sport!=='tennis'&&sport!=='volleyball')return
  const aspect=sport==='tennis'?2.17:sport==='volleyball'?2:1.66
  const max=sport==='basketball'?28:sport==='volleyball'?18:sport==='tennis'?24:105
  const plot=record.court??footprint(record.p,aspect,max)
  if(!plot||plot.length<7)return
  court(detailFrame(batch,plot.point,plot.angle,height),sport,plot.length,plot.width,lod)
}
