import {storefront} from '../facades.ts'
import {Face} from '../masonry.ts'
import {visibleFronts} from '../storefronts.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'
import {bank111a,columns} from './scenery/sobornyi111a.ts'

const pale=0xdcd9d0,base=0x716e68,frame=0x29282c,bronze=0xba8856

function windowBay(f:Face,x:number,y:number,w:number,h:number,lod:number){
  f.panel(x,y,w,h,.035,frame)
  f.pane(x,y+.08,w-.15,h-.16,.052,2,0x696575)
  if(!lod)f.panel(x,y,.05,h,.065,frame)
}

function curtain(f:Face,y:number,top:number,n:number,lod:number,light=false){
  const w=f.length,x=w/2,rise=(top-y)/3,step=w/n
  f.panel(x,y,w,top-y,0,frame)
  for(let j=0;j<3;j++){
    const h=y+j*rise
    if(light&&j===2){f.panel(x,h,w,rise-.1,.02,pale);continue}
    f.panel(x,h,w,rise-.06,.012,0x403e43)
    for(let i=0;i<n;i++){
      const s=(i+.5)*step
      // The blue-grey clear portion of atlas cell 2, without a domestic sash.
      const glass=f.batches.glass,l=s-step/2+.05,r=s+step/2-.05
      const shade=0x665d64
      f.vertex(glass,[l,h+.22,.028],shade,.525,.78)
      f.vertex(glass,[r,h+.22,.028],shade,.61,.78)
      f.vertex(glass,[r,h+rise-.77,.028],shade,.61,.974)
      f.vertex(glass,[l,h+rise-.77,.028],shade,.525,.974)
      glass.quad()
      if(lod<2)f.panel(s,h+1.67,step,.054,.045,frame)
    }
    f.panel(x,h+rise-.13,w,.085,.044,frame)
  }
  for(let i=0;i<=n;i++)f.panel(i*step,y,.065,top-y,.058,frame)
}

const bank:BuildingHooks={facade({building,b,ring,y,bottom,top,lod,elevation,cap}){
  const p=building.p,shops=visibleFronts(building)?.get(p[2])
  if(!shops||building.levels!==5||ring.length!==4||ring[1]!==p[2])return false
  const floor=(top-y)/5,beam=y+2*floor
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%4],b),w=f.length,x=w/2
    f.panel(x,bottom,w,top-bottom,0,pale)
    f.panel(x,bottom,w,y+.35-bottom,.018,base)
    f.box(x,top-.16,w,.17,.06,.09,frame)
    if(a!==p[2]){
      // Right-hand return as seen from the north-west, and the vertical
      // slot in the opposite light wall. Rear window spacing is estimated.
      if(a===p[1]){
        curtain(new Face(a,[f.x+f.u*7,f.z+f.v*7],b),beam,top,5,lod)
        for(let k=0;k<3;k++)windowBay(f,1.4+2.2*k,y+.77,1.1,2.2,lod)
        windowBay(f,3.5,y+floor+.37,6.68,2.65,lod)
      }else if(a===p[3])windowBay(f,w-2.82,y+.46,.91,top-y-.8,lod)
      else for(let k=0;k<8;k++)for(let j=0;j<5;j++)windowBay(f,(k+.5)*w/8,y+j*floor+.82,1.86,1.96,lod)
      continue
    }
    const point=(s:number,d:number):Point=>[f.x+s*f.u-d*f.v,f.z+s*f.v+d*f.u]
    for(const side of [-1,1]){
      for(let k=0;k<4;k++)windowBay(f,x+side*(7.36+k*2.24),y+.8,1.49,2.13,lod)
      for(let k=0;k<3;k++)windowBay(f,x+side*(7.9+k*2.45),y+floor+.67,2.14,2.3,lod)
    }
    for(let i=-2;i<=2;i++)windowBay(f,x+i*1.86,y+floor+.04,1.86,3.12,lod)
    f.box(x,y+3.51,9.65,.31,.43,.46,bronze,true)
    for(const shop of shops)storefront(f,shop,elevation(...point(shop.center,0)),bank111a+643,3.2,lod===0)

    for(const [offset,d,size] of columns){
      const s=x+offset,g=elevation(...point(s,d))-.18
      const end=(t:number)=>point(s+Math.cos(t*Math.PI/5)*size/2,d+Math.sin(t*Math.PI/5)*size/2)
      for(let k=0;k<10;k++){
        const face=new Face(end(k+1),end(k),b)
        face.panel(face.length/2,g,face.length,beam-g,0,bronze)
      }
    }

    // Close the underside and roof of each chord against the wall plane.
    const chord=(l:number,r:number,a:number,c:number,n:number,light=false)=>{
      const face=new Face(point(l,a),point(r,c),b)
      curtain(face,beam,top,n,lod,light)
      face.box(face.length/2,beam-.6,face.length,.62,.08,.16,bronze,true)
      f.poly([l,top,a],[r,top,c],[r,top,0],[l,top,0],base)
      f.poly([l,beam,0],[r,beam,0],[r,beam,c],[l,beam,a],pale)
    }
    // Narrow raised end fins flank the glass. Leave the high plaque blank.
    f.box(.45,beam,.92,top-beam+1.28,1.89,2.01,pale,true)
    f.box(w-1.31,top-.02,2.65,1.62,1.78,2.89,frame,true)
    f.panel(w-1.31,top+.13,2.45,1.25,1.8,0x83838b)
    const depth=(k:number)=>1.78+2.66*(1-(k/6)**2)
    chord(0,x-8,1.78,1.78,5)
    for(let k=-6;k<6;k++)chord(x+8*k/6,x+8*(k+1)/6,depth(k),depth(k+1),1,Math.abs(k+.5)>2&&Math.abs(k+.5)<5)
    chord(x+8,w,1.78,1.78,5)
    // Only the circular plan of the copper-coloured roof is measurable.
    // Keep it shallow within the flat deck's clearance.
    const sides=lod===2?12:24
    const rim=(i:number)=>point(x+5.14*Math.cos(2*Math.PI*i/sides),-8+5.14*Math.sin(2*Math.PI*i/sides))
    for(let i=0;i<sides;i++){
      const edge=new Face(rim(i+1),rim(i),b)
      edge.panel(edge.length/2,top,edge.length,.18,0,base)
    }
    cap(b,Array.from({length:sides},(_,i)=>rim(sides-i)),top+.18,0xa57558)
    for(const s of [0,w]){
      const side=new Face(point(s,s?1.78:0),point(s,s?0:1.78),b)
      curtain(side,beam,top,1,lod)
      side.box(.89,beam-.6,1.78,.62,.06,.12,bronze,true)
    }
  }
  return true
}}

export const place:Place={name:'sobornyi-111a',buildings:[[bank111a,bank]]}
