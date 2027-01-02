import {terrainStep,terrainY} from './lawnField.ts'

// OSM bounds of the nine ways named Курган in the museum. Centres and
// radii follow the footprints. The low rounded profiles are estimates.
export const barrows=[
  {way:431678181,x:158.1,z:4246.28,r:8.27,rise:2.1},
  {way:431680745,x:171.28,z:4222.79,r:8.5,rise:2.4},
  {way:431680748,x:197.03,z:4208.49,r:7.68,rise:1.75},
  {way:431680799,x:223.3,z:4198.91,r:8.37,rise:1.9},
  {way:1446011504,x:172.48,z:4161.18,r:17.86,rise:3.4},
  {way:1446011506,x:243.8,z:4111,r:2.34,rise:.38},
  {way:1446011507,x:257.77,z:4129.92,r:6.24,rise:1.15},
  {way:1446011509,x:256.96,z:4087.67,r:6.24,rise:1.3},
  {way:1446231103,x:182.36,z:4262.1,r:6.72,rise:1.55}
]
// The first barrow group beside the Sich. OSM maps the two mounds rebuilt in
// 2005 as points; the third is a mark of the reserve's guide map. Radii and
// rises are estimates, kept clear of the surveyed paths.
export const sichBarrows=[
  {node:13284670879,x:-2730.21,z:-871.07,r:4.7,rise:2.1},
  {node:13284675219,x:-2738.54,z:-867.27,r:4.4,rise:2},
  {x:-2758,z:-733,r:9.5,rise:2.2}
]
// The mound between the school and the blocks of Lakhtynska Street in Baburka.
// OSM way 1557600506 gives the outline and node 14166444504 the middle. The rise
// is an estimate; the 30 m height model smooths the mound away.
const lakhtynskaBarrows=[{way:1557600506,x:-5054.74,z:4024.45,r:19.5,rise:2.6}]
// Every height query passes here, so each group is rejected by its box first.
const groups=[barrows,sichBarrows,lakhtynskaBarrows].map(mounds=>({
  mounds,
  west:Math.min(...mounds.map(b=>b.x-b.r)),east:Math.max(...mounds.map(b=>b.x+b.r)),
  north:Math.min(...mounds.map(b=>b.z-b.r)),south:Math.max(...mounds.map(b=>b.z+b.r))
}))
export function barrowRise(x:number,z:number){
  for(const {mounds,west,east,north,south} of groups){
    if(x<west||x>east||z<north||z>south)continue
    for(const b of mounds){
      const s=((x-b.x)**2+(z-b.z)**2)/(b.r*b.r)
      if(s<1)return b.rise*(1-s)**2
    }
  }
  return 0
}

// A polygon records the outside of the ring, not a count of the stones.
export const stoneCircles=[
  {way:1351248471,x:-1300.45,z:-1246.4,r:9.8,count:18},
  {way:1446011505,x:205.68,z:4140.54,r:3.61,count:24}
]
export const uprightStones=[
  {node:13267251037,x:205.69,z:4140.34,h:1.37},
  {node:13269788200,x:185.13,z:4181.25,h:1.67},
  {node:13269833224,x:189.65,z:4084.46,h:1.44},
  {node:13269833201,x:171.54,z:4222.25,h:1.74}
]

// The terrain mesh splits each four-metre square on the same diagonal.
// Sampling the smooth hill directly would leave the stelae above the mesh.
export function barrowGrade(x:number,z:number){
  if(!groups.some(g=>x>g.west-terrainStep&&x<g.east+terrainStep&&z>g.north-terrainStep&&z<g.south+terrainStep))return 0
  const i=Math.floor(x/terrainStep)*terrainStep,j=Math.floor(z/terrainStep)*terrainStep
  return terrainY(x-i,z-j,1,k=>barrowRise(i+k%2*terrainStep,j+Math.floor(k/2)*terrainStep))
}

export const circleStones=stoneCircles.flatMap(ring=>Array.from({length:ring.count},(_,i)=>{
  const a=2*Math.PI*i/ring.count
  const r=(ring.r>6?.5:.32)*(.94+.17*Math.sin(41*i))
  return {x:ring.x+ring.r*Math.cos(a),z:ring.z+ring.r*Math.sin(a),a,r,h:r*(1+.32*Math.cos(i*5))}
}))

// The mapped museum point is a junction. Use the four sectors between
// the paths for the exhibits, keeping the centre open in every LOD.
export const exhibits=[1.25,2.92,4.54,5.99].flatMap((centre,i)=>
  [-.31,0,.31].map((offset,j)=>{
    const a=centre+offset
    return {x:157.92+5.3*Math.cos(a),z:4096.59+5.3*Math.sin(a),a,h:1.05+.23*((i*2+j)%4)}
  }))
