import {treeForm} from './treeSurvey.ts'
import {nearPool} from './basinPlan.ts'
import {stationApron} from './stationApron.ts'
import {nearVergeTree} from './vergeCrowns.ts'
import {frontageGroups,inPlantingIsland,onFrontage} from './frontageSurvey.ts'
import {streetFittings} from './streetFittings.ts'
import {onMemorialCourt} from './memorialCourtsPlan.ts'
import {blocksMemorialView} from './monumentPlan.ts'
import {distance,inArea,nearest,random,size,type Cell,type World} from './geography.ts'
import {inCrossing} from './crossings.ts'
import {onPaving,pavement} from './pavement.ts'
import {nearStem} from './stemClearance.ts'
import {parkWalks} from './parkWalks.ts'
import {promenade} from './boulevard.ts'
import type {Point} from './types.ts'

// Only the stretches with overlapping crowns on the overhead views.
// The road axes are surveyed. Trunks inside the canopy are inferred.
const paired=new Set([36771912,163080383,36771914,164433941])
const park=new Set([36902348,944241473])
// Include both banks when a boulevard is mapped as separate pedestrian
// ways. Vehicle boulevards still require a surveyed planting corridor.
const promenadeWay=(r:{type:string;name?:string})=>r.type==='pedestrian'&&/бульвар/iu.test(r.name??'')
const hard=new Set(['parking','water','sand','pitch','pedestrian','square','playground','flowerbed'])
const apron={type:'pedestrian',p:promenade}
interface Crown {x:number;z:number;h:number;species:number;diameter:number}
// Small groups on the open wedge toward Portova. Leave the diagonal
// gaps between them clear, as visible in the aerial view.
const head:Point[]=[
  [-881,-1615],[-873,-1616],[-864,-1608],[-879,-1626],[-871,-1631],
  [-861,-1640],[-852,-1636],[-847,-1626],[-852,-1618],[-835,-1639],
  [-830,-1649],[-843,-1655],[-823,-1670],[-814,-1662],[-806,-1674],
  [-812,-1620],[-803,-1625],[-794,-1619],[-789,-1633],
  // Broken canopy between Tbiliska and the pond. Leave a gap on
  // the south side towards the landing and around the tower drive.
  [-717,1185],[-709,1182],[-704,1175],[-698,1167],[-697,1177],
  [-690,1171],[-683,1176],[-677,1168],[-679,1159],[-670,1173],
  [-709,1202],[-701,1198],[-696,1206],[-688,1202],[-681,1197],
  [-674,1192],[-675,1203],[-668,1211],[-682,1211],[-667,1220],[-777,-1621]
]
// Gaps between the visible groups outside Sobornyi 232 and the block
// towards Portova. Distances are estimates along way 970897779 in metres.
const parkovyiRows=new Map([
  [3,[13,20,31,37,48,55,63,71,82,89,97,108]],
  [2,[13,25,31,38,52,59,65,72,81,88,96]]
])

// Local offsets along and across the photographed walk, in metres.
// Round to the same integer grid as the other manually surveyed groups.
function bank(x:number,z:number,yaw:number,offsets:Point[]):Point[]{
  const a=Math.sin(yaw),b=-Math.cos(yaw)
  return offsets.map(([u,v])=>[Math.round(x+a*u-b*v),Math.round(z+b*u+a*v)])
}
const yards:Point[]=[
  // Groups visible in the Baida and western courtyards. Offset the
  // inferred trunks from the two basin rims and leave the diagonals open.
  [2374,1229],[2379,1223],[2383,1217],[2387,1210],[2394,1205],
  [2397,1212],[2403,1207],[2406,1216],[2401,1223],[2395,1233],
  [2387,1234],[2380,1238],[2374,1244],[2391,1244],[2400,1240],
  [2410,1239],[2419,1227],[2424,1220],[2430,1215],
  [1209,1032],[1198,1034],[1226,1042],[1185,1055],[1195,1059],
  [1214,1065],[1177,1069],[1209,1073],
  ...bank(3796.72,2133.19,-.699,[
    [2,-6],[9,-5],[17,-6],[24,-7],[32,-10],[40,-12],[45,-5],[53,-9],[61,-6],
    [4,7],[10,11],[16,5],[24,9],[38,6],[44,11],[51,7],[60,10]
  ]),
  ...bank(2874.36,1479.52,-.894,[
    [-13,-4],[-6,-4],[2,-4],[10,-4],[19,-6],[27,-10],[36,-5],[43,-11],[51,-7],
    [-18,8],[-8,6],[3,10],[12,7],[20,13],[27,7],[35,11],[42,6],[49,12],[57,9]
  ]),
  ...bank(-4103.95,-2695.61,2.454,[
    [8,12],[14,16],[21,12],[28,17],[45,15],[52,11],[60,17],[68,13],[76,18],
    [13,-21],[26,-22],[35,-21],[44,-24],[54,-22],[61,-23]
  ])
]

const cache=new WeakMap<Cell,Crown[]>()

