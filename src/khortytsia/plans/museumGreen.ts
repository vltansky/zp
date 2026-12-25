import type {IslandPlan} from '../plan.ts'
import type {Point} from '../../types.ts'

export type Prop=readonly [x:number,z:number,yaw:number]
const run=([x,z,yaw]:Prop,half:number):[Point,Point]=>
  [[x-half*Math.cos(yaw),z+half*Math.sin(yaw)],[x+half*Math.cos(yaw),z-half*Math.sin(yaw)]]

// Sich. The carts by the powder cellar, the barrel, the log seat, the lamp and
// the red souvenir table are in the guide's photos; the exact spots are
// estimates between the OSM houses. Local +z points away from the wall.
export const carts:Prop[]=[[-2579.6,-778.4,-.75],[-2576.2,-774.4,-.95],[-2653.5,-832.4,.45]]
// The guide mentions cannons in the yard. They stand by the gunners' house.
export const cannons:Prop[]=[[-2595,-801.8,-2.4],[-2597.3,-799.6,-2.4],[-2604.4,-821,-1.03]]
export const barrels:Prop[]=[[-2655.6,-827.3,.4],[-2656.5,-826.9,0],[-2691.7,-868.6,0],[-2602.6,-776.2,0]]
export const logSeats:Prop[]=[[-2653.9,-837.7,1.95],[-2655.7,-809.4,.04],[-2616.2,-782.1,1.94],[-2596.2,-785.5,-.94],[-2598.6,-825,.54],[-2643.4,-845,-.89]]
export const souvenirTables:Prop[]=[[-2656.1,-842.6,1.95]]
export const lanterns:Prop[]=[[-2643,-843.6,0],[-2608.4,-798.4,0],[-2650.6,-806.8,0]]
// OSM node 9300698051.
export const millstones:Prop=[-2687.78,-845.87,.9]
export const tavernTables:Prop[]=[[-2690.2,-863.4,-.86],[-2692.7,-866.3,-.86]]
export const hitchRails:Prop[]=[[-2696.6,-867.8,-.86]]
export const pots:Prop=[-2689,-886.6,-1.04]
export const anvil:Prop=[-2693.4,-878.5,.49]
export const trough:Prop=[-2703.4,-879.1,-1.08]
export const woodpiles:Prop[]=[[-2673.1,-876.4,-.89],[-2692.8,-885.1,2.06],[-2626.9,-788.1,-3.05],[-2661.2,-842.8,-2.76]]
/** Rubble laid along the foot of a log wall: [from, to] on the house outline. */
export const stoneBanks:[Point,Point][]=[
  [[-2652.0,-856.5],[-2638.8,-839.9]],[[-2659.9,-842.8],[-2654.7,-829.7]],
  [[-2601.0,-792.9],[-2588.1,-775.5]],[[-2652.1,-824.9],[-2652.7,-810.3]],
]

// Museum forecourt. The glass front looks north, so the cart by its rubble
// wall is east of the doors. Position scaled from the guide's photo.
export const vendorCart:Prop=[-2874.4,-1169.5,-2.89]
export const courtBenches:Prop[]=[[-2901.2,-1163.6,1.86],[-2902.8,-1169.1,1.86]]
export const flagstones:Point[]=[[-2898.4,-1154.4],[-2904.6,-1176],[-2891,-1180],[-2879,-1181],[-2870.5,-1170],[-2869.5,-1163.5]]

// Cossack Circle. Not in OSM: the guide's mark is good to about 30 m and the
// plaza is moved to level open ground beside path 340929525.
// The brick paving in the guide's photo dates from about 2021, so the summer
// of 2016 keeps a trodden clearing.
export const kolo={x:-3224,z:-1118,radius:14} as const
export const koloCross:Prop=[-3249,-1104,2.08]
/** Seven stones of the plein air "Обереги Запорожжя"; order and forms are estimates. */
export const amulets:Prop[]=Array.from({length:7},(_,i)=>{
  const a=-1.15+i*.62,r=19.5
  return [kolo.x+r*Math.sin(a)*-1,kolo.z-r*Math.cos(a),Math.atan2(r*Math.sin(a),r*Math.cos(a))] as const
})
export const koloBenches:Prop[]=[-1.45,-.3,.95,2.3].map(a=>
  [kolo.x-16*Math.sin(a),kolo.z-16*Math.cos(a),a] as const)
