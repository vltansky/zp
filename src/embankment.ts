import * as T from 'three'
import {axis,midline,roadLevel,outside,damContact} from './damba.ts'
import {deckShader,deckUniforms} from './bridgeMaterials.ts'
import {groundNoise,texture} from './surface.ts'
import {Batch} from './street.ts'
import asphalt from '../assets/worn_asphalt.webp'
import normal from '../assets/worn_asphalt_n.webp'
import stone from '../assets/pavement_diffuse.png'
import type {Point} from './types.ts'

// Metres of deck under one repeat of the asphalt scan.
const roadTile=3
type Edge=(u:number)=>number

// A shared deck avoids coplanar overlap between the two carriageways where
// the mapped separation is less than the sum of their half widths.
export function embankment(){
  const batch=new Batch()
  const surface=new T.MeshStandardMaterial({map:texture(asphalt),normalMap:texture(normal,false),
    normalScale:new T.Vector2(.24,.24),color:new T.Color(1.28,1.88,2.55),roughness:.86})
  // Chips the size of cobbles gave the scale away, so tile the scan finer. Keep
  // its contrast, take out the brown and let worn streaks run with the traffic.
  surface.customProgramCacheKey=()=>'embankment-road'
  surface.onBeforeCompile=s=>{
    Object.assign(s.uniforms,deckUniforms)
    s.vertexShader='attribute vec2 kerbs;varying vec2 kerbSpan;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkerbSpan=kerbs;')
    s.fragmentShader='varying vec2 kerbSpan;\n'+groundNoise+deckShader+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 deck=vMapUv*${roadTile.toFixed(1)};
      float tone=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(vec3(.105),mix(vec3(tone),diffuseColor.rgb,.35),1.08)*.86;
      diffuseColor.rgb*=mix(.84,1.13,groundNoise(deck*vec2(.045,.85))*.6+groundNoise(deck*vec2(.31,.42)+9.)*.4);
      // Three lanes run each way from the median.
      float side=min(kerbSpan.x,kerbSpan.y),halfway=.5*(kerbSpan.x+kerbSpan.y);
      diffuseColor.rgb=wornDeck(diffuseColor.rgb,deck,min(side,halfway-side-.41),(fract(3.*side/halfway)-.5)*halfway/3.);`)
  }
  const pavement=new T.MeshStandardMaterial({map:texture(stone),color:0xbeb5ab,roughness:.91})
  const line=new T.MeshStandardMaterial({color:0xc6bfa8,roughness:.87})
  const median=new T.MeshStandardMaterial({color:0x72734b})
  const offset=(fn:Edge,h:number):Edge=>s=>fn(s)+h
  function ribbon(a:number,b:number,l:Edge,r:Edge,h:number,m:T.Material,dash=false,tile=6){
    const positions:number[]=[],uv:number[]=[],kerbs:number[]=[],indices:number[]=[]
    for(let s=a;s<=b;s++){
      const i=positions.length/3
      for(const d of [l(s),r(s)]){
        const [x,z]=axis(s,d)
        positions.push(x,roadLevel(s)+h,z)
        uv.push(s/tile,d/tile)
        if(m===surface)kerbs.push(d-l(s),r(s)-d)
      }
      if(s>a&&(!dash||s%9<3))indices.push(i-2,i-1,i,i,i-1,i+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(m===surface)g.setAttribute('kerbs',new T.Float32BufferAttribute(kerbs,2))
    g.setIndex(indices);g.computeVertexNormals()
    const mesh=new T.Mesh(g,m)
    mesh.receiveShadow=true
    batch.group.add(mesh)
  }
  const start=4,end=779
  const left:Edge=u=>outside(u,-1)+1.55,right:Edge=u=>outside(u,1)-1.55
  ribbon(start,end,left,right,.039,surface,false,roadTile)
  ribbon(start,end,offset(midline,-.32),offset(midline,.32),.207,median)
  const box=new T.BoxGeometry()
  const concrete=new T.MeshStandardMaterial({roughness:.87})
  function beam(s:number,t:number,edge:Edge,h:number,width:number,depth:number,col:number){
    const [x,z]=axis(s,edge(s)),[a,b]=axis(t,edge(t))
    const dy=roadLevel(t)-roadLevel(s),l=Math.hypot(a-x,b-z,dy)
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(b-z,a-x),Math.asin(dy/l),'YXZ'))
    batch.stamp(box,concrete,(x+a)/2,roadLevel(s)+dy/2+h,(z+b)/2,l+.008,depth,width,q,col)
  }
  for(const sign of [-1,1]){
    const rail:Edge=u=>outside(u,sign),curb=offset(rail,-1.55*sign)
    ribbon(start,end,sign===1?curb:rail,sign===1?rail:curb,.145,pavement)
    for(const lane of [1,2]){
      const d:Edge=u=>midline(u)+(curb(u)-midline(u))*lane/3
      ribbon(start,end,offset(d,-.057),offset(d,.057),.052,line,true)
    }
    for(let s=start;s<end;s+=2.5){
      const e=Math.min(end,s+2.5),q=(s-start)/2.5
      beam(s,e,offset(midline,.33*sign),.123,.164,.194,0xb8ac99)
      beam(s,e,curb,.071,.186,.199,0x9b9382)
      beam(s,e,rail,.15,.418,.64,q%2?0xdad6c7:0x333435)
      beam(s,e,rail,.882,.153,.109,0x989790)
      const [x,z]=axis(s,rail(s))
      batch.block(x,roadLevel(s)+.633,z,.091,.49,.097,0x706c61)
      if(s>226&&s<296||s>579&&s<619){
        const side=offset(rail,-sign*3.24)
        beam(s,e,side,-.67,.57,1.09,0x766c61)
        beam(s,e,rail,-.42,.31,1.13,0x928576)
      }
    }
  }
  for(const [a,b] of [[226,296],[579,619]]){
    for(let s=a;s<b;s+=2)beam(s,s+2,midline,-.36,27.5,.65,0x807b72)
    for(const s of [a+5,b-5]){
      const [x,z]=axis(s,midline(s))
      batch.block(x,roadLevel(s)-10.6,z,2,20,27.6,0x968d7e,-.637)
    }
  }
  // Paired concrete standards with suspended contact lines. Locations
  // interpolate the roughly 40 m spacing of the topographic plan.
  const steel=0x585452
  for(let s=damContact.first;s<=damContact.last;s+=damContact.step){
    const y=roadLevel(s)
    const point=(off:number):Point=>axis(s,midline(s)+off)
    for(const sign of [-1,1]){
      const d=outside(s,sign)-midline(s)-.28*sign
      const [x,z]=point(d),[a,b]=point(d-1.19*sign),[u,v]=point(d-3.48*sign)
      batch.rod(x,y,z,x,y+9.04,z,.152,steel)
      batch.rod(x,y+.09,z,x,y+1.84,z,.269,0xcac2b2)
      batch.rod(x,y+8.17,z,a,y+9.44,b,.104,steel)
      batch.rod(a,y+9.44,b,u,y+9.85,v,.095,steel)
      batch.block(u,y+9.78,v,.438,.18,1.22,0x444039,-.637)
      batch.block(u,y+9.68,v,.374,.06,.98,0xe7dcc1,-.637)
      const [cx,cz]=point(sign*damContact.offset)
      batch.rod(x,y+7.95,z,cx,y+6.65,cz,.017,steel)
      batch.rod(cx,y+6.65,cz,cx,y+6.11,cz,.03,steel)
      const [lx,lz]=point(sign*damContact.offset-.37),[rx,rz]=point(sign*damContact.offset+.37)
      batch.rod(lx,y+6.12,lz,rx,y+6.12,rz,.031,steel)
      for(const side of [-1,1]){
        if(s<damContact.last)beam(s,s+damContact.step,offset(midline,sign*damContact.offset+side*damContact.half),damContact.height,.021,.021,0x352f2d)
      }
    }
    const [a,b]=axis(s,outside(s,-1)+.28),[c,d]=axis(s,outside(s,1)-.28)
    batch.rod(a,y+7.12,b,c,y+7.12,d,.014,steel)
  }
  return batch.finish(true)
}
