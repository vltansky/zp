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

// The 2014 corner photo fixes which shop faces each avenue. The offsets
// are derived from the proportions of the storefronts against the tower.
export const towerRetail={
  building:163553722,
  allo:{node:-22001,from:0,to:3,center:7.65,width:11.52,door:6.7},
  gold:{node:13256133917,from:3,to:2,center:7.6,width:10.1,door:7.02}
}

// The August and September 2014 photographs place two shops along
// Sobornyi and one on the Troitska return. Widths are perspective estimates.
export const leshchynskyiBuilding=163935769
export const leshchynskyiShops=new Map([
  [-52001,{from:0,to:7,center:24.6,width:7.1,door:24.6,name:'Jersey',retail:'clothes'}],
  [-52002,{from:0,to:7,center:35.8,width:4.85,door:36.64,name:'Оптика Зір',retail:'optician'}],
  [-52003,{from:7,to:6,center:4.03,width:3.18,door:4.03,name:'Магазинчикъ',retail:'yes'}]
])
