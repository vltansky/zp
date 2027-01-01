import type {Area,Building,Point} from './types.ts'

interface FuelFixture {
  kind:'pump'|'pylon'
  p:Point
  width:number
  depth:number
}

export interface FuelCanopy {
  p:Point
  angle:number
  width:number
  depth:number
  fixtures:FuelFixture[]
  clearance?:number
  integrated?:boolean // cashier draws the non-rectangular ceiling and fascia
  livery?:'grey'|'red'|'blue'|'zog'|'wog'|'ukrnafta'|'plain'|'amber'
  link?:{length:number;start:number;depth:number;rise?:number}
}

const stationId=1366547400
const shopRing:Point[]=[[5499.3,5039.58],[5502.55,5028.33],[5519.47,5033.21],[5516.22,5044.47]]

export function planFuelForecourt(buildings:Building[]){
  const station=buildings.find(b=>b.id===stationId&&b.amenity==='fuel')
  if(!station)return
  // The current OSM ring conflates the shop and overhead roof. Reuse its
  // measured canopy corners and require those corners before splitting it.
  const p:Point=[5515.56,5013.71],end:Point=[5544.24,5021.98]
  if(station.p.length!==8||![p,end,...shopRing.slice(0,2)].every(
    ([x,z])=>station.p.some(([u,v])=>x===u&&z===v)))return
  const angle=Math.atan2(end[1]-p[1],end[0]-p[0]),width=Math.hypot(end[0]-p[0],end[1]-p[1])
  const depth=10.46
  const local=(x:number,z:number):Point=>[
    p[0]+Math.cos(angle)*x-Math.sin(angle)*z,
    p[1]+Math.sin(angle)*x+Math.cos(angle)*z
  ]
  // Dimensions within the roof are estimates from the frontage photo and
  // preserve a clear lane on each side and through the mapped drive.
  const fixtures:FuelFixture[]=[10.5,17.2,23.9].map(u=>({
    kind:'pump',p:local(u,depth/2),width:2.25,depth:1.16
  }))
  fixtures.push({kind:'pylon',p:[5554.4,5021.9],width:.65,depth:1.25})
  const roof:FuelCanopy={p,angle,width,depth,fixtures}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',p:[
    [5496.9,5015.5],[5525,5002.5],[5573.3,5003.8],[5570.7,5013.4],
    [5557.6,5016.5],[5551.4,5031.8],[5563.7,5038.3],[5560.4,5050.5],
    [5545.4,5051.5],[5497.4,5046.5]
  ]}
  return {
    building:{...station,p:shopRing,height:3.65,levels:1,type:'commercial'},
    detail:{id:'fuel/1366547400',kind:'fuel_canopy',p:[p,end,local(width,depth),local(0,depth)],fuel:roof},
    paving
  }
}

export function fuelFixtureBlocked(canopy:FuelCanopy,x:number,z:number,radius:number){
  const c=Math.cos(canopy.angle),s=Math.sin(canopy.angle)
  return canopy.fixtures.some(({p:[u,v],width,depth})=>{
    const dx=x-u,dz=z-v
    return Math.hypot(
      Math.max(0,Math.abs(dx*c+dz*s)-width/2),
      Math.max(0,Math.abs(dz*c-dx*s)-depth/2)
    )<radius
  })
}

// Zrazkova 2-Б. The short arm covers the drive, the opposite end
// contains a 64 m² cashier. Pump spacing estimated, docs/places/zrazkova.md.
function zrazkovaStation(station:Building){
  const [a,p,r,t,,q]=station.p
  const angle=Math.atan2(r[1]-p[1],r[0]-p[0])
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(u:number,v:number):Point=>[p[0]+c*u-s*v,p[1]+s*u+c*v]
  const depth=Math.hypot(a[0]-p[0],a[1]-p[1]),width=Math.hypot(q[0]-a[0],q[1]-a[1])
  const roof:FuelCanopy={p,angle,width,depth,
    fixtures:[2,8.1,15].map(v=>({kind:'pump',p:at(width/2,v),width:2.25,depth:1.16}))}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-15,0),at(31,0),at(34,22),at(27,26),at(-17,25)]}
  const length=Math.hypot(r[0]-p[0],r[1]-p[1]),span=Math.hypot(r[0]-t[0],r[1]-t[1])
  const start=length-64/span
  const building={...station,p:[at(start,0),r,t,at(start,span)],type:'commercial',height:3.65,levels:1,roof:'flat'}
  return {building,annex:undefined,paving,
    detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p:[p,at(width,0),q,a],fuel:roof}}
}

