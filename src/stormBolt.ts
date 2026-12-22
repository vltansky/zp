import * as T from 'three'
import type {Strike} from './storm.ts'

// A distant bolt: one jagged ribbon with two branches, rewritten once per
// strike. Buildings hide it through the depth buffer. It stays inside the far
// plane, so a remote strike is drawn nearer and proportionally smaller.
const reach=1150,links=16,ribbons=3
export function stormBolt(random:()=>number=Math.random){
  const positions=new T.BufferAttribute(new Float32Array(ribbons*(links+1)*2*3),3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  const index:number[]=[]
  for(let r=0;r<ribbons;r++)for(let i=0;i<links;i++){
    const a=(r*(links+1)+i)*2
    index.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  geometry.setIndex(index)
  const light={value:0}
  // Written into the HDR buffer above 1, so the night bloom widens it.
  const material=new T.ShaderMaterial({uniforms:{light},transparent:true,side:T.DoubleSide,
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float light;
      void main(){
        gl_FragColor=vec4(vec3(2.6,2.9,3.6),light);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Lightning';mesh.frustumCulled=false;mesh.visible=false
  const point=new T.Vector3()
  const put=(r:number,i:number,width:number,u:number,v:number)=>{
    const k=(r*(links+1)+i)*2
    positions.setXYZ(k,point.x-u*width,point.y,point.z-v*width)
    positions.setXYZ(k+1,point.x+u*width,point.y,point.z+v*width)
  }
  function strike({distance,bearing}:Strike,eye:T.Vector3){
    const d=Math.min(distance,reach),scale=d/distance,top=1150*scale
    const x=eye.x+Math.sin(bearing)*d,z=eye.z-Math.cos(bearing)*d
    // Across the line of sight, so the ribbon always faces the player.
    const u=Math.cos(bearing),v=Math.sin(bearing),width=2.3*Math.sqrt(scale)
    const kink=()=>(random()-.5)*95*scale
    let drift=(random()-.5)*260*scale,rise=top
    const nodes:number[][]=[]
    for(let i=0;i<=links;i++){
      point.set(x+u*drift,rise+eye.y-20,z+v*drift)
      nodes.push([drift,rise])
      put(0,i,width*(1-.35*i/links),u,v)
      drift+=kink();rise=top*(1-(i+1)/links)
    }
    for(let r=1;r<ribbons;r++){
      const from=2+Math.floor(random()*7),lean=(random()<.5?-1:1)*(30+random()*45)*scale
      ;[drift,rise]=nodes[from]
      for(let i=0;i<=links;i++){
        point.set(x+u*drift,rise+eye.y-20,z+v*drift)
        put(r,i,width*.5*(1-i/links),u,v)
        drift+=lean*.42+kink()*.42;rise-=top*(.018+random()*.022)
      }
    }
    positions.needsUpdate=true
  }
  return {mesh,strike,frame(flash:number){
    light.value=Math.min(1,flash*1.6)
    mesh.visible=flash>.03
  }}
}
