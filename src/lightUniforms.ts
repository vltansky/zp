// Three sends every light and shadow setting again after each shader switch:
// about fifty values, some two hundred times a frame. A shader keeps what it
// was sent, and most settings change rarely or never. Read each group of
// settings once per picture and send it only to shaders with an older copy.
interface Uniform {id:string|number;setValue(gl:unknown,value:unknown,textures?:unknown):void}
export interface Uniforms {seq:Uniform[]}
interface Seen {frame:number;version:number;numbers:number[]}

const groups=new Set(['directionalLights','directionalLightShadows','directionalShadowMatrix','spotLights','spotLightShadows',
  'spotLightMatrix','pointLights','pointLightShadows','pointShadowMatrix','hemisphereLights','ambientLightColor'])
// A lamp that is off adds nothing wherever it stands. Its place turns with the
// camera, so without this rule it would be sent on every frame of the day.
const lamps=new Set(['spotLights','pointLights'])

function read(value:unknown,out:number[]){
  if(typeof value==='number')out.push(value)
  else if(typeof value==='boolean')out.push(+value)
  else if(value&&typeof value==='object')for(const key in value)read((value as Record<string,unknown>)[key],out)
}
const dark=(value:unknown)=>Array.isArray(value)&&
  value.every(({color}:{color?:{r:number;g:number;b:number}})=>color&&!color.r&&!color.g&&!color.b)

// The frame number must grow before the lights of each picture are set up.
export function lightUniforms(frame:()=>number){
  const seen=new WeakMap<object,Seen>()
  let scratch:number[]=[]
  const version=(value:object,id:string)=>{
    const now=frame(),last=seen.get(value)
    if(last?.frame===now)return last.version
    scratch.length=0
    if(lamps.has(id)&&dark(value))scratch.push(value instanceof Array?value.length:0)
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
      if(!groups.has(id))continue
      const send=uniform.setValue
      let sent:unknown,at=-1
      uniform.setValue=function(gl,value,textures){
        const now=version(value as object,id)
        if(sent===value&&at===now)return
        send.call(this,gl,value,textures)
        sent=value;at=now
      }
    }
  }
}
