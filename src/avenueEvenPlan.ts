export const pliatskyNode=14250024151
export const pliatskyBays={first:28,end:31,total:40}
export const pliatskySteps={half:1.39,landing:.9,tread:.32,rise:.155,count:3}

// The entrance takes the first of the three arcade bays photographed in 2016.
export function pliatskyDoor(center:number,width:number){
  return center-width/3
}
