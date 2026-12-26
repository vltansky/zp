import * as T from 'three'
import colour from '../assets/farCountry.webp'
import relief from '../assets/farRelief.webp'
import {aerialSampling} from './aerialSampling.ts'
import {device} from './deviceProfile.ts'
import {country,countryGrid} from './farGrid.ts'
import {highVeil,sampling,directionalHaze} from './horizonShader.ts'
import {riverWater} from './riverWater.ts'
import {farSnow} from './snowCover.ts'

const warp=`
uniform sampler2D relief;
vec2 countryUV(vec2 p){
  vec2 q=p-vec2(${country.centre.map(v=>v.toFixed(1)).join()}),a=min(abs(q),${country.reach.toFixed(1)});
  return .5+.5*sign(q)*a/(a+${country.knee.toFixed(1)})*${((country.reach+country.knee)/country.reach).toFixed(4)};
}
`
const vertex=sampling+warp+`
uniform float bearing,arc;
void main(){
  float t=bearing+position.x*arc,r=position.y;
  vec2 p=cameraPosition.xz+vec2(sin(t),-cos(t))*r;
  // The ground falls away below the tangent plane. Refraction lifts it by a seventh.
  float drop=r*r/14865000.;
  crown=0.;wet=0.;
  location=vec3(p.x,texture2D(relief,countryUV(p)).r*255.-drop,p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(location,1.);
  // Behind every other layer, still in front of what the filters call sky.
  // The last kilometres, two pixels or so, count as sky. Both sides of the
  // horizon line then get the same haze and smoothing leaves no dark seam.
  gl_Position.z=gl_Position.w*(r>24000.?.99999999:.9999994);
}`
const fragment=sampling+directionalHaze+riverWater+highVeil+aerialSampling+warp+`
uniform sampler2D aerial,country;
uniform float seconds,share;
void main(){
  vec2 p=location.xz,uv=countryUV(p),photo=aerialUV(p),inside=survey(p);
  float d=length(cameraPosition.xz-p);
  vec2 margin=min(inside,1.-inside)*region.zw;
  // The nearer ground covers this completely.
  if(d<3440.&&d>240.&&min(margin.x,margin.y)>190.)discard;
  vec3 base=mix(texture2D(country,uv).rgb,texture2D(aerial,photo).rgb,aerialWeight(photo));
  // The city survey is finer than the regional one where it exists.
  float water=mix(smoothstep(.35,.65,texture2D(relief,uv).g),smoothstep(.73,.995,texture2D(field,inside).g),
    smoothstep(0.,60.,min(margin.x,margin.y)));
  vec3 land=(base*1.1+vec3(.028,.034,.018))*.84;
  land=land*vec3(1.75,1.45,1.05)+vec3(.012,.008,0.);
  ${farSnow('land')}
  vec3 color=mix(land/(1.+1.36*land),riverWater(p,d,seconds,location.y),water);
  // Always opaque: the last filter adds the horizon band to bare sky only, so
  // a half transparent ring would show the sky without it. Appear out of haze.
  vec3 veil=horizonHaze(haze,location,d);
  gl_FragColor=vec4(mix(veil,airVeil(color,veil,daylight,rain,d,1.),share),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

async function sheet(url:string,color:boolean){
  const image=new Image()
  image.src=url
  await image.decode()
  const map=new T.Texture(image)
  map.flipY=false
  map.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace
  map.generateMipmaps=color
  map.minFilter=color?T.LinearMipmapLinearFilter:T.LinearFilter
  if(color)map.anisotropy=Math.min(8,device.anisotropy)
  map.needsUpdate=true
  return map
}

// `shared` holds the uniforms of riverHorizon.ts, so light, haze and the
// visible sector stay those of the nearer ground.
export async function farCountry(shared:Record<string,T.IUniform>){
  const [map,heights]=await Promise.all([sheet(colour,true),sheet(relief,false)])
  const {positions,indices}=device.mobile?countryGrid(96,64):countryGrid(192,96)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  geometry.setIndex(new T.BufferAttribute(indices,1))
  const share={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{...shared,country:{value:map},relief:{value:heights},share},
    vertexShader:vertex,fragmentShader:fragment,transparent:true,side:T.DoubleSide
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.name='far-country'
  mesh.frustumCulled=false
  mesh.renderOrder=-201
  return {
    mesh,
    show(strength:number,upload=false){share.value=strength;mesh.visible=strength>.004||upload},
    dispose(){
      mesh.removeFromParent()
      geometry.dispose();material.dispose();map.dispose();heights.dispose()
    }
  }
}
