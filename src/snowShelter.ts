import type {World} from './geography.ts'
import type {Shelter} from './places/place.ts'

// Four inward-facing edge equations and the vertical limits of each room.
// Typed arrays stay shared when Three clones its built-in material uniforms.
const capacity=8,stride=20
const planes=new Float32Array(capacity*stride)
export const snowRooms={value:planes}
let source:World['rooms']|undefined,known=-1
let roofs:Shelter[]=[]
let lastX=Infinity,lastZ=Infinity,active=0

export function nearbyRoofs(rooms:World['rooms']|undefined,x:number,z:number){
  if(!rooms)return 0
  if(source!==rooms||known!==rooms.size){
    source=rooms;known=rooms.size
    roofs=Array.from(rooms.values()).flatMap(room=>room.shelters??[])
  }else if(Math.abs(lastX-x)<32&&Math.abs(lastZ-z)<32)return active
  lastX=x;lastZ=z
  let count=0
  for(const {corners,floor,roof,slope=0} of roofs){
    const [cx,cz]=corners[0]
    if(Math.abs(cx-x)>220||Math.abs(cz-z)>220)continue
    const start=count++*stride
    for(let i=0;i<4;i++){
      const [a,b]=corners[i],[c,d]=corners[(i+1)%4],[u,v]=corners[(i+2)%4]
      const scale=Math.sign((b-d)*(u-a)+(c-a)*(v-b))/Math.hypot(c-a,d-b)
      const nx=(b-d)*scale,nz=(c-a)*scale,k=start+4*i
      planes[k]=nx;planes[k+1]=nz;planes[k+2]=-nx*a-nz*b
    }
    planes[start+16]=floor-.25;planes[start+17]=roof-.025;planes[start+18]=slope
    if(count===capacity)break
  }
  active=count
  return count
}

export const snowShelter=`
uniform vec4 snowRule;
uniform vec4 snowRooms[${capacity*5}];
bool underRoof(vec3 p){
  for(int i=0;i<int(snowRule.z);i++){
    int k=5*i;
    vec3 limits=snowRooms[k+4].xyz;
    vec3 q=vec3(p.xz,1.);
    float side=min(dot(q,snowRooms[k].xyz),dot(q,snowRooms[k+2].xyz));
    float endGap=min(dot(q,snowRooms[k+1].xyz),dot(q,snowRooms[k+3].xyz));
    if(min(side,endGap)>=-.015 && p.y>=limits.x && p.y<limits.y+side*limits.z)return true;
  }
  return false;
}
`
