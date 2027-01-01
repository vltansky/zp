import * as T from 'three'
import {fanMeshes,fanPars,type Clock,type FanWrite,type Scan} from './fans.ts'
import type {Baked} from './poses.ts'
import type {Look,Slot} from './stadium.ts'

// The far fans are cards baked at start from the same scans, poses and
// clothes as the close ones: eight directions round each look and four
// moments of its movement. One card per seat, one draw call per atlas.
const directions=8,moments=4
// World size of a card. Its pixels keep the same proportion.
const W=1.2,H=2.4,margin=.08

export type Atlas={texture:T.Texture;looks:number;dispose():void}

export async function bakeAtlas(renderer:T.WebGLRenderer,scans:Scan[],baked:Baked,c:Clock,scarf:T.Texture,looks:Look[],cell:number):Promise<Atlas>{
  const cw=cell,ch=cell*2,V=looks.length
  const target=new T.WebGLRenderTarget(V*cw,directions*moments*ch,{type:T.UnsignedByteType,colorSpace:T.SRGBColorSpace,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:true})
  const scene=new T.Scene()
  // Close to albedo, with a little light from above for the folds.
  scene.add(new T.AmbientLight(0xffffff,2.3))
  const sun=new T.DirectionalLight(0xffffff,1.1);sun.position.set(.4,1,.6);scene.add(sun)
  const fans=fanMeshes(scans,baked,c,V,scarf)
  scene.add(fans.group)
  const tilt=.17,camera=new T.OrthographicCamera(-V*W/2,V*W/2,H-margin,-margin,.1,60)
  camera.position.set(0,Math.sin(tilt)*20,Math.cos(tilt)*20)
  camera.rotation.set(-tilt,0,0)
  camera.updateMatrixWorld()
  const saved={target:renderer.getRenderTarget(),color:renderer.getClearColor(new T.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear}
  const lod=c.fanLod.value.clone(),pockets=c.fanPocket.value.map(p=>p.clone()),time=c.fanTime.value
  const mood=[c.fanBeat.value.clone(),c.fanLift.value.clone(),c.fanRoar.value.clone()]
  c.fanLod.value.set(0,0,1e6,1);for(const p of c.fanPocket.value)p.set(0,0,0,0);c.fanTime.value=0
  c.fanBeat.value.set(0,0,0);c.fanLift.value.set(1,1,1);c.fanRoar.value.set(0,0,0)
  const slots:Slot[]=looks.map((_,i)=>({x:(i-(V-1)/2)*W,y:0,z:0,yaw:0,stand:'north',row:0,sector:0,a:0,d:0,look:i,phase:0,rate:0,jump:0,side:0,scale:1,seed:i}))
  const list:FanWrite[]=slots.map((slot,i)=>({slot,look:looks[i],near:true}))
  await renderer.compileAsync(scene,camera).catch(()=>undefined)
  // Dark cloth colour behind the figures keeps the mipmapped edges from glowing.
  renderer.setClearColor(0x3a2a24,0)
  renderer.autoClear=true
  target.scissorTest=true
  for(let f=0;f<moments;f++)for(let k=0;k<directions;k++){
    for(const s of slots){s.yaw=-k*Math.PI*2/directions;s.phase=f/moments}
    fans.write(list)
    const row=f*directions+k
    target.viewport.set(0,row*ch,V*cw,ch);target.scissor.set(0,row*ch,V*cw,ch)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }
  renderer.setRenderTarget(saved.target)
  renderer.setClearColor(saved.color,saved.alpha)
  renderer.autoClear=saved.auto
  c.fanLod.value.copy(lod);c.fanPocket.value.forEach((p,i)=>p.copy(pockets[i]));c.fanTime.value=time
  c.fanBeat.value.copy(mood[0]);c.fanLift.value.copy(mood[1]);c.fanRoar.value.copy(mood[2])
  fans.dispose()
  target.texture.anisotropy=1
  return {texture:target.texture,looks:V,dispose:()=>target.dispose()}
}

/** One card per slot. `first` is the index of the atlas's first look. */
export function cards(atlas:Atlas,slots:readonly Slot[],first:number,c:Clock){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3))
  g.setIndex([0,1,2,0,2,3])
  const at=new Float32Array(slots.length*4),look=new Float32Array(slots.length*4)
  slots.forEach((s,i)=>{
    at.set([s.x,s.y,s.z,s.yaw],i*4)
    look.set([s.look-first,s.phase,s.rate,s.jump+10*s.side],i*4)
  })
  g.setAttribute('cardAt',new T.InstancedBufferAttribute(at,4))
  g.setAttribute('cardLook',new T.InstancedBufferAttribute(look,4))
  g.instanceCount=slots.length
  const box=new T.Box3()
  for(const s of slots)box.expandByPoint(new T.Vector3(s.x,s.y,s.z))
  g.boundingSphere=box.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=H
  g.boundingBox=box.expandByScalar(H)
  const m=new T.MeshLambertMaterial({map:atlas.texture,alphaTest:.42})
  m.name='Matchday cards'
  m.customProgramCacheKey=()=>'matchday-cards'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,c)
    s.vertexShader=`
      attribute vec4 cardAt,cardLook;
      varying float vFanFade;
      ${fanPars.replace('attribute vec4 fanPose;','vec4 fanPose;')}
      vec2 cardFlat;
      vec3 cardRight;
    `+s.vertexShader
      .replace('#include <uv_vertex>',`
        fanPose=vec4(0.,cardLook.y,cardLook.z,cardLook.w);
        vec2 cardFacing=vec2(sin(cardAt.w),cos(cardAt.w));
        fanPlace(cardAt.xyz,cardFacing);
        vec2 toEye=cameraPosition.xz-cardAt.xz;
        cardFlat=toEye/max(length(toEye),.001);
        cardRight=vec3(cardFlat.y,0.,-cardFlat.x);
        float cy=cos(cardAt.w),sy=sin(cardAt.w);
        float theta=atan(cardFlat.x*cy-cardFlat.y*sy,cardFlat.x*sy+cardFlat.y*cy);
        float k=mod(floor(theta/${(Math.PI*2/directions).toFixed(6)}+.5)+${directions}.,${directions}.);
        float f=mod(floor(fanCycle*${moments}.+.5),${moments}.);
        vMapUv=vec2((cardLook.x+position.x+.5)/${atlas.looks}.,(f*${directions}.+k+position.y)/${directions*moments}.);
        // Cards of the close set fade out where the 3D fans fade in.
        vFanFade=smoothstep(fanLod.z-fanLod.w,fanLod.z,fanScore(cardAt.xyz,cardFacing));
      `)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3(cardFlat.x,.45,cardFlat.y));')
      .replace('#include <begin_vertex>',`
        vec3 transformed=cardAt.xyz+cardRight*position.x*${W.toFixed(3)}+vec3(0.,position.y*${H.toFixed(3)}-${margin}+fanLiftY(),0.);
        if(vFanFade<=0.)transformed=cardAt.xyz;
      `)
    s.fragmentShader=`
      varying float vFanFade;
      float fanNoise(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
    `+s.fragmentShader.replace('#include <map_fragment>','if(fanNoise()<1.-vFanFade)discard;\n#include <map_fragment>')
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='Matchday cards'
  mesh.castShadow=false
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return mesh
}
