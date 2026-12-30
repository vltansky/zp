import {markDoor} from './doorways.ts'
import {floorAboveStairToe,riser,tread} from './entrances.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Quarter16Entry} from './quarter16Entries.ts'
import type {Elevation,Point} from './types.ts'

type Lod=0|1|2
const stone=0xa39a89,profile=0xb9af9b,shadow=0x514941

export function quarter16Porch(f:Face,entry:Quarter16Entry,height:Elevation,lod:Lod){
  const {form,width,landing,count,cheek}=entry,x=f.length*entry.center
  const posX=f.x+f.u*x,posZ=f.z+f.v*x
  const depth=landing+count*tread,y=floorAboveStairToe(posX,posZ,f.u,f.v,height,entry)
  const base=Math.min(y-count*riser,height(posX,posZ))-.29
  for(let i=count;i>=0;i--){
    const d=landing+i*tread,top=y-i*riser
    f.box(x,base,width,top-base,d,d+.04,stone)
    if(lod<2)f.box(x,top-.044,width+.044,.044,d+.018,.092,profile)
  }
  if(cheek)for(const side of [-1,1]){
    const at=x+side*(width+cheek)/2
    for(let i=count;i>=0;i--){
      const d=landing+i*tread,top=y+.36-i*riser
      f.box(at,base,cheek,top-base,d,d+.023,0x847c6e)
      if(lod===0){
        const h=top-.12,reach=Math.min(.2,d-.07)
        f.box(at,h,cheek+.014,.026,d+.009,.048,0x6e665b)
        f.box(at+side*.012,h-.125,cheek+.043,.025,d-reach,.10,0xa59883)
      }
      if(lod===0)f.box(at,top-.055,cheek+.05,.055,d+.025,.12,profile)
    }
  }
  markDoor(f,form==='exit'?'door':'stair',x,y)
  const doorWidth=form==='exit'?1.69:1.19
  const doorHeight=form==='exit'?3.22:2.16
  const casing=form==='exit'?.36:.19
  f.box(x,y,doorWidth+casing*2,doorHeight+casing,.125,.14,profile)
  f.panel(x,y+.021,doorWidth,doorHeight,.137,form==='exit'?0x383a39:0x494943)
  f.pane(x,y+doorHeight-.50,doorWidth-.11,.44,.148,13,0x8f806e)
  if(form==='arched'||form==='blue'){
    const half=form==='blue'?1.14:.89,lip=form==='blue'?.91:.31
    const spring=y+doorHeight+.09,rise=form==='blue'?.43:.49
    const tone=form==='blue'?0x355e7f:shadow
    const span=(t:number,d:number,thick=0):Vertex=>[x+t*half,spring+Math.sqrt(1-t*t)*rise+thick,d]
    for(let i=0,n=lod===0?12:6;i<n;i++){
      const a=2*i/n-1,b=2*(i+1)/n-1
      f.poly(span(a,lip),span(b,lip),span(b,.02),span(a,.02),tone)
      f.poly(span(a,lip,-.069),span(b,lip,-.069),span(b,lip),span(a,lip),tone)
      if(form==='arched')f.poly([x+a*half,spring,.128],[x+b*half,spring,.128],span(b,.128),span(a,.128),shadow)
      else{
        f.poly(span(b,lip,-.069),span(a,lip,-.069),span(a,.02,-.069),span(b,.02,-.069),0x29475f)
        f.poly([x+a*half,spring-.012,lip],[x+b*half,spring-.012,lip],span(b,lip),span(a,lip),tone)
      }
    }
  }else if(form!=='exit')f.box(x,y+doorHeight+.14,1.67,.133,.59,.62,0x827465)
  if(lod===0){
    f.box(x,y+.08,.028,doorHeight-.09,.163,.029,shadow)
    f.box(x+.19,y+1,.065,.11,.192,.041,profile)
  }
}

// Replace the hall's three generic residential elevations and roof. The
// enclosing footprint stays indexed as one solid, including the upper bar.
export function mayakYardHall(b:Batches,p:Point[],y:number,bottom:number,height:Elevation,lod:Lod,exit:Quarter16Entry){
  const eave=y+6.13,ridge=eave+1.37
  const end=new Face(p[6],p[5],b),w=end.length,m=w/2
  const [x,z]=p[6],[u,v]=p[5]
  const [a,d]=p[7],[c,e]=p[4]
  // Work from the original four corners, since the walls are slightly skewed.
  const buf=b.plain,start=buf.positions.length/3
  const roof: [number,number,number][]=[
    [x,eave,z],[u,eave,v],[c,eave,e],[a,eave,d],
    [(x+u)/2,ridge,(z+v)/2],[(a+c)/2,ridge,(d+e)/2]
  ]
  for(const [x,y,z] of roof)buf.vertex(x,y,z,0x716f66,0,0)
  for(const [a,c,d] of [[0,4,5],[0,5,3],[4,1,2],[4,2,5]])buf.indices.push(start+a,start+c,start+d)
  for(const f of [new Face(p[5],p[4],b),end,new Face(p[7],p[6],b)]){
    const mid=f.length/2
    f.panel(mid,bottom,f.length,eave-bottom,0,0xc0b295,b.stucco,3.35,.77)
    f.box(mid,eave-.32,f.length+.06,.25,.24,.27,profile)
    if(f===end)continue
    f.box(mid,bottom,f.length,y+.35-bottom,.10,.14,stone)
    for(const k of [.17,.52,.82])f.box(f.length*k,bottom,.36,eave-bottom-.21,.18,.24,profile)
    if(lod===0)for(let i=1;i<10;i++)f.box(mid,bottom+(eave-bottom)*i/10,f.length,.042,.034,.047,0xa49880)
  }
  end.poly([0,eave,.03],[w,eave,.03],[m,ridge,.03],[m,ridge,.03],0xc0b295)
  for(const from of [0,w]){
    end.poly([from,eave-.15,.118],[m,ridge-.15,.118],[m,ridge+.04,.118],[from,eave+.04,.118],profile)
    if(lod===0)for(let i=1;i<18;i++){
      const t=i/18
      end.box(from+(m-from)*t,eave+(ridge-eave)*t-.29,.125,.15,.096,.11,0xa19885)
    }
  }
  for(const side of [-1,1]){
    const x=m+side*3.45
    end.box(x,y+.71,1.66,2.56,.086,.11,shadow)
    end.box(x,y+3.28,1.87,.13,.183,.21,profile)
  }
  const spring=y+3.64,radius=1.6
  end.panel(m,y+.29,2*radius,spring-y-.29,.041,0xb29d80)
  const arc=(t:number,r:number):Vertex=>[m+r*Math.cos(t),spring+r*Math.sin(t),.08]
  for(let i=0,n=lod===0?12:6;i<n;i++){
    const a=i*Math.PI/n,c=(i+1)*Math.PI/n
    end.poly([m,spring,.042],arc(a,radius),arc(c,radius),[m,spring,.042],0xb29d80)
    end.poly(arc(a,radius),arc(a,radius+.22),arc(c,radius+.22),arc(c,radius),profile)
  }
  for(const side of [-1,1])end.box(m+side*radius,y+.15,.24,spring-y-.15,.094,.12,profile)
  quarter16Porch(end,exit,height,lod)
}
