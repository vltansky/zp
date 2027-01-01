import type {Area,Building,Point} from '../../types.ts'

// 17 August 2016. The street bends just beyond the lane at the east end.
// A narrow walk separates the raised row from a freestanding kiosk.
export function alongMarket(a:number,d:number):Point{
  const u=.831,v=-Math.sqrt(1-u*u)
  return [8294+u*a-v*d,1190.8+v*a+u*d]
}

// Separate pads follow the metre of rise along the shopfronts.
export const pads=[
  {id:-430635632,start:1,end:13.6,count:5},
  {id:-430635633,start:13.6,end:26,count:4},
  {id:-430635634,start:26,end:41,count:3}
]
export const mercury:Building[]=pads.map(({id,start,end,count})=>({
  id,type:'retail',levels:1,height:3.04+count*.15,roof:'flat',
  p:[alongMarket(start,13.5),alongMarket(end,13.5),alongMarket(end,19.4),alongMarket(start,19.4)]
}))
// Only the three rows with clear roof lines in both aerial surveys.
// Stop short of the tree canopy and the transverse access lane.
function booth(id:number,start:number,end:number,d:number,depth:number,height:number):Building{
  return {id,type:'retail',levels:1,height,roof:'flat',
    p:[alongMarket(start,d),alongMarket(end,d),alongMarket(end,d+depth),alongMarket(start,d+depth)]}
}
export const kiosk=booth(-430635635,-4.45,-1.22,13.6,3.7,2.94)
export const inside=[booth(-430635636,3,40,39,5.2,3.1),booth(-430635637,3,40,49,5.2,3.1),
  booth(-430635638,3,40,59,5.2,3.1)]
export const apron:Area={id:pads[0].id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
  p:[alongMarket(-4,7.4),alongMarket(46,7.4),alongMarket(46,66),alongMarket(-4,66)]}
