import {drumBase,lanternHeight,storeyHeight} from './towerProfile.ts'
import * as T from 'three'
import type {Tower} from './aprilPlan.ts'
import {nightPower} from './lampGlow.ts'
import {batches,type Batches} from './masonry.ts'
import {belvedereWash} from './shevchenka24.ts'

// This discriminator survives the worker transfer. Material callbacks do not.
export type LitTower=Tower|'belvedere'

// Only the landmark towers get a wash. Reuse both material variants across
// reloads and LOD swaps, leaving glass on its independent occupancy schedule.
const variants=new WeakMap<T.MeshStandardMaterial,Map<Tower['number'],T.MeshStandardMaterial>>()

export function illuminated(source:T.MeshStandardMaterial,t:LitTower,y:number){
  if(t==='belvedere')return belvedereWash(source,y)
  const pair=variants.get(source)??new Map<Tower['number'],T.MeshStandardMaterial>()
  if(pair.has(t.number))return pair.get(t.number)!
  const material=source.clone()
  const [x,z]=t.center
  const corners=t.foot.map(([u,v])=>new T.Vector2(u-x,v-z))
  // The two new lanterns differ in height. Place the blue strip on the
  // projecting roof edge, keeping the illuminated shafts and spires warm.
  const lanternRim=drumBase+lanternHeight(t.number==='214')
  material.customProgramCacheKey=()=>'tower-light'
  material.onBeforeCompile=shader=>{
    shader.uniforms.lanternRim={value:lanternRim}
    shader.uniforms.storey={value:storeyHeight(t)}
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
      uniform float lanternRim;
      uniform float storey;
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
        float top=storey*8.;
        float start=h<storey*6.?storey*4.:storey*6.;
        float rise=clamp(h-start,0.,7.2);
        float width=.81+rise*.217;
        float beam=exp(-d*d/(width*width))*4.1/(1.+rise*1.36);
        float fascia=smoothstep(-.42,.13,h-storey*4.)*(1.-smoothstep(.02,.82,h-top));
        float edge=exp(-pow(abs(h-top-.35)*1.67,2.));
        float crest=exp(-pow(abs(h-top-1.11)*.91,2.)-.39*center*center);
        float rim=smoothstep(lanternRim-.61,lanternRim-.12,h)*(1.-smoothstep(lanternRim+.87,lanternRim+1.16,h));
        float spire=smoothstep(lanternRim+.86,40.16,h)*(1.-smoothstep(40.5,45.8,h));
        float lantern=smoothstep(31.29,32.,h)*(1.-smoothstep(37.61,lanternRim,h))*smoothstep(1.8,2.45,length(towerPoint.xz));
        vec3 walls=vec3(1.,.41,.077)*(.014+(.055+beam)*fascia+1.3*spire);
        // Uplights graze vertical stone. Upward-facing ledges remain in
        // shadow, separating the cornice bands before the HDR bloom pass.
        float up=dot(normal,viewMatrix[1].xyz);
        float wash=.76-.54*up;
        vec3 crown=vec3(1.,.63,.081)*(.86*edge+3.6*crest)+vec3(1.16,.72,.32)*lantern;
        totalEmissiveRadiance+=nightPower*diffuseColor.rgb*(walls+crown*wash+vec3(.049,.21,2.45)*rim);
      }
    `)
  }
  variants.set(source,pair)
  pair.set(t.number,material)
  return material
}

export function towerStone(group:T.Group,b:Batches,t:LitTower,y:number,cast:boolean,draw:(parts:Batches)=>void){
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
