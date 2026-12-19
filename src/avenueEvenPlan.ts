export const pliatskyNode=14250024151
export const pliatskyBays={first:28,end:31,total:40}
export const pliatskySteps={half:1.39,landing:.9,tread:.32,rise:.155,count:3}

// The entrance takes the first of the three arcade bays photographed in 2016.
export function pliatskyDoor(center:number,width:number){
  return center-width/3
}

// The 2014 photo puts the door at the left edge of the bookstore; the
// geocoded pin sits inside the building. Dimensions along the wall are estimates.
export const bookshop={
  building:1317965994,node:-58001,center:61.26,width:7.65,door:1.22,
  laterNode:6846944493
}
