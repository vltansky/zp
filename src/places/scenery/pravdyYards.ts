import type {Area,Building,City,Point} from '../../types.ts'

// The yards between Правди 4 and 6 and 12 Квітня 1–12, asked for on 25.12.2026.
// Street panoramas stop at the gates, so the plan is read from an undated summer
// satellite picture lined up with the footprints. See docs/places/pravdy-yards.md.
const centre=118587617,houseSix=138150860
// Approximate position under the window right of the outer long-wing door.
// Keep the existing path seat as well. No historical source for this bench.
export const pravdyWindowBench={p:[-5.51,-131.93] as Point,angle:Math.atan2(-28.38,-22.68)}
// A roof outline imported in the middle of the garden is its summerhouse.
const summerhouseOutline=92000074031

/** Garden axes: u runs from the door of 3-А to the summerhouse, v towards Правди. */
export const gardenAngle=.669
const c=Math.cos(gardenAngle),s=Math.sin(gardenAngle)
export const bedAt:Point=[73.4,-214.7]
export const garden=(u:number,v:number):Point=>[bedAt[0]+u*c-v*s,bedAt[1]+u*s+v*c]

/** Four rounded lobes, longer along the walk. */
export function lobes(scale:number):Point[]{
  return Array.from({length:32},(_,i)=>{
    const a=i*Math.PI/16,r=scale*(1+.17*Math.cos(4*a))
    return garden(3.1*r*Math.cos(a),2.5*r*Math.sin(a))
  })
}
/** The walk meets the forecourt of the garden door here. */
export const doorEnd:Point=[60.4,-228.4]
export const summerhouse=garden(10,-5.3)
export const summerhouseHalf=2.35
const strip=(a:Point,b:Point,width:number):Point[]=>{
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),x=-(b[1]-a[1])/length*width/2,z=(b[0]-a[0])/length*width/2
  return [[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]]
}
// A second small roof by the lane fence. Its use is unknown.
const shedAt=(u:number,v:number):Point=>[100.4+u*c-v*s,-229.4+u*s+v*c]
const shedId=-1328912601
const shed:Building={id:shedId,type:'shed',levels:1,height:2.5,p:[shedAt(-1.7,-1.5),shedAt(1.7,-1.5),shedAt(1.7,1.5),shedAt(-1.7,1.5)]}
const paved=(p:Point[],holes?:Point[][]):Area=>({type:'pedestrian',use:'footway',surface:'paving_stones',p,...holes&&{holes}})
const gardenAreas:Area[]=[
  paved(strip(doorEnd,garden(-3.9,0),1.6)),
  paved(lobes(1.42),[lobes(1)]),
  {type:'flowerbed',p:lobes(.98)},
  paved(strip(garden(3.9,0),garden(10,0),1.6)),
  paved(strip(garden(10,.8),garden(10,-2.9),1.6)),
]

/** Trodden earth, centre and half axes in metres, turned with the block. */
export const trodden:[x:number,z:number,along:number,across:number][]=[
  [104,-292,7.5,14],[106,-272,8,6],[92,-262,9,3.5],
  [5,-259,8,6],[23,-282,5,4],
  [89,-196,5,11],[82,-178,8,6],
  [-22,-150,4,8],[-24,-131,4,5],[-39,-107,7,4],
  [-66,-157,7,9],[-76,-140,5,5],[-76,-117,15,6],
]
export const troddenPath:Point[]=[[93,-299],[97,-291],[101.5,-284],[109,-281],[118,-277.5]]

// Shapes of about this size stand on the open ground. What they were is a guess
// from other yards of the quarter: a domino table, a carpet rack, pull-up bars.
export const rememberedGames:{p:Point;kind:'domino'|'rug'|'bars';angle:number;seed:number}[]=[
  {p:[97,-184.5],kind:'rug',angle:gardenAngle,seed:15},{p:[91.5,-194.5],kind:'domino',angle:gardenAngle+Math.PI/2,seed:7},
  {p:[107,-296],kind:'bars',angle:gardenAngle,seed:4},{p:[100.5,-276.5],kind:'domino',angle:gardenAngle,seed:9},
  {p:[8,-258],kind:'rug',angle:gardenAngle,seed:10},{p:[2,-262.5],kind:'domino',angle:gardenAngle,seed:12},
  {p:[-23,-151],kind:'domino',angle:gardenAngle,seed:3},{p:[-61.5,-154.5],kind:'bars',angle:gardenAngle,seed:5},
  {p:[-67,-148.5],kind:'domino',angle:gardenAngle,seed:6},{p:[-78,-121],kind:'rug',angle:gardenAngle,seed:20},
]

// Stems inside the canopy seen from above that the height survey leaves bare.
// The ring round Правди 6 keeps its own planting, fitted to photos.
// Spacing, height and species are estimated, the crown cover is not.
const stems=[
  94,-314,103,-310,36,-310,113,-305,106,-303,115,-298,92,-297,17,-296,71,-292,10,-290,126,-290,20,-288,88,-287,
  76,-286,63,-284,36,-278,125,-278,55,-275,-12,-274,42,-274,-4,-273,92,-273,20,-272,-22,-270,149,-270,-8,-267,
  10,-267,17,-265,62,-264,118,-264,48,-262,143,-261,-1,-260,126,-260,31,-256,44,-256,57,-255,71,-252,97,-250,
  33,-248,88,-244,-44,-243,-7,-242,105,-242,70,-240,81,-240,-14,-239,-37,-238,16,-238,96,-235,74,-233,118,-232,
  -16,-231,102,-231,89,-231,82,-227,104,-222,95,-222,79,-219,157,-218,68,-216,90,-216,97,-214,71,-209,81,-209,
  146,-203,109,-198,81,-193,98,-193,106,-191,-71,-186,100,-186,-82,-182,107,-180,88,-178,
  -96,-176,-88,-175,-94,-168,-98,-162,-110,-158,-103,-156,-107,-149,-114,-147,
  -96,-141,-120,-140,-77,-128,-130,-120,-96,-120,-106,-116,-123,-114,-83,-111,
  -111,-110
]
export const planted=Array.from({length:stems.length/2},(_,i)=>[stems[i*2],stems[i*2+1]] as Point)

export function withPravdyYards(city:City):City{
  const ids=new Set(city.buildings.map(b=>b.id))
  if(!ids.has(centre)||!ids.has(houseSix))return city
  const nodes=city.trees?.nodes??[]
  return {...city,
    buildings:[...city.buildings.filter(b=>b.id!==summerhouseOutline),shed],
    areas:[...city.areas,...gardenAreas],
    items:[...city.items,...planted.map(p=>({type:'tree',p}))],
    ...city.trees&&{trees:{...city.trees,nodes:[...nodes,...planted.map(([x,z])=>{
      const id=Math.abs(Math.round(x*917+z*311))
      return [x,z,'unknown',id,7.5+id%8*.55] as [number,number,string,number,number]
    })]}}}
}
