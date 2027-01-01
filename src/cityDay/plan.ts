import type {Barrier} from '../khortytsia/plan.ts'
import type {Point,Road} from '../types.ts'

// The Pokrovskyi fair on the embankment road, 3 October 2015 and 8 October
// 2016. Which photograph shows what, and what is estimated, is in
// docs/places/city-day-fair.md. Pure data.

/** The carriageway by the river, way 226883157, from the central beach on. */
const river:Point[]=[[-785.5,1305.2],[-734.1,1353.2],[-687.2,1387.4],[-617.6,1432.1],[-514.4,1484.7],[-377,1552.4]]
/** The carriageway by the park, way 57014793, listed in the same direction. */
const park:Point[]=[[-777.4,1286.1],[-757.7,1307.6],[-733.1,1332.6],[-695.1,1363.5],[-645.3,1399.7],[-615.7,1418.4],[-588.1,1433.6],[-535.4,1459.9],[-507.7,1473.6],[-394,1527.2],[-377.2,1536.2]]
export type Side='river'|'park'
const lines={river,park}
const measure=(line:Point[])=>line.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-line[i][0],p[1]-line[i][1]),0)
export const length={river:measure(river),park:measure(park)}

/** A spot `s` metres along a carriageway and `out` metres from its centre,
 * away from the median. `yaw` turns +z of an object to the road. */
