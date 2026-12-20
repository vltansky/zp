import * as T from 'three'
import type {Drink} from './cafeSeats.ts'

// Tint the grazing rays in the existing lighting pass. A transmission pass
// would redraw the street for glass even when window reflections are cached.
function glassMaterial(){
  const material=new T.MeshStandardMaterial({color:0xe4ecea,roughness:.08,transparent:true,
    opacity:.19,depthWrite:false,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float edge=pow(1.-clamp(abs(dot(normal,eye)),0.,1.),3.);
      vec3 ray=refract(-eye,normal,0.67);
      outgoingLight*=mix(vec3(.61,.83,.87),vec3(1.),abs(ray.y));
      outgoingLight+=edge*vec3(.42,.60,.65);
      vec3 rayOut=reflect(-eye,normal);
      float strip=pow(max(0.,dot(rayOut,normalize(vec3(-.68,.21,.7)))),48.);
      float sky=smoothstep(.32,.85,rayOut.y);
      outgoingLight+=(.8*strip+.22*sky)*vec3(.82,.93,1.);
      diffuseColor.a+=.56*edge+.18*strip;
      #include <opaque_fragment>
    `)
  }
  return material
}

// Foam follows the projected surface, so the two scales of pores stay
// attached while the ring vertices move. Fade subpixel pores before aliasing.
function beerFinish(material:T.MeshStandardMaterial,foam:boolean){
  material.customProgramCacheKey=()=>foam?'cafe-head':'cafe-lager'
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 brew;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      brew=position;
    `)
    shader.fragmentShader=varying+`
      float pores(vec2 p){
        vec2 cell=floor(p);
        vec2 jitter=fract(sin(vec2(dot(cell,vec2(11.7,71.1)),dot(cell,vec2(31.2,18.7))))*4375.5);
        float r=length(fract(p)-.5-(jitter-.5)*.48);
        float aa=clamp(length(fwidth(p))*.5,.001,.25);
        float radius=.05+.19*jitter.x;
        return (1.-smoothstep(radius-aa,radius+aa,r))*(1.-smoothstep(.12,.65,aa*2.));
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',foam?`
      float large=pores(brew.xz*246.);
      float fine=pores(brew.xz*725.);
      float edge=smoothstep(.035,.041,length(brew.xz));
      float cluster=sin(brew.x*526.)*sin(brew.z*439.);
      outgoingLight*=1.-(.24+.15*cluster)*large-.21*fine-.2*edge;
      #include <opaque_fragment>
    `:`
      vec3 eye=normalize(vViewPosition);
      float chord=abs(dot(normal,eye));
      float gold=smoothstep(.012,.135,brew.y);
      vec2 side=vec2(atan(brew.z,brew.x)*.041,brew.y);
      float bubbles=pores(side*200.+vec2(0.,sin(side.x*99.)));
      outgoingLight*=mix(vec3(.73,.41,.22),vec3(1.38,1.24,.69),gold);
      outgoingLight+=vec3(.34,.132,.009)*(.2+.8*gold)*(1.-.72*chord);
      outgoingLight+=bubbles*vec3(.24,.15,.06);
      #include <opaque_fragment>
    `)
  }
}

// Two rings per layer. Project world up into the vessel and intersect the
// level plane with its inner wall. Near empty, only a circular segment is wet.
function layer(color:number,roughness:number){
  const n=48,geometry=new T.BufferGeometry(),indices:number[]=[]
  const points=new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    indices.push(i,i+n,j,j,i+n,j+n)
    if(i>0&&j)indices.push(0,i,j,n,n+j,n+i)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',points)
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}))
  // The first frame may contain just a sliver. Bound all later refills too.
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.075,0),.1)
  function update(up:T.Vector3,r:number,bottom:number,low:number,high:number){
    const slope=Math.hypot(up.x,up.z),angle=Math.atan2(up.z,up.x)
    const arc=Math.acos(T.MathUtils.clamp((bottom*up.y-high)/Math.max(1e-8,slope*r),-1,1))
    for(let i=0;i<n;i++){
      const a=angle+Math.PI+arc*(2*i/(arc===Math.PI?n:n-1)-1)
      const x=r*Math.cos(a),z=r*Math.sin(a),d=x*up.x+z*up.z
      points.setXYZ(i,x,Math.max(bottom,(low-d)/up.y),z)
      points.setXYZ(i+n,x,Math.max(bottom,(high-d)/up.y),z)
    }
    points.needsUpdate=true
    geometry.computeVertexNormals()
  }
  return {mesh,update}
}

export function vessel(drink:Drink){
  const group=new T.Group(),beer=drink==='beer'
  const r=beer?.043:.04,h=beer?.15:.072,bottom=beer?.012:.006
  const material=beer?glassMaterial():new T.MeshStandardMaterial({color:0xf4f0e6,roughness:.35,side:T.DoubleSide})
  const wall=new T.Mesh(new T.CylinderGeometry(r,r,h,48,1,true),material)
  wall.position.y=h/2
  const base=new T.Mesh(new T.CylinderGeometry(r*.94,r*.94,bottom,32),material)
  base.position.y=bottom/2
  const handle=new T.Mesh(new T.TorusGeometry(beer?.035:.019,beer?.007:.005,8,20,Math.PI),material)
  handle.rotation.z=-Math.PI/2
  handle.position.set(r,h*.55,0)
  const rim=new T.Mesh(new T.TorusGeometry(r-.001,.0016,8,48),material)
  rim.rotation.x=Math.PI/2
  rim.position.y=h
  const liquid=layer(beer?0xc98318:0x3b2414,.25),foam=layer(beer?0xf4ead2:0x9a6a43,.78)
  foam.mesh.name='Foam'
  group.add(wall,base,handle,rim,liquid.mesh,foam.mesh)
  if(beer){
    beerFinish(liquid.mesh.material,false)
    beerFinish(foam.mesh.material,true)
    // Molded foot and a rounded return under the thick base.
    const foot=new T.Mesh(new T.LatheGeometry([
      new T.Vector2(.035,.001),new T.Vector2(.041,.001),new T.Vector2(.043,.003),
      new T.Vector2(.043,.009),new T.Vector2(.041,.015)
    ],48),material)
    group.add(foot)
    const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,4),material,112)
    for(let i=0;i<drops.count;i++){
      const a=i*2.4,size=.00035+.00023*(i%6)
      drops.setMatrixAt(i,new T.Matrix4().makeScale(size,size*1.4,size)
        .setPosition(r*Math.cos(a),.02+(i*37%113)*.001,r*Math.sin(a)))
    }
    const detail=new T.LOD()
    detail.addLevel(drops,0).addLevel(new T.Group(),2.5)
    group.add(detail)
  }
  const up=new T.Vector3(),inverse=new T.Quaternion()
  let last=-1,tilt=-1
  function fill(level:number,q:T.Quaternion){
    up.set(0,1,0).applyQuaternion(inverse.copy(q).invert())
    // Yaw alone leaves an upright surface unchanged.
    if(last===level&&tilt===1&&up.y===1)return
    last=level;tilt=up.y
    liquid.mesh.visible=level>0
    foam.mesh.visible=level>.02
    const radius=r-.002,edge=radius*Math.hypot(up.x,up.z)
    const top=Math.min((bottom+h*.87*level)*up.y,h*up.y-edge-.001)
    const head=Math.min(beer?.012:.002,h*level*.35)
    liquid.update(up,radius,bottom,-1,top-head)
    foam.update(up,radius,bottom,top-head,top)
  }
  return {group,fill,h,r,grip:new T.Vector3(beer?.078:.059,h*.55,0)}
}
