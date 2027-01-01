import type {Point} from '../../types.ts'

// The electric transport office and the boiler house beside it, Шкільна, 2.
// Measured on street panoramas of July 2015. See docs/places/shkilna.md.
export const office=354362963,boiler=354362948

// Metres along the street wall from the north-western corner.
export const lowEnd=32,lowHeight=5.5,hallHeight=8.5
// Four sight lines cross within 5 cm at this point behind the hall.
export const chimney={p:[3416.7,2442.9] as Point,height:29,foot:1.75,mouth:1.25}
export const pipe={from:12.5,to:60,out:2.6,radius:.36,lift:.95,loop:[42.5,46.2] as const,rise:1.75}

// Local frame of the long street wall: along from the north-west, out to the street.
export function streetFrame(p:readonly Point[]){
  let edge=0,best=-Infinity
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length]
    if(Math.hypot(b[0]-a[0],b[1]-a[1])<40)continue
    const value=a[0]+b[0]-a[1]-b[1]
    if(value>best){best=value;edge=i}
  }
  const a=p[edge],b=p[(edge+1)%p.length],[from,to]=a[0]<b[0]?[a,b]:[b,a]
  const length=Math.hypot(to[0]-from[0],to[1]-from[1]),u=(to[0]-from[0])/length,v=(to[1]-from[1])/length
  return {edge,length,forward:a[0]<b[0],local:([x,z]:Point):Point=>
    [(x-from[0])*u+(z-from[1])*v,(x-from[0])*v-(z-from[1])*u]}
}
