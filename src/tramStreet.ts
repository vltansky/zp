import * as T from 'three'
import {texture} from './surface.ts'
import type {Edge,World} from './geography.ts'
import {trackBed,headWidth,railOffset} from './tramPlan.ts'
import type {Batch} from './street.ts'
import concrete from '../assets/cracked_concrete.webp'
import mortar from '../assets/cracked_concrete_n.webp'
import soil from '../assets/park_dirt.webp'

const unit=new T.BoxGeometry()
// The downward face sits against the rail bed or deck. Remove it once
// from the shared geometry, retaining end caps at curves and switches.
unit.setIndex(Array.from(unit.index!.array).filter(i=>unit.attributes.normal.getY(i)>-.5))
// Share the concrete scan with the passenger island. Only the bed uses
// planar world coordinates. Upright blocks need UVs on their sides too.
export const concreteMaps={map:texture(concrete),normalMap:texture(mortar,false)}
const slab=new T.MeshStandardMaterial({...concreteMaps,roughness:.88})
const gravel=new T.MeshStandardMaterial({map:texture(soil),roughness:.98})
// World UVs keep the scanned surface continuous across slabs, curves
// and independently streamed pages. Use the same scale for its normals.
for(const material of [slab,gravel]){
  material.customProgramCacheKey=()=>'tram-bed'
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 bedXZ=(instanceMatrix*vec4(position,1.)).xz;
        #ifdef USE_NORMALMAP
          vMapUv=bedXZ*.171;
          vNormalMapUv=vMapUv;
        #else
          vMapUv=bedXZ*.436;
        #endif
      #endif
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float stoneLight=dot(diffuseColor.rgb,vec3(.32,.54,.14));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(stoneLight),.66);
      #ifdef USE_NORMALMAP
        diffuseColor.rgb=diffuseColor.rgb*.62+vec3(.076,.068,.057);
      #endif
    `)
  }
}
slab.normalScale.setScalar(.55)
const steel=new T.MeshStandardMaterial({metalness:.54,roughness:.36})
const base=new T.MeshStandardMaterial({roughness:.91})

// Keep the same subdivisions at every distance. Recomputing segment
// boundaries in a lower LOD creates missing or duplicate pieces at seams.
export function tramStreet(batch:Batch,w:World,e:Edge,lod:number,inside:(x:number,z:number)=>boolean){
  const {r,a,b,len}=e
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,angle=-Math.atan2(dz,dx)
  const n=Math.ceil(len/2.76),step=len/n,offset=railOffset(r)
  const grade=(x:number,z:number,t:number)=>r.bridge?Math.max(w.height(x,z),w.deck(e,t)+.14):w.height(x,z)
  for(let j=0;j<n;j++){
    const t=(j+.5)/n,x=a[0]+dx*len*t,z=a[1]+dz*len*t
    if(!inside(x,z))continue
    const type=trackBed(w,e,x,z)
    const open=type==='open',inset=type==='paved'||type==='bridge'
    const y0=grade(x-dx*step/2,z-dz*step/2,j/n),y1=grade(x+dx*step/2,z+dz*step/2,(j+1)/n)
    const length=Math.hypot(step,y1-y0),pitch=Math.atan2(y1-y0,step)
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,angle,pitch,'YXZ'))
    const place=(m:T.Material,at:number,side:number,h:number,l:number,height:number,width:number,color:number)=>{
      batch.stamp(unit,m,x+at*dx-side*dz,(y0+y1)/2+at*(y1-y0)/step+h,z+at*dz+side*dx,l,height,width,q,color)
    }
    const head=open?.148:inset?.058:.052
    if(open||inset){
      const overlap=inset?.002:.024
      place(open?gravel:slab,0,0,-.013,length+overlap,inset?.108:.086,inset?2.23:2.56,open?0xb7b4af:0xececea)
    }
    for(const side of [-1,1]){
      const at=side*offset
      place(steel,0,at,head,length+.026,.037,headWidth,0xa6a29b)
      if(lod===2)continue
      if(open){
        place(base,0,at,.091,length+.02,.082,.048,0x644332)
        place(base,0,at,.064,length+.02,.028,.135,0x60463c)
      }else{
        // In asphalt the wheel flange runs in a narrow dark groove.
        place(base,0,at-side*.047,head-.014,length+.021,.022,.066,0x282624)
        place(base,0,at+side*.05,head-.013,length+.02,.019,.032,0x69564c)
      }
    }
    if(!open||lod===2)continue
    for(let d=Math.ceil((e.start+j*step)/.716)*.716-e.start-j*step;d<step-.00001;d+=.716){
      const local=d-step*.5
      const shade=Math.round((e.start+j*step+d)/.716)%5
      place(base,local,0,.041,.208,.077,2.38,shade===2?0x66564b:shade===0?0x7a6a58:0x554a40)
      if(lod===0)for(const side of [-1,1]){
        place(base,local,side*offset,.084,.154,.032,.225,0x594237)
        place(base,local,side*(offset+.087),.105,.059,.041,.048,0x776553)
      }
    }
  }
}