export const koloBins:Prop[]=[[-3238.6,-1121.8,0],[-3211.6,-1127.6,0]]

// Seven of the stelae on Тарасова Стежка (OSM ways 426010242 and 87409269),
// evenly spread on the river side. The real count and spacing are unknown.
const trail:Point[]=[[-2864.5,-1181.1],[-2856.51,-1185.21],[-2844.81,-1194.12],[-2839.71,-1212.02],[-2831.08,-1225.53],
  [-2828.02,-1234.36],[-2825.5,-1244.3],[-2827.07,-1255.59],[-2831.85,-1265.13],[-2849.27,-1282.42],[-2862.36,-1293.27],
  [-2900.81,-1313.44],[-2919.62,-1328.95],[-2944.73,-1342.48],[-2969.51,-1351],[-2985.63,-1355.31],[-2994.89,-1356.34]]
function beside(at:number,gap:number):Prop{
  for(let i=1;i<trail.length;i++){
    const [x,z]=trail[i-1],[u,v]=trail[i],length=Math.hypot(u-x,v-z)
    if(at>length&&i<trail.length-1){at-=length;continue}
    const a=(u-x)/length,b=(v-z)/length
    return [x+a*at-b*gap,z+b*at+a*gap,Math.atan2(b,-a)]
  }
  return [...trail[0],0]
}
export const stelae:Prop[]=[34,72,112,152,192,232,268].map(at=>beside(at,2.7))
export const trailBenches:Prop[]=[118,199].map(at=>beside(at,2.3))

const point=([x,z]:Prop):Point=>[x,z]
export const plan:IslandPlan={
  barriers(line){
    const long=(list:readonly Prop[],half:number,radius:number)=>{for(const p of list)line(...run(p,half),radius)}
    const round=(list:readonly Prop[],radius:number)=>{for(const p of list)line(point(p),point(p),radius)}
    long(carts,.75,.62)
    round(cannons,.6)
    round(barrels,.3)
    long(logSeats,.8,.2)
    long(souvenirTables,.65,.38)
    round(lanterns,.09)
    round([millstones],.62)
    long(tavernTables,.75,.62)
    long(hitchRails,1.2,.09)
    long([pots],.85,.24)
    round([anvil],.28)
    long([trough],.6,.26)
    long(woodpiles,.95,.24)
    long([vendorCart],.85,.52)
    long(courtBenches,.75,.24)
    round([koloCross],.5)
    round(amulets,.5)
    long(koloBenches,.75,.24)
    round(koloBins,.27)
    long(stelae,.24,.24)
    long(trailBenches,.75,.24)
  },
  clear:[
    [kolo.x,kolo.z,17.5],...amulets.map(([x,z])=>[x,z,2.4] as const),[koloCross[0],koloCross[1],3],
    ...stelae.map(([x,z])=>[x,z,2.4] as const),...trailBenches.map(([x,z])=>[x,z,2.2] as const),
    [-2623,-813,30],[-2584,-776,10],[-2598,-785,9],[-2686,-870,14],[millstones[0],millstones[1],2.5],
  ],
  paved:[
    [kolo.x,kolo.z,kolo.radius+.2],
    [-2624,-812,24],[-2646,-842,6],[-2652,-849,5],[-2600,-786,5.5],[-2592,-774,5],[-2585,-766,5],
    [-2692,-871,5],[-2682,-877.5,3.5],
  ],
  paint(g){
    // Bare gravel: the yard finish in surface.ts tints the ground channel.
    // Covering the mapped walks keeps their pavers out of the open square.
    g.fillStyle=g.strokeStyle='#ff0000'
    g.beginPath();g.arc(-2624,-812,25,0,Math.PI*2);g.fill()
    g.lineWidth=7;g.lineCap=g.lineJoin='round'
    for(const p of [[[-2578,-759],[-2597,-780],[-2608,-795]],[[-2665,-859],[-2658,-848],[-2647,-833]],
      [[-2704,-875.5],[-2697,-874],[-2683,-879],[-2672,-868]]]){
      g.beginPath();for(const [x,z] of p)g.lineTo(x,z)
      g.stroke()
    }
    g.fillStyle='#530000'
    g.beginPath();g.arc(kolo.x,kolo.z,kolo.radius-.1,0,Math.PI*2);g.fill()
  },
}