export function boulevardCanopy(w:World,c:Cell){
  const saved=cache.get(c)
  if(saved)return saved
  const trees:Crown[]=[]
  // Cache per page, never across World instances. All three LODs must
  // see the same crowns even while a neighbouring tile is being replaced.
  cache.set(c,trees)
  const roads=c.edges.filter(e=>paired.has(e.r.id)||park.has(e.r.id)||promenadeWay(e.r))
  const owns=([x,z]:Point)=>Math.floor(x/size)===c.i&&Math.floor(z/size)===c.j
  const grove=head.filter(owns)
  const yard=yards.filter(owns)
  const avenue=c.edges.filter(e=>e.r.id===970897779)
  const survey=frontageGroups(c)
  if(!survey&&!roads.length&&!grove.length&&!avenue.length&&!yard.length)return trees
  const {walks,margins}=pavement(w,c)
  const fixtures=parkWalks(w,c)
  function open(x:number,z:number,island=false){
    const p:Point=[x,z]
    if(nearPool(w.city,x,z)||blocksMemorialView(x,z)||inArea(x,z,apron)||onPaving(walks,x,z)||onPaving(margins,x,z))return false
    if(c.edges.some(e=>distance(p,nearest(x,z,e.a,e.b))<e.r.w/2+1.28))return false
    if(c.crossings.some(o=>inCrossing(o,x,z,4))||c.walks.some(o=>o.to&&distance(p,nearest(x,z,o.p,o.to))<2))return false
    if(c.areas.some(o=>hard.has(o.type)&&!(island&&o.type==='pedestrian')&&inArea(x,z,o)))return false
    if(c.items.some(o=>distance(p,o.p)<4)||c.covers.some(o=>distance(p,o.p[0])<4))return false
    if(c.treeRows?.some(row=>row.stems.some(([u,v])=>Math.hypot(x-u,z-v)<5)))return false
    if(w.city.places.some(o=>distance(p,nearest(x,z,o.p,o.target))<5))return false
    if(fixtures.some(f=>Math.hypot(x-f.x,z-f.z)<(f.kind==='tree'?5.2:2.65)))return false
    if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<5.4))return false
    return !nearVergeTree(x,z,3.4)&&!nearStem(w,x,z,5.2)&&!w.wall(x,z,3.1)&&!w.wet(x,z)
  }
  for(const [x,z] of grove){
    if(!open(x,z))continue
    const h=7+Math.abs(x+z)%6
    trees.push({x,z,h,species:treeForm('unknown',Math.round(x*917+z*311),'wood'),diameter:h*.87})
  }
  for(const {r,a,b,len} of avenue){
    const stations=parkovyiRows.get(r.p.indexOf(b))
    if(!stations)continue
    const dx=(a[0]-b[0])/len,dz=(a[1]-b[1])/len
    for(const t of stations){
      if(t>len-8)continue
      const offset=t<65?8.75:8.14
      const x=b[0]+dx*t+dz*offset,z=b[1]+dz*t-dx*offset
      if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j||!open(x,z))continue
      trees.push({x,z,h:6.7+t%5*.39,species:treeForm('unknown',Math.round(x*917+z*311),'street'),diameter:4.5+t%3*.49})
    }
  }
  for(const {r,a,b,start,len,total} of roads){
    const dual=paired.has(r.id),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    // Anchor to the full way so the rows continue through bends and
    // never restart at a tile boundary. Stagger the two banks.
    for(const sign of [-1,1]){
      const phase=sign<0?3:7,step=dual?9:10
      for(let n=Math.max(0,Math.ceil((start-phase)/step));phase+n*step<Math.min(total-3,start+len);n++){
        const d=phase+n*step-start,px=a[0]+dx*d,pz=a[1]+dz*d
        if(dual&&(pz<35||Math.hypot(px-19.28,pz-454.73)<33))continue
        const rnd=random(r.id+n*421+sign)
        for(const gap of [3.5,5.65,8.6]){
          const offset=sign*(r.w/2+gap+rnd()*.8)
          const x=px-dz*offset,z=pz+dx*offset
          if(Math.floor(x/size)!==c.i||Math.floor(z/size)!==c.j)break
          if(!open(x,z))continue
          const h=(dual?11:8.5)+rnd()*4.5
          trees.push({x,z,h,species:treeForm('unknown',Math.floor(rnd()*1e6),'street'),diameter:h*(.7+.18*rnd())})
          break
        }
      }
    }
  }
  // Keep existing promenade rows first. An inferred courtyard tree
  // must give way to an established tree even on a crowded bank.
  for(const [x,z] of yard){
    const [left,top,right,bottom]=w.city.bounds
    if(x<left||x>right||z<top||z>bottom||!open(x,z))continue
    const h=8+Math.abs(x+z)%5
    trees.push({x,z,h,species:treeForm('unknown',Math.round(x*917+z*311),'yard'),diameter:6+Math.abs(z)%3})
  }
  // Existing mapped and procedural planting takes precedence. Keep
  // small crowns on the downhill bank so the view to the spans stays open.
  for(const {p:[x,z],bank} of survey??[]){
    if(!open(x,z,inPlantingIsland(x,z))||onFrontage(x,z)||stationApron(x,z)||onMemorialCourt(x,z))continue
    if(streetFittings(w,c).some(f=>Math.hypot(f.x-x,f.z-z)<2.6))continue
    const h=(bank?6:8)+Math.abs(11*x+7*z)%5
    trees.push({x,z,h,species:treeForm('unknown',Math.round(x*917+z*311),'street'),diameter:Math.min(8,h*.86)})
  }
  return trees
}
