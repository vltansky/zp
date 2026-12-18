// Microbenchmark for one Traffic.frame step (clearance, car and pedestrian
// proximity) at three busy poses. The state hash after all steps must be equal
// between two checkouts when a change claims identical behaviour.
//   node qa/trafficBench.mjs [steps] [checkout...]
//   git worktree add /tmp/zp-base main && node qa/trafficBench.mjs 1500 /tmp/zp-base .
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [count='1500',...roots]=process.argv.slice(2)
const steps=Number(count)
const poses=[
  {id:'busStop',x:101.476375,z:-448.955029,yaw:2.266926},
  {id:'sobornyi',x:2448,z:1407,yaw:-.15},
  {id:'maySquare',x:1406,z:556,yaw:-.36},
]
for(const root of roots.length?roots:['.']){
  const load=path=>import(pathToFileURL(resolve(root,path)).href)
  const [{World},{Traffic},{FootTraffic}]=await Promise.all(['src/geography.ts','src/traffic.ts','src/footTraffic.ts'].map(load))
  const world=new World(JSON.parse(readFileSync(resolve(root,'data/city.json'),'utf8')))
  console.log(root)
  for(const pose of poses){
    const traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
    const foot=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars)
    const p={x:pose.x,z:pose.z,yaw:pose.yaw,drive:false}
    traffic.reset(p);foot.reset(p)
    const times=[]
    for(let i=0;i<steps;i++){
      const a=performance.now()
      traffic.frame(p,.04)
      times.push(performance.now()-a)
      foot.frame(p,.04)
    }
    // The first half warms the JIT and fills the streets.
    const tail=times.slice(steps>>1).sort((a,b)=>a-b)
    const avg=tail.reduce((a,b)=>a+b,0)/tail.length,us=v=>(v*1000).toFixed(1)+' µs'
    const state=createHash('sha256').update(JSON.stringify([
      traffic.cars.map(c=>[c.seed,c.x,c.z,c.u,c.v,c.speed,c.metres]),
      foot.people.map(w=>[w.seed,w.x,w.z])])).digest('hex').slice(0,12)
    console.log(`  ${pose.id.padEnd(10)} cars ${traffic.cars.length} people ${foot.people.length}  avg ${us(avg)}  p50 ${us(tail[tail.length>>1])}  p95 ${us(tail[Math.floor(tail.length*.95)])}  state ${state}`)
  }
}
