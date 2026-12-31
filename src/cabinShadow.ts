import * as T from 'three'
import {device} from './deviceProfile.ts'

// The street's shadow map is too coarse for a cabin: a steering wheel is three
// texels wide there. This one covers the front seats alone, 2 mm to a texel,
// and is drawn again only when the sun or something inside has moved.
const size=device.mobile?512:1024,reach=1.02,middle=new T.Vector3(0,.86,-.18)
export const cabinShadowGlsl=`
  uniform sampler2D cabinShade;uniform mat4 cabinShadeAt;
  float cabinTap(vec2 at,float depth){
    // Four comparisons blended by hand keep the edge smooth on every card.
    vec2 g=at*${size}.-.5,f=fract(g);ivec2 i=ivec2(floor(g));
    vec4 d=vec4(texelFetch(cabinShade,i,0).r,texelFetch(cabinShade,i+ivec2(1,0),0).r,texelFetch(cabinShade,i+ivec2(0,1),0).r,texelFetch(cabinShade,i+ivec2(1,1),0).r);
    d=step(vec4(depth),d);
    return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);
  }
  float cabinShadow(vec3 p,vec3 n){
    vec4 q=cabinShadeAt*vec4(p+n*.004,1.);
    if(any(greaterThan(abs(q.xyz-.5),vec3(.497))))return 1.;
    q.z-=.0011;
    return .2*(cabinTap(q.xy,q.z)+cabinTap(q.xy+vec2(1.3,.5)/${size}.,q.z)+cabinTap(q.xy+vec2(-1.3,-.5)/${size}.,q.z)
      +cabinTap(q.xy+vec2(-.5,1.3)/${size}.,q.z)+cabinTap(q.xy+vec2(.5,-1.3)/${size}.,q.z));
  }`

export function cabinShadow(){
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType),generateMipmaps:false})
  target.depthTexture!.minFilter=target.depthTexture!.magFilter=T.NearestFilter
  const camera=new T.OrthographicCamera(-reach,reach,reach,-reach,.1,3.1),scene=new T.Scene()
  scene.matrixWorldAutoUpdate=false
  const plain=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const uniforms={cabinShade:{value:target.depthTexture},cabinShadeAt:{value:new T.Matrix4()}}
  const sun=new T.Vector3(),last=new T.Vector3(),clip=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  const casters:{mesh:T.Mesh;matrix:T.Matrix4}[]=[]
  let stale=true
  return {uniforms,
    // `matrix` carries the part into the cabin's frame and is read live.
    cast(source:T.Mesh,matrix:T.Matrix4){
      const mesh=source instanceof T.SkinnedMesh?new T.SkinnedMesh(source.geometry,plain):new T.Mesh(source.geometry,plain)
      if(mesh instanceof T.SkinnedMesh&&source instanceof T.SkinnedMesh){mesh.bindMode='detached';mesh.bind(source.skeleton,source.bindMatrix);mesh.boundingSphere=source.boundingSphere}
      mesh.matrixAutoUpdate=false
      scene.add(mesh);casters.push({mesh,matrix})
    },
    moved(){stale=true},
    aim(at:T.Vector3){sun.copy(at)},
    draw(renderer:T.WebGLRenderer){
      if(sun.y<=.02||!stale&&sun.angleTo(last)<.006)return
      stale=false;last.copy(sun)
      camera.position.copy(middle).addScaledVector(sun,1.6)
      camera.up.set(0,Math.abs(sun.y)>.95?0:1,Math.abs(sun.y)>.95?1:0)
      camera.lookAt(middle);camera.updateMatrixWorld()
      uniforms.cabinShadeAt.value.copy(clip).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      for(const {mesh,matrix} of casters)mesh.matrixWorld.copy(matrix)
      const back=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),auto=renderer.shadowMap.autoUpdate,fresh=renderer.shadowMap.needsUpdate
      renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera)
      renderer.setRenderTarget(back,face,mip)
      renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=fresh
    },
    dispose(){target.depthTexture!.dispose();target.dispose();plain.dispose()}
  }
}
