import * as T from 'three'
import {device} from '../deviceProfile.ts'

// Merges simple solids into one vertex-coloured mesh. Each game scene is a
// handful of draw calls and needs no asset download.
const cube=new T.BoxGeometry(),up=new T.Vector3(0,1,0)
const m=new T.Matrix4(),n=new T.Matrix3(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),e=new T.Euler(),v=new T.Vector3(),c=new T.Color()
export type Vec=[number,number,number]
export class Kit{
  private xyz:number[]=[];private norm:number[]=[];private rgb:number[]=[];private index:number[]=[]
  private look:number[]=[];private now=[.62,.06,0]
  // Roughness, metalness and surface pattern of everything added after this.
  // Only finished() reads them.
  finish(rough:number,metal=0,grain=0){this.now=[rough,metal,grain];return this}
  add(geo:T.BufferGeometry,at:Vec,scale:Vec,color:number,turn:Vec=[0,0,0]){
    m.compose(p.set(...at),q.setFromEuler(e.set(...turn)),s.set(...scale))
    return this.put(geo,color)
  }
  private put(geo:T.BufferGeometry,color:number){
    const base=this.xyz.length/3,a=geo.attributes.position,b=geo.attributes.normal
    n.getNormalMatrix(m);c.set(color)
    for(let i=0;i<a.count;i++){
      v.fromBufferAttribute(a,i).applyMatrix4(m);this.xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(b,i).applyMatrix3(n).normalize();this.norm.push(v.x,v.y,v.z)
      this.rgb.push(c.r,c.g,c.b);this.look.push(...this.now)
    }
    if(geo.index)for(const i of geo.index.array)this.index.push(base+i)
    else for(let i=0;i<a.count;i++)this.index.push(base+i)
    return this
  }
  box(at:Vec,size:Vec,color:number,turn?:Vec){return this.add(cube,at,size,color,turn)}
  rod(a:Vec,b:Vec,r:number,color:number,sides=6){
    const from=p.set(...a).clone(),to=s.set(...b).clone(),len=from.distanceTo(to)
    const geo=new T.CylinderGeometry(r,r,len,sides)
    m.compose(from.clone().add(to).multiplyScalar(.5),q.setFromUnitVectors(up,to.sub(from).normalize()),s.set(1,1,1))
    this.put(geo,color)
    geo.dispose()
    return this
  }
  // A geometry made for this call only.
  shape(geo:T.BufferGeometry,at:Vec,color:number,scale:Vec=[1,1,1],turn?:Vec){this.add(geo,at,scale,color,turn);geo.dispose();return this}
  mesh(material:T.Material){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    if((material as T.MeshStandardMaterial).userData.finished)geo.setAttribute('finish',new T.Float32BufferAttribute(this.look,3))
    geo.setIndex(this.index)
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    return mesh
  }
}
// Frees everything below a game's root. Nothing in a game scene is shared
// with the city, so geometry, materials and textures all go.
export function discard(root:T.Object3D){
  root.removeFromParent()
  const materials=new Set<T.Material>()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    o.geometry.dispose()
    for(const x of [o.material].flat() as T.Material[])materials.add(x)
  })
  for(const x of materials){(x as T.MeshStandardMaterial).map?.dispose();x.dispose()}
}
export function canvas(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  const sheet=document.createElement('canvas')
  sheet.width=w;sheet.height=h
  draw(sheet.getContext('2d')!)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
// A soft dark patch that stands in for a cast shadow. The city's shadow map
// is cached and does not know about moving game props.
export function patch(size:[number,number]){
  const map=canvas(64,64,g=>{
    const fade=g.createRadialGradient(32,32,4,32,32,32)
    fade.addColorStop(0,'#000c');fade.addColorStop(.55,'#0008');fade.addColorStop(1,'#0000')
    g.fillStyle=fade;g.fillRect(0,0,64,64)
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(...size).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  mesh.renderOrder=2
  return mesh
}
// Surface patterns for Kit.finish. Noise sits in the object's own space, so a
// merged mesh of many materials still costs one draw.
export const grain={plain:0,wood:1,crust:2,brushed:3,meat:4,glow:5,bread:6}
export function finished(){
  const paint=new T.MeshStandardMaterial({vertexColors:true})
  paint.userData.finished=true
  paint.customProgramCacheKey=()=>'game-finish'
  paint.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 finish;varying vec3 vFinish;varying vec3 vPart;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;vPart=position;')
    s.fragmentShader=`
      varying vec3 vFinish;varying vec3 vPart;
      float partHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float partNoise(vec3 x){
        vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(partHash(i),partHash(i+vec3(1,0,0)),f.x),mix(partHash(i+vec3(0,1,0)),partHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(partHash(i+vec3(0,0,1)),partHash(i+vec3(1,0,1)),f.x),mix(partHash(i+vec3(0,1,1)),partHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float grain=floor(vFinish.z+.5),wear=0.;
      vec3 part=vPart+7.;
      if(grain==1.){
        float bend=partNoise(part*vec3(1.6,3.,5.))*.6;
        float line=partNoise(vec3(part.x*2.4,part.y*30.,(part.z+bend*.05)*88.));
        wear=partNoise(part*vec3(9.,9.,14.));
        diffuseColor.rgb*=mix(.74,1.1,line)*mix(.9,1.06,wear);
      }else if(grain==2.){
        float bake=partNoise(part*26.)*.65+partNoise(part*90.)*.35;
        float top=smoothstep(-.35,.8,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
        diffuseColor.rgb*=mix(vec3(1.34,1.3,1.2),mix(vec3(1.06,.92,.74),vec3(.6,.4,.25),smoothstep(.3,.8,bake)),top);
      }else if(grain==3.){
        wear=partNoise(part*vec3(5.,240.,5.))*.6+partNoise(part*8.)*.4;
        diffuseColor.rgb*=mix(.88,1.06,wear);
      }else if(grain==4.){
        float fibre=partNoise(part*vec3(34.,75.,34.)),char=partNoise(part*17.+3.);
        diffuseColor.rgb*=mix(vec3(.5,.36,.28),vec3(1.3,1.12,.95),fibre)*mix(1.12,.42,smoothstep(.5,.86,char));
      }else if(grain==6.){
        float spot=partNoise(part*vec3(46.,60.,60.));
        diffuseColor.rgb*=mix(vec3(1.06),vec3(.62,.42,.26),smoothstep(.62,.84,spot));
      }`).replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vFinish.x+(grain==3.?(wear-.5)*.22:grain==1.?(.5-wear)*.2:0.),.04,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vFinish.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(grain==5.)totalEmissiveRadiance+=diffuseColor.rgb*(1.1+.5*partNoise(part*70.));')
  }
  return paint
}
