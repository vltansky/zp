// Three sends every light and shadow setting again after each shader switch:
// about fifty values, some two hundred times a frame. A shader keeps what it
// was sent, and most settings change rarely or never. Read each group of
// settings once per picture and send it only to shaders with an older copy.
interface Uniform {id:string|number;setValue(gl:unknown,value:unknown,textures?:unknown):void}
export interface Uniforms {seq:Uniform[]}
interface Seen {frame:number;version:number;numbers:number[]}

type Reader=(value:unknown,out:number[])=>void
type Vec2={x:number;y:number}
type Vec3={x:number;y:number;z:number}
type RGB={r:number;g:number;b:number}
type Mat4={elements:ArrayLike<number>}
type DirLight={direction:Vec3;color:RGB}
type SpotLight={color:RGB;position:Vec3;direction:Vec3;distance:number;coneCos:number;penumbraCos:number;decay:number}
type PointLight={color:RGB;position:Vec3;decay:number;distance:number}
type HemiLight={direction:Vec3;skyColor:RGB;groundColor:RGB}
type Shadow={shadowIntensity:number;shadowBias:number;shadowNormalBias:number;shadowRadius:number;shadowMapSize:Vec2}
type PointShadow=Shadow&{shadowCameraNear:number;shadowCameraFar:number}

function readNumbers(value:unknown,out:number[]){
  const arr=value as ArrayLike<number>
  for(let i=0;i<arr.length;i++)out.push(arr[i])
}
function readMatrices(value:unknown,out:number[]){
  const arr=value as Mat4[]
  for(let i=0;i<arr.length;i++){
    const e=arr[i].elements
    for(let j=0;j<16;j++)out.push(e[j])
  }
}
function readDirectionalLights(value:unknown,out:number[]){
  const arr=value as DirLight[]
  for(let i=0;i<arr.length;i++){
    const l=arr[i],d=l.direction,c=l.color
    out.push(d.x,d.y,d.z,c.r,c.g,c.b)
  }
}
function readShadows(value:unknown,out:number[]){
  const arr=value as Shadow[]
  for(let i=0;i<arr.length;i++){
    const s=arr[i],sz=s.shadowMapSize
    out.push(s.shadowIntensity,s.shadowBias,s.shadowNormalBias,s.shadowRadius,sz.x,sz.y)
  }
}
function readSpotLights(value:unknown,out:number[]){
  const arr=value as SpotLight[]
  for(let i=0;i<arr.length;i++){
    const l=arr[i],c=l.color,p=l.position,d=l.direction
    out.push(c.r,c.g,c.b,p.x,p.y,p.z,d.x,d.y,d.z,l.distance,l.coneCos,l.penumbraCos,l.decay)
  }
}
function readPointLights(value:unknown,out:number[]){
  const arr=value as PointLight[]
  for(let i=0;i<arr.length;i++){
    const l=arr[i],c=l.color,p=l.position
    out.push(c.r,c.g,c.b,p.x,p.y,p.z,l.decay,l.distance)
  }
}
function readPointShadows(value:unknown,out:number[]){
  const arr=value as PointShadow[]
  for(let i=0;i<arr.length;i++){
    const s=arr[i],sz=s.shadowMapSize
    out.push(s.shadowIntensity,s.shadowBias,s.shadowNormalBias,s.shadowRadius,sz.x,sz.y,s.shadowCameraNear,s.shadowCameraFar)
  }
}
function readHemiLights(value:unknown,out:number[]){
  const arr=value as HemiLight[]
  for(let i=0;i<arr.length;i++){
    const l=arr[i],d=l.direction,s=l.skyColor,g=l.groundColor
    out.push(d.x,d.y,d.z,s.r,s.g,s.b,g.r,g.g,g.b)
  }
}

const readers=new Map<string,Reader>([
  ['directionalLights',readDirectionalLights],
  ['directionalLightShadows',readShadows],
  ['directionalShadowMatrix',readMatrices],
  ['spotLights',readSpotLights],
  ['spotLightShadows',readShadows],
  ['spotLightMatrix',readMatrices],
  ['pointLights',readPointLights],
  ['pointLightShadows',readPointShadows],
  ['pointShadowMatrix',readMatrices],
  ['hemisphereLights',readHemiLights],
  ['ambientLightColor',readNumbers]
])

// A lamp that is off adds nothing wherever it stands. Its place turns with the
// camera, so without this rule it would be sent on every frame of the day.
function dark(value:unknown){
  if(!Array.isArray(value))return false
  for(let i=0;i<value.length;i++){
    const c=(value[i] as {color?:RGB})?.color
    if(!c||c.r||c.g||c.b)return false
  }
  return true
}

// The frame number must grow before the lights of each picture are set up.
export function lightUniforms(frame:()=>number){
  const seen=new WeakMap<object,Seen>()
  let scratch:number[]=[]
  const version=(value:object,read:Reader,isLamp:boolean)=>{
    const now=frame(),last=seen.get(value)
    if(last?.frame===now)return last.version
    scratch.length=0
    if(isLamp&&dark(value))scratch.push(Array.isArray(value)?value.length:0)
    else read(value,scratch)
    if(!last){
      seen.set(value,{frame:now,version:0,numbers:scratch})
      scratch=[]
      return 0
    }
    last.frame=now
    const {numbers}=last
    let i=0
    while(i<scratch.length&&numbers[i]===scratch[i])i++
    if(i<scratch.length||numbers.length!==scratch.length){
      last.numbers=scratch;scratch=numbers;last.version++
    }
    return last.version
  }
  // Call once for each linked shader.
  return (uniforms:Uniforms)=>{
    for(const uniform of uniforms.seq){
      const id=String(uniform.id)
      const read=readers.get(id)
      if(!read)continue
      const isLamp=id==='spotLights'||id==='pointLights'
      const send=uniform.setValue
      let sent:unknown,at=-1
      uniform.setValue=function(gl,value,textures){
        const now=version(value as object,read,isLamp)
        if(sent===value&&at===now)return
        send.call(this,gl,value,textures)
        sent=value;at=now
      }
    }
  }
}
