import {BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,Sphere,Vector3,Vector4} from 'three'

// The sky is the sole time source. Minute changes update the two axes in
// place, so a paused render and a streamed replacement see identical hands.
const dial=new Vector4(0,1,0,1)
let last=0
export function setAvenueTime(hour:number){
  const minutes=Math.floor(hour*60+1e-8)%720
  if(last===minutes)return
  last=minutes
  const h=minutes*Math.PI/360,m=minutes*Math.PI/30
  dial.set(Math.sin(h),Math.cos(h),Math.sin(m),Math.cos(m))
}

const brass=new MeshStandardMaterial({name:'clock hands',color:0xffe9b8,emissive:0x614527,roughness:.71})
brass.customProgramCacheKey=()=>'clock-hands'
brass.onBeforeCompile=shader=>{
  shader.uniforms.dial={value:dial}
  shader.vertexShader='uniform vec4 dial;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec2 axis=position.z>0.?dial.zw:dial.xy;
    vec3 transformed=vec3(mat2(axis.y,-axis.x,axis.x,axis.y)*position.xy,position.z);
  `)
}

// All four faces share a single instanced draw on the boulevard.
// The hands move only in the vertex shader, so omit static shadow casters.
export const boulevardHands=new MeshStandardMaterial({name:'boulevard clock hands',color:0x242428,roughness:.8})
boulevardHands.customProgramCacheKey=brass.customProgramCacheKey
boulevardHands.onBeforeCompile=brass.onBeforeCompile
boulevardHands.userData.noShadow=true

export type ClockAnchor=[x:number,y:number,z:number,rotation:number]
export function handGeometry(){
  const geometry=new BufferGeometry()
  const points:number[]=[],indices:number[]=[]
  for(const [w,length,layer] of [[.057,.414,0],[.035,.587,.013]]){
    const n=points.length/3
    points.push(-w,-.102,layer, w,-.102,layer, w,length-.094,layer, 0,length,layer, -w,length-.094,layer)
    indices.push(n,n+1,n+2,n,n+2,n+4,n+4,n+2,n+3)
  }
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // The shader rotates both hands around the hub in one draw. Their
  // initial upright bounds would cull a horizontal minute hand too early.
  geometry.boundingSphere=new Sphere(new Vector3(),.62)
  return geometry
}

export function clockHands(group:Group,anchor:ClockAnchor){
  const [x,y,z,rotation]=anchor
  const mesh=new Mesh(handGeometry(),brass)
  mesh.position.set(x,y,z)
  mesh.rotation.y=rotation
  mesh.userData.clock=anchor
  group.add(mesh)
}
