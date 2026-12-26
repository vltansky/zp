import * as T from 'three'
import {enamel} from './carFinish.ts'
import type {periodVehicle} from './periodFleet.ts'

type Vehicle=ReturnType<typeof periodVehicle>
const colour=new T.Color()

// The paint mask uses donor coordinates, before the door translates. Each
// LOD has its own instance order, even where it shares the donor vertices.
export function prepareFinish(batch:T.InstancedMesh){
  const band=new T.InstancedBufferAttribute(new Float32Array(batch.instanceMatrix.count*4),4)
  batch.geometry.setAttribute('busBand',band.setUsage(T.DynamicDrawUsage))
}

export function setFinish(batch:T.InstancedMesh,vehicle:Vehicle){
  const attribute=batch.geometry.getAttribute('busBand')
  const {r,g,b}=colour.setHex(vehicle?.band??0)
  const style=!vehicle?.band?0:vehicle.body==='Sprinter'?1:vehicle.name==='PAZ-32054'?2:3
  attribute.setXYZW(batch.count,r,g,b,style)
  if(batch.count===0)attribute.needsUpdate=true
}

export function bodyFinish(material:T.MeshStandardMaterial,trim:boolean){
  enamel(material,trim?[.5,.05,.35]:[.36,.12,1],{key:trim?'bus-trim':'bus-paint',paint(s){
    const vars='varying vec3 busPosition; varying vec4 stripe;\n'
    s.vertexShader=vars+'attribute vec4 busBand;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      busPosition=position;
      stripe=busBand;
    `)
    s.fragmentShader=vars+(trim?'':'float lined=0.;\n')+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float h=busPosition.y;
      float edge=clamp(fwidth(h),0.001,0.08);
      float mask=0.;
      if(stripe.w==1.){
        mask=1.-smoothstep(1.18-edge,1.18+edge,h);
      }else if(stripe.w==2.){
        mask=max(1.-smoothstep(.031-edge,.031+edge,abs(h-1.18)),
                 1.-smoothstep(.015-edge,.015+edge,abs(h-1.09)));
      }else if(stripe.w==3.){
        mask=1.-smoothstep(.112-edge,.112+edge,abs(h-1.16));
        if(busPosition.x>3.35)mask=max(mask,1.-smoothstep(.88-edge,.88+edge,h));
      }
      ${trim?`
        // Recolour only the donor's orange belt, leaving rubber, lights and vents intact.
        mask*=float(abs(busPosition.z)>1.10 && h>1.16 && h<1.25);
      `:`
        #ifdef USE_COLOR
          mask*=smoothstep(.15,.45,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
        #endif
      `}
      diffuseColor.rgb=mix(diffuseColor.rgb,stripe.rgb,mask);
      ${trim?'':`
        // The shell is painted on both sides. Seen through a window its inner
        // side is the grey lining of the saloon, not white enamel.
        vec3 toEye=transpose(carAxes)*vViewPosition,skin=cross(dFdx(busPosition),dFdy(busPosition));
        skin=normalize(skin*(dot(skin,toEye)<0.?-1.:1.));
        vec3 out3=(busPosition-vec3(0.,1.35,0.))*vec3(.1,.75,1.);
        lined=1.-smoothstep(-.35,-.1,dot(skin,normalize(out3)));
        diffuseColor.rgb=mix(diffuseColor.rgb,busPosition.y>2.1?vec3(.2,.195,.18):vec3(.075,.077,.08),lined);
      `}
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      // The donor's two rear doors lie in one plane, but their normals lean
      // apart: a grazing sun lit one and left the other in shade. Let the true
      // plane decide once the sun runs along it.
      #if NUM_DIR_LIGHTS>0
        vec3 plane=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        float grazing=smoothstep(.02,.3,dot(plane,directionalLights[0].direction));
        reflectedLight.directDiffuse*=grazing;
        reflectedLight.directSpecular*=grazing;
      #endif
      ${trim?'':`
        reflectedLight.directSpecular*=1.-lined;
        reflectedLight.indirectSpecular*=1.-.85*lined;
        reflectedLight.indirectDiffuse*=1.-.45*lined;
      `}
    `)
  }})
}
