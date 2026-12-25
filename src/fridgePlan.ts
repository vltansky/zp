import type {MapDetail} from './mapDetail.ts'

// Glass-door drink fridges stood out on the pavement beside the kiosks in
// every August 2016 panorama of the district, with a steel cage around some.
export const fridgeSize={width:.7,depth:.68,height:1.98}

export function streetFridges(id:string,row:[x:number,z:number,angle:number,livery:string][]):MapDetail[]{
  return row.map(([x,z,angle,material],i)=>({id:`${id}/fridge${i}`,kind:'fridge',p:[[x,z]],angle,material}))
}

export function fridgeBlocked(r:MapDetail,x:number,z:number,radius:number){
  const a=r.angle??0,c=Math.cos(a),s=Math.sin(a),dx=x-r.p[0][0],dz=z-r.p[0][1]
  const u=Math.max(0,Math.abs(dx*c+dz*s)-fridgeSize.width/2),v=Math.max(0,Math.abs(dz*c-dx*s)-fridgeSize.depth/2)
  return u*u+v*v<radius*radius
}
