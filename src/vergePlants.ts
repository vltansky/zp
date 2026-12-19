import * as T from 'three'
import {courtyardFlowers,type Species} from './herbaceous.ts'
import {plantGeometry} from './petals.ts'
import {inArea,type World} from './geography.ts'
import {terrainStep,terrainY} from './lawnField.ts'
import {HOME} from './profiles.ts'

const protectedAreas=new Set(['pitch','sand','playground','water','parking','flowerbed','pedestrian'])

function material(from:number,to:number){
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // Both stands share one program; the fade range is a uniform.
  const fade={value:new T.Vector2(+from.toFixed(1),+to.toFixed(1))}
  m.customProgramCacheKey=()=>'petals'
  m.onBeforeCompile=shader=>{
    // Shrink around the root before the camera square or home page changes.
    // Bias thin leaves toward skylight without flattening petal creases.
    shader.uniforms.petalFade=fade
    shader.vertexShader='uniform vec2 petalFade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed*=1.-smoothstep(petalFade.x,petalFade.y,distance(cameraPosition.xz,instanceMatrix[3].xz));`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(normal+mat3(viewMatrix)*vec3(0.,.78,0.));`)
  }
  return m
}

export function vergePlants(w:World){
  const group=new T.Group()
  const templates=new Map<string,T.BufferGeometry>()
  const rotation=new T.Matrix4(),tone=new T.Color()
  function stand(kind:Species,mat:T.Material,capacity:number,reduced=false){
    const name=reduced?kind+'-far':kind
    if(!templates.has(name))templates.set(name,plantGeometry(kind,reduced))
    const mesh=new T.InstancedMesh(templates.get(name)!,mat,capacity)
    mesh.name=name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow=true
    mesh.count=0
    group.add(mesh)
    return mesh
  }
  function put(mesh:T.InstancedMesh,x:number,y:number,z:number,angle:number,scale:number){
    const a=Math.cos(angle)*scale,b=Math.sin(angle)*scale
    rotation.set(a,0,b,x,0,scale,0,y,-b,0,a,z,0,0,0,1)
    const gain=.91+.19*Math.cos(37*x+8*z)
    mesh.setMatrixAt(mesh.count,rotation)
    mesh.setColorAt(mesh.count++,tone.setRGB(gain,gain*(1+.18*Math.sin(17*z)),gain))
  }

  const home=w.city.buildings.find(b=>b.id===HOME)
  const bedMaterial=material(12,21)
  const flowers=home?courtyardFlowers(home.p):[]
  const beds=new Map([...new Set(flowers.map(f=>f.species))].map(kind=>{
    const capacity=flowers.filter(f=>f.species===kind).length
    return [kind,[stand(kind,bedMaterial,capacity),stand(kind,bedMaterial,capacity,true)]]
  }))
  const roots=flowers.map(({species,x,z,lift,angle,scale})=>{
    // The tyre soil follows the building's DEM sample. Outside the rim
    // match the actual triangles under each stem, including the tile seam.
    const u=Math.floor(x/terrainStep)*terrainStep,v=Math.floor(z/terrainStep)*terrainStep
    const y=lift?w.height(x,z)+lift:terrainY(x-u,z-v,1,i=>w.height(u+i%2*terrainStep,v+(i>>1)*terrainStep))
    return {pair:beds.get(species)!,x,y:y-.009,z,angle,scale}
  })

  const wild=material(4,7.6)
  const species=['plantain','foxtail','daisy'] as const
  const patches=new Map(species.map(kind=>[kind,stand(kind,wild,256)]))
  const groups=[...patches.values(),...[...beds.values()].flat()]
  function reset(cx:number,cz:number){
    for(const mesh of groups)mesh.count=0
    // Full petals within the camera square and its neighbours. Keep the
    // same stems until the 21 m fade plus half the square diagonal.
    for(const {pair,x,y,z,angle,scale} of roots){
      const d=(x-cx)**2+(z-cz)**2
      if(d<24**2)put(pair[d<7**2?0:1],x,y,z,angle,scale)
    }
  }
  function add(kind:typeof species[number],x:number,y:number,z:number,seed:number){
    const c=w.near(x,z)
    if(c.areas.some(a=>protectedAreas.has(a.type)&&inArea(x,z,a))||
      c.covers.some(a=>(a.kind==='pitch'||a.kind==='playground')&&inArea(x,z,{type:a.kind,p:a.p}))||
      w.wall(x,z,.22))return
    const mesh=patches.get(kind)!
    if(mesh.count===mesh.instanceMatrix.count)return
    const scale=(.72+.42*(seed>>>8)/255)*(kind==='daisy'?.61:1)
    put(mesh,x,y-.009,z,seed*.387,scale)
  }
  function finish(){
    for(const mesh of groups){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.clearUpdateRanges()
      mesh.instanceColor!.addUpdateRange(0,mesh.count*3)
      mesh.instanceColor!.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  return {group,reset,add,finish}
}