// Startova 56. Keep the service lane across the canopy between the
// islands. The shop occupies the southern end (docs/places/startova.md).
function startovaStation(station:Building){
  const [p,q,r,t]=station.p
  const angle=Math.atan2(q[1]-p[1],q[0]-p[0]),width=Math.hypot(q[0]-p[0],q[1]-p[1])
  const c=Math.cos(angle),s=Math.sin(angle),depth=17
  const at=(x:number,z:number):Point=>[p[0]+c*x-s*z,p[1]+s*x+c*z]
  const roof:FuelCanopy={p,angle,width,depth,
    fixtures:[3,11.6].map(z=>({kind:'pump',p:at(width/2,z),width:2.25,depth:1.16}))}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-14,0),at(18,-5),at(19,25),at(-12,26)]}
  return {building:{...station,p:[at(0,depth),at(width,depth),r,t],type:'retail',height:3.65,levels:1,roof:'flat'},annex:undefined,paving,
    detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p:[p,q,at(width,depth),at(0,depth)],fuel:roof}}
}

// Charivna 64-А. A narrow roof joins the pump canopy to the enclosed shop.
// Keep road 763156085 open between the first two islands. The pump spacing
// and the extent of the hardstanding are estimates, docs/places/charivna-44.md.
function charivnaStation(station:Building){
  const p=station.p,[x,z]=p[0],[u,v]=p[1]
  const angle=Math.atan2(v-z,u-x),width=Math.hypot(u-x,v-z),depth=Math.hypot(p[12][0]-x,p[12][1]-z)
  const at=(a:number,d:number):Point=>[x+Math.cos(angle)*a-Math.sin(angle)*d,z+Math.sin(angle)*a+Math.cos(angle)*d]
  const roof:FuelCanopy={p:p[0],angle,width,depth,
    fixtures:[2.9,10.2,18.3].map(d=>({kind:'pump',p:at(width/2,d),width:2.25,depth:1.16}))}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-7,-2),at(38,-2),at(38,24),at(-7,26)]}
  return {building:{...station,p:p.slice(5,9),type:'retail',height:3.65,levels:1,roof:'flat',colour:'#989e9c'},annex:undefined,paving,
    detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p:[p[0],p[1],at(width,depth),at(0,depth)],fuel:roof}}
}

// Charivna 54. The mapped rectangle is an open canopy over road 861227462.
// The small sales office is on the south side, see docs/places/charivna-44.md.
function charivna54(station:Building){
  const p=station.p,[x,z]=p[0],[u,v]=p[1]
  const angle=Math.atan2(v-z,u-x),width=Math.hypot(u-x,v-z),depth=Math.hypot(p[3][0]-x,p[3][1]-z)
  const c=Math.cos(angle),s=Math.sin(angle)
  const at=(a:number,d:number):Point=>[x+c*a-s*d,z+s*a+c*d]
  const roof:FuelCanopy={p:p[0],angle,width,depth,livery:'blue',
    fixtures:[3.3,12.6].map(d=>({kind:'pump',p:at(width/2,d),width:2.25,depth:1.16}))}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-5,-1),at(26,-1),at(26,24),at(-8,24),at(-8,10)]}
  const shop=[at(1,17),at(11,17),at(11,23),at(1,23)]
  return {building:{...station,p:shop,type:'retail',height:3.65,levels:1,roof:'flat',colour:'#babbba'},annex:undefined,paving,
    detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p,fuel:roof}}
}

// Shkilna 4-Г. The first pair of points and the last pair enclose the
// cashier. The four in between carry the canopy across service 1366547790.
// Pump spacing and apron limits are estimates, see docs/places/shkilna-depot.md.
function shkilnaStation(station:Building){
  const p=station.p,[x,z]=p[2],[u,v]=p[3]
  const angle=Math.atan2(v-z,u-x),width=Math.hypot(u-x,v-z),depth=Math.hypot(p[4][0]-u,p[4][1]-v)
  const at=(a:number,d:number):Point=>[x+Math.cos(angle)*a-Math.sin(angle)*d,z+Math.sin(angle)*a+Math.cos(angle)*d]
  const roof:FuelCanopy={p:p[2],angle,width,depth,
    fixtures:[5,13,22].map(a=>({kind:'pump',p:at(a,depth/2),width:2.25,depth:1.16}))}
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-11,-14),at(30,-15),at(29,23),at(2,23),at(-11,10)]}
  return {building:{...station,p:[p[0],p[1],p[6],p[7]],type:'commercial',height:3.65,levels:1,roof:'flat'},annex:undefined,paving,
    detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p:p.slice(2,6),fuel:roof}}
}

