// Keep a bounded sample of actual open railings as street tiles stream in.
export const railings=new Map<string,{x:number;y:number;z:number;yaw:number}>()
export function railing(x:number,y:number,z:number,yaw:number){
  const key=Math.round(x*10)+','+Math.round(y*10)+','+Math.round(z*10)
  if(railings.has(key))return
  if(railings.size>=1800)railings.delete(railings.keys().next().value!)
  railings.set(key,{x,y,z,yaw})
}