export function spot(side:Side,s:number,out:number){
  const line=lines[side]
  let i=1,left=s
  for(;i<line.length-1;i++){
    const l=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])
    if(left<=l)break
    left-=l
  }
  const [a,b]=[line[i-1],line[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l
  // Heading south-east the river is on the right.
  const w=side==='river'?1:-1,nx=-v*w,nz=u*w
  return {x:a[0]+u*left+nx*out,z:a[1]+v*left+nz*out,yaw:Math.atan2(-nx,-nz),u,v}
}

type Goods='bread'|'honey'|'crafts'|'baskets'|'pottery'|'flowers'|'fruit'|'meat'|'sweets'
export type Stall={side:Side;s:number;out:number;w:number;d:number;roof:number;stripe?:number;goods:Goods}
const goods:Goods[]=['bread','honey','crafts','sweets','pottery','fruit','baskets','flowers']
const yellow=0xe9b31c,green=0x1f6b45,blue=0x2450a4,red=0xb5262b,white=0xe9e7df
/** Small tents stand half on the road and half on the verge. */
const edge=3.35
const row=(side:Side,from:number,count:number,step:number,roofs:readonly number[],shift=0):Stall[]=>Array.from({length:count},(_,i)=>({
  side,s:from+i*step,out:edge,w:3,d:2.6,roof:roofs[i%roofs.length],goods:goods[(i+shift)%goods.length]}))
export const stalls:readonly Stall[]=[
  // By the park: a mixed start, then the long row of the same yellow tents.
  ...row('park',46,9,4.3,[blue,white,red,green,white]).map((s,i)=>i%5===1?{...s,stripe:blue}:s),
  ...row('park',104,30,3.05,[yellow],2),
  ...row('park',214,24,4.4,[green,blue,white,red,yellow,white],1),
  // By the river: between the cafes and the stands of the districts.
  ...row('river',104,5,4.3,[green,white,red],3),
  ...row('river',176,6,4.3,[white,blue,yellow],5),
  ...row('river',256,8,4.4,[red,green,white,yellow],4),
  ...row('river',326,14,4.4,[blue,white,green,yellow,red],6)]

/** Big beer-garden tents with peaked roofs, tables on the road in front. */
export const cafes=Array.from({length:9},(_,i)=>({s:22+i*8.4,out:4.4,size:6.6,tints:i%3===2?[green,green]:i%3?[yellow,yellow]:[yellow,0x2f7fc0]}))
/** Tables under a cafe roof, in its own frame, and how far its benches stand. */
export const cafeTables=[-1.8,1.8].flatMap(x=>[-1.3,1.3].map(z=>({x,z}))),cafeBench=.64
export const fairVenue='Ярмарок'
/** Places at the tables where visitors already sit: about two of three. */
export const taken=(s:number,x:number,z:number,u:number,v:number)=>Math.abs(Math.sin(s*12.9+x*7.1+z*3.7+u*5.3+v*2.1)*43758.5)%1<.64
export const grills=[...cafes.filter((_,i)=>i%2===0).map(c=>({side:'river' as Side,s:c.s+4.2,out:.85})),
  {side:'park' as Side,s:209,out:2.6},{side:'river' as Side,s:293,out:2.4},{side:'river' as Side,s:320,out:2.4}]

/** Lanes across the free part of the road: distance from its middle and
 * direction. Everybody in a lane walks at the same pace, so nobody has to be
 * avoided. */
export const lanes:readonly (readonly [out:number,dir:1|-1])[]=[[-2.9,1],[-2.1,1],[-1.3,-1],[-.5,-1],[.35,1]]

export type Stand={kind:'stage'|'harvest'|'hut'|'round';s:number;out:number;half:number;depth:number}
/** Stands of the districts, all with their backs to the river. */
export const stands:readonly Stand[]=[
  {kind:'hut',s:132,out:5.2,half:3.2,depth:1.5},{kind:'round',s:143,out:5.2,half:2.1,depth:2.1},
  {kind:'harvest',s:160,out:5.2,half:4.1,depth:1.6},{kind:'stage',s:228,out:7.2,half:5.2,depth:2.4},{kind:'hut',s:308,out:5.2,half:3.2,depth:1.5}]
/** The bouncy castle on the grass by the park. */
export const slide={side:'park' as Side,s:86,out:9.5,half:3.4,depth:3}
export const boards=[{text:2,side:'river' as Side,s:119,out:2.9},{text:4,side:'river' as Side,s:248,out:2.9}]
/** Cloth across a carriageway: a row of the sign sheet, height of the lower edge. */
export const banners=[{text:0,side:'park' as Side,s:40,y:5.3,wide:11.5},{text:1,side:'river' as Side,s:100,y:5.3,wide:11.5},{text:1,side:'park' as Side,s:302,y:5.3,wide:11.5}]
export const pennants=[62,82,124,150,176,200,236,262,288,330,360]
export const signs=['ВАС ВІТАЄ ХОРТИЦЬКИЙ РАЙОН!','ВІТАЄМО ЗІ СВЯТОМ!','МЕЛІТОПОЛЬСЬКИЙ РАЙОН','ЗАПОРІЗЬКИЙ РАЙОН','ВЕЛИКОБІЛОЗЕРСЬКИЙ РАЙОН','Вас вітає Пологівський район!'] as const

/** Crowd barriers at both ends of the closed road, with a gap to walk through. */
export const gates:readonly {side:Side;s:number;out:number}[]=(['river','park'] as const).flatMap(side=>[side==='river'?6:18,length[side]-6].flatMap(s=>
  [-2.4,.1,2.6].map(out=>({side,s,out}))))

/** Where the road is shut, for traffic. Both ends are nodes of the road graph
 * at which cars can still turn off. */
const shut=new Map<number,readonly [from:number,to:number]>([[226883157,[-785.6,-268]],[57014793,[-777.4,-363.3]]])
export function openRoads(roads:Road[]):Road[]{
  return roads.flatMap(r=>{
    const span=shut.get(r.id)
    if(!span)return r
    const pieces:Point[][]=[[]]
    for(const [i,p] of r.p.entries()){
      const next=r.p[i+1]
      pieces.at(-1)!.push(p)
      const mid=next&&(p[0]+next[0])/2
      if(next&&mid>span[0]&&mid<span[1])pieces.push([])
    }
    return pieces.filter(p=>p.length>1).map(p=>({...r,p}))
  })
}

/** Half the depth of a counter and how far it stands in front of the tent's middle. */
export const counter={ahead:.95,depth:.7}
export function fairBarriers(line:Barrier){
  const wall=(side:Side,s:number,out:number,half:number,radius:number)=>{
    const a=spot(side,s-half,out),b=spot(side,s+half,out)
    line([a.x,a.z],[b.x,b.z],radius)
  }
  for(const s of stalls)wall(s.side,s.s,s.out-counter.ahead,s.w/2-.35,counter.depth/2)
  for(const c of cafes)for(const u of [-1,1])for(const v of [-1,1])wall('river',c.s+u*c.size/2,c.out+v*c.size/2,0,.07)
  for(const s of stands)wall('river',s.s,s.out,Math.max(0,s.half-s.depth*.8),s.depth*.8)
  for(const g of grills)wall(g.side,g.s,g.out,.4,.28)
  for(const g of gates)wall(g.side,g.s,g.out,0,.75)
  for(const b of boards)wall(b.side,b.s,b.out,.9,.08)
  wall(slide.side,slide.s,slide.out,slide.half-2.4,2.6)
}
export const regions=(['river','park'] as const).map(side=>({id:'city-day-'+side,side,
  points:[0,.25,.5,.75,1].map((t):Point=>{const p=spot(side,t*length[side],4);return [p.x,p.z]}),margin:14}))