// Yuvileinyi 36. The thin arm between the cashier and the eastern roof
// is overhead. The through lane runs between the last two pump islands.
function yuvileinyi(station:Building){
  const ring=station.p,p=ring[2],q=ring[3]
  const angle=Math.atan2(q[1]-p[1],q[0]-p[0]),c=Math.cos(angle),s=Math.sin(angle)
  const at=(x:number,z:number):Point=>[p[0]+c*x-s*z,p[1]+s*x+c*z]
  const width=Math.hypot(q[0]-p[0],q[1]-p[1]),depth=Math.hypot(ring[4][0]-q[0],ring[4][1]-q[1])
  const roof:FuelCanopy={p,angle,width,depth,livery:'wog',link:{length:13.3,start:3.7,depth:9.2},
    fixtures:[3.5,9.8,19.6].map(d=>({kind:'pump',p:at(width/2,d),width:2.25,depth:1.16}))}
  roof.fixtures.push({kind:'pylon',p:at(13.2,32.9),width:.66,depth:1.7})
  const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-28,1),at(-13,1),at(-6,-4),at(17,-4),at(35,19),at(35,33),at(14,28),
      at(-24,28),at(-40,38),at(-45,38),at(-31,21),at(-28,20)]}
  return {building:{...station,p:[ring[0],at(-13,3.7),ring[8],ring[9]],type:'commercial',height:3.65,levels:1,roof:'flat'},
    annex:undefined,paving,detail:{id:'fuel/'+station.id,kind:'fuel_canopy',p:ring.slice(2,6),fuel:roof}}
}

// Two additional composite outlines on the avenue. Keep the enclosed
// footprints solid and use the intervening roof as overhead geometry.
// Pump positions and apron margins are estimates, clear of the lane.
export function avenueForecourts(buildings:Building[]){
  const plans=[]
  const first=planFuelForecourt(buildings)
  if(first)plans.push({...first,annex:undefined})
  for(const b of buildings){
    if(b.amenity!=='fuel')continue
    if(b.id===379714256&&b.p.length===10&&b.p[2][0]===-6031.63&&b.p[9][1]===3836.12){
      plans.push(yuvileinyi(b))
      continue
    }
    if(b.id===1366618236&&b.p.length===6&&b.p[0][0]===2697.12&&b.p[5][1]===-3226.03){
      plans.push(zrazkovaStation(b))
      continue
    }
    if(b.id===1366547789&&b.p.length===8&&b.p[0][0]===3466.92&&b.p[2][0]===3477.46&&b.p[6][0]===3482.5){
      plans.push(shkilnaStation(b))
      continue
    }
    if(b.id===516995485&&b.p.length===4&&b.p[0][0]===8083.25&&b.p[2][1]===1344.09){
      plans.push(charivna54(b))
      continue
    }
    if(b.id===450211578&&b.p.length===4&&b.p[0][0]===10105.49&&b.p[2][1]===171.88){
      plans.push(startovaStation(b))
      continue
    }
    if(b.id===450210520&&b.p.length===14&&b.p[0][0]===8860.2&&b.p[5][0]===8885.16){
      plans.push(charivnaStation(b))
      continue
    }
    const p=b.p,small=b.id===162950535&&p.length===12&&p[4][0]===3444.38
    if(!small&&!(b.id===354362946&&p.length===10&&p[1][0]===3093.2))continue
    const [x,z]=small?p[4]:p[1],[u,v]=small?p[5]:p[2]
    const angle=Math.atan2(v-z,u-x),c=Math.cos(angle),s=Math.sin(angle)
    const at=(a:number,d:number):Point=>[x+c*a-s*d,z+s*a+c*d]
    const start=small?0:14.75,end=Math.hypot(u-x,v-z),depth=small?13.44:9.67
    const corners=(a:number,d:number,r:number,t:number)=>[at(a,d),at(r,d),at(r,t),at(a,t)]
    const roof:FuelCanopy={p:at(start,0),angle,width:end-start,depth,
      fixtures:(small?[3.4,11.6]:[17.5,23]).map(a=>({kind:'pump',p:at(a,small?10:4.8),width:2.25,depth:1.16}))}
    const paving:Area={type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:small?corners(-9,-3,end+5,15):corners(start,-7,end,26)}
    const shop=small?[p[0],p[1],p[10],p[11]]:[p[0],p[1],at(start,0),p[9]]
    const annex:Building|undefined=small?undefined:{id:-b.id,p:p.slice(3,7),type:'commercial',levels:1,height:3.65}
    plans.push({building:{...b,p:shop,height:3.65,levels:1,type:'commercial'},annex,paving,
      detail:{id:'fuel/'+b.id,kind:'fuel_canopy',p:corners(start,0,end,depth),fuel:roof}})
  }
  return plans
}
