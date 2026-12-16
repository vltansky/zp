import * as T from 'three'
import type {Tower} from './aprilPlan.ts'
import {nightPower} from './lampGlow.ts'
import {batches,type Batches} from './masonry.ts'

// Only the two landmark towers gets a wash. Reuse both material variants across
// reloads and LOD swaps, leaving glass on its independent occupancy schedule.
const variants=new WeakMap<T.MeshStandardMaterial,Map<Tower['number'],T.MeshStandardMaterial>>()

export function illuminated(source:T.MeshStandardMaterial,t:Tower,y:number){
  const pair=variants.get(source)??new Map<Tower['number'],T.MeshStandardMaterial>()
  if(pair.has(t.number))return pair.get(t.number)!
  const material=source.clone()
  const [x,z]=t.center
  const corners=t.foot.map(([u,v])=>new T.Vector2(u-x,v-z))
  material.onBeforeCompile=shader=>{
    shader.uniforms.cornerOffsets={value:corners}
    shader.uniforms.towerBase={value:new T.Vector3(x,y,z)}
    shader.uniforms.nightPower=nightPower
    shader.vertexShader='uniform vec3 towerBase; varying vec3 towerPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      towerPoint=position-towerBase;
    `)
    shader.fragmentShader=`
      uniform vec2 cornerOffsets[4];
      uniform float nightPower;
      varying vec3 towerPoint;
    `+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(nightPower>0.){
        float h=towerPoint.y;
        float d=30.,center=30.;
        for(int i=0;i<4;i++){
          d=min(d,length(towerPoint.xz-cornerOffsets[i]));
          vec2 middle=.5*(cornerOffsets[i]+cornerOffsets[(i+1)%4]);
          center=min(center,length(towerPoint.xz-middle));
        }
        float start=h<21.3?14.2:21.3;
        float rise=clamp(h-start,0.,7.2);
        float width=1.+rise*.24;
        float beam=exp(-d*d/(width*width))*9./(1.+rise*1.06);
        float fascia=smoothstep(13.8,14.4,h)*(1.-smoothstep(28.5,29.3,h));
        float crown=exp(-pow(abs(h-29.36)*.93,2.)-.48*center*center);
        float rim=smoothstep(37.6,38.2,h)*(1.-smoothstep(38.9,39.7,h));
        float spire=smoothstep(38.2,39.6,h)*(1.-smoothstep(40.,46.,h));
        float lantern=smoothstep(31.1,31.8,h)*(1.-smoothstep(36.8,38.3,h))*smoothstep(1.8,2.45,length(towerPoint.xz));
        vec3 gold=vec3(1.,.32,.051)*((.092+beam)*fascia+10.*crown+1.7*spire);
        totalEmissiveRadiance+=nightPower*diffuseColor.rgb*(gold+vec3(4.3,3.1,1.63)*lantern+vec3(.18,.38,1.68)*rim);
      }
    `)
  }
  variants.set(source,pair)
  pair.set(t.number,material)
  return material
}

export function towerStone(group:T.Group,b:Batches,t:Tower,y:number,cast:boolean,draw:(parts:Batches)=>void){
  const {plain,stucco}=batches()
  draw({...b,plain,stucco})
  const walls=new T.Group()
  plain.add(walls,cast)
  stucco.add(walls,cast)
  for(const m of walls.children){
    if(m instanceof T.Mesh&&m.material instanceof T.MeshStandardMaterial)m.material=illuminated(m.material,t,y)
  }
  if(typeof document==='undefined')walls.userData.tower={t,y}
  group.add(walls)
}
