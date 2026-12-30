import * as T from 'three'
import type {World} from './geography.ts'
import {stationLights} from './stationLights.ts'
import {lightBlend} from './lampGlow.ts'
import {project} from './horizonShader.ts'

// Billboards and their virtual images share a draw. The reflected image
// projects through the water plane, while the depth test retains the rocks.
export function stationGlow(w:World,uniforms:Record<string,T.IUniform>){
  const xyz:number[]=[],uv:number[]=[],tint:number[]=[],params:number[]=[],indices:number[]=[]
  const pool=w.city.river?.levels[0]??14.5
  for(const {kind,point,reflection} of stationLights(w)){
    const mast=kind==='mast',base=kind==='base',deck=kind==='deck',gate=kind==='gate'
    const rgb=base?[.22,.31,1.]:kind==='east'?[1.,.61,.31]:[1.,.285,.034]
    const radius=mast?14:deck?7:gate?8:base?6:10
    for(const mirror of [false,true]){
      if(mirror&&!reflection)continue
      // Range to the reflected point varies hyperbolically. Sample more
      // densely at the foot so the bank depth cannot cut the streak in half.
      const steps=mirror?16:1
      for(let j=0;j<=steps;j++){
        const v=(j/steps)**2,start=xyz.length/3
        if(j)indices.push(start-2,start-1,start,start,start-1,start+1)
        for(const u of [-1,1]){
          xyz.push(...point)
          tint.push(...rgb)
          uv.push(u,v)
          params.push(mirror?(base?7:gate?14:12):radius,mirror?reflection:0,mast?1:deck?.62:gate?.44:base?.38:.48,Number(deck))
        }
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('tint',new T.Float32BufferAttribute(tint,3))
  geometry.setAttribute('settings',new T.Float32BufferAttribute(params,4))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  geometry.boundingSphere!.radius+=150
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,pool:{value:pool}},transparent:true,depthWrite:false,...lightBlend,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:project+`
      attribute vec3 tint;
      attribute vec4 settings;
      uniform float pool;
      varying vec3 light;
      varying vec2 disk;
      varying float mirror,amplitude;
      varying vec3 source;
      varying float fascia;
      void main(){
        source=position;
        fascia=settings.w;
        float reach=distance(position,cameraPosition);
        light=tint;
        mirror=settings.y;
        amplitude=settings.z*(1.-smoothstep(2850.,3400.,reach));
        disk=vec2(uv.x,2.*uv.y-1.);
        vec3 p=position;
        float range=length(position.xz-cameraPosition.xz);
        if(mirror>0.){
          float eye=max(.1,cameraPosition.y-pool);
          float height=position.y-pool;
          float depth=uv.y*min(height*8.,116.);
          p.y=pool-depth;
          range*=.94*eye/(eye+depth);
          amplitude*=smoothstep(390.,940.,reach)*smoothstep(1.,8.,eye);
          amplitude*=smoothstep(.02,.32,dot(normalize(cameraPosition.xz-position.xz),vec2(-.65,.76)));
          disk.y=uv.y;
        }else{
          amplitude*=smoothstep(160.,380.,reach);
        }
        // Use the same depth convention as the bank. Local geometry and
        // land remain in front of lights on the opposite shore.
        gl_Position=projectBank(p,max(0.,range-22.));
        if(mirror>0.){
          // Close water uses the street camera's depth instead of bankDepth.
          // Keep the nearer of the two at the ray's intersection with the pool.
          float eye=max(.1,cameraPosition.y-pool);
          float t=eye/(eye+pool-p.y);
          vec4 clip=projectionMatrix*viewMatrix*vec4(mix(cameraPosition,p,t*.94),1.);
          gl_Position.z=min(gl_Position.z,gl_Position.w*(clip.z/max(.01,clip.w)-.000002));
        }
        if(mirror==0.&&gl_Position.w>0.){
          vec4 local=projectionMatrix*viewMatrix*vec4(p,1.);
          gl_Position.z=min(gl_Position.z,local.z-.000002*local.w);
        }
        float width=mix(settings.x,12.,fascia);
        disk.x*=width/settings.x;
        gl_Position.xy+=disk*settings.x*vec2(abs(projectionMatrix[0][0]),mirror>0.?0.:abs(projectionMatrix[1][1]));
      }`,
    fragmentShader:`
      uniform float seconds,nightPower,pool;
      uniform vec4 region;
      uniform sampler2D field;
      varying vec3 light,source;
      varying float fascia;
      varying vec2 disk;
      varying float mirror,amplitude;
      float hash(float x){return fract(sin(x)*43758.5453);}
      void main(){
        if(amplitude<.001)discard;
        vec3 glow;
        if(mirror>0.){
          float v=disk.y;
          float depth=v*min((source.y-pool)*8.,116.);
          float eye=max(.1,cameraPosition.y-pool);
          vec2 p=mix(source.xz,cameraPosition.xz,depth/(depth+eye));
          if(texture2D(field,(p-region.xy)/region.zw).g<.5)discard;
          float row=v*156.+seconds*1.6;
          float seed=dot(source.xz,vec2(.413,.211));
          float wave=.065*sin(v*26.+seed+seconds)+.04*sin(v*126.+seconds*1.8+seed);
          float drift=.08*sin(v*14.+seed*.09+seconds*.5);
          float chop=mix(hash(floor(row)+seed),hash(floor(row)+seed+1.),smoothstep(.0,1.,fract(row)));
          float u=disk.x+wave+drift+(.08+.25*v)*(chop-.5);
          float shine=.48+.89*chop+.19*sin(180.*v+seed+seconds);
          float profile=1.3*exp(-(15.+29.*hash(seed*2.))*u*u)+.135*exp(-4.*u*u);
          float fade=(1.-smoothstep(.08,.49+.51*hash(seed),v))*(.23+.88*hash(seed));
          glow=light*profile*fade*shine*mirror*1.99*(1.-smoothstep(.72,1.,abs(disk.x)));
        }else{
          float r=dot(disk,disk);
          if(r>1.&&fascia<.5)discard;
          float core=exp(-295.*r);
          vec2 a=abs(disk);
          float rays=exp(-105.*min(a.x,a.y))+.52*exp(-90.*abs(a.x-a.y));
          glow=light*(.073*exp(-4.*r)+1.3*exp(-48.*r)+rays*exp(-5.*r)*.72)
              +vec3(9.,5.,2.)*core;
          glow+=fascia*vec3(1.65,.58,.12)*exp(-250.*disk.y*disk.y)*(1.-smoothstep(.72,1.7,abs(disk.x)));
        }
        gl_FragColor=vec4(glow*amplitude*nightPower,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name='station-lights'
  mesh.renderOrder=-195
  return mesh
}
