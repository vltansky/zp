import {Matrix4,Vector3} from 'three'

// Instanced traffic changes draw slots at every LOD switch. Track the simulation
// object instead, retaining only the nearest moving bodies in the shader.
const slots=6
export class VehicleMotion{
  private history=new WeakMap<object,{pose:Matrix4,frame:number}>()
  private frame=0
  private ranges=new Float32Array(slots)
  private local=Array.from({length:slots},()=>new Matrix4())
  private previous=Array.from({length:slots},()=>new Matrix4())
  private extent=Array.from({length:slots},()=>new Vector3())
  private count={value:0}
  uniforms={movingCount:this.count,bodyLocal:{value:this.local},oldBody:{value:this.previous},bodyExtent:{value:this.extent}}
  start(){
    this.frame++
    this.count.value=0
  }
  track(id:object,pose:Matrix4,range:number,x:number,y:number,z:number){
    if(range>55)return
    const last=this.history.get(id)
    if(!last){this.history.set(id,{pose:pose.clone(),frame:this.frame});return}
    const a=pose.elements,b=last.pose.elements
    const travel=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2
    if(last.frame===this.frame-1&&travel<25&&(travel>.000001||Math.abs(a[0]-b[0])+Math.abs(a[2]-b[2])>.001)){
      let i=this.count.value
      const full=i===slots
      if(full){
        i=0
        for(let j=1;j<slots;j++)if(this.ranges[j]>this.ranges[i])i=j
      }else this.count.value++
      if(!full||range<this.ranges[i]){
        this.ranges[i]=range
        this.local[i].copy(pose).invert()
        this.previous[i].copy(last.pose)
        this.extent[i].set(x,y,z)
      }
    }
    last.pose.copy(pose)
    last.frame=this.frame
  }
  prepare(cameraWorld:Matrix4,lastView:Matrix4){
    for(let i=0;i<this.count.value;i++){
      this.local[i].multiply(cameraWorld)
      this.previous[i].premultiply(lastView)
    }
  }
}

export const vehicleReprojection=`
uniform int movingCount;
uniform mat4 bodyLocal[${slots}],oldBody[${slots}];
uniform vec3 bodyExtent[${slots}];
vec3 previousPoint(vec3 p){
  // Reconstructed depth excludes occluders. Leave the road below the tyres
  // and the background behind each vehicle on the camera-only path.
  if(p.z> -65.)for(int i=0;i<${slots};i++){
    if(i>=movingCount)break;
    vec3 q=(bodyLocal[i]*vec4(p,1.)).xyz;
    if(q.y>.075&&all(lessThan(abs(q),bodyExtent[i])))
      return (oldBody[i]*vec4(q,1.)).xyz;
  }
  return (previousView*vec4(p,1.)).xyz;
}
`
