import {mkdir,writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {shoreExit} from './shoreExit.mjs'

export async function surveyPiers(folder){
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  const player=new Player(w)
  const views=[],report=[]

  function nearby(pier,x,z,radii){
    let best
    // Approach from a clear patch of land. A good bearing does not prove
    // visibility through trees or an unobstructed route to an offshore pier.
    for(const at of pier.p)for(let i=0;i<24;i++){
      const rot=Math.PI*i/12
      for(const radius of radii){
        const a=+(at[0]+radius*Math.cos(rot)).toFixed(2),b=+(at[1]+radius*Math.sin(rot)).toFixed(2)
        if(w.wet(a,b)||!player.free(a,b)||w.wall(a,b,.71)||w.pierAt(a,b))continue
        const score=Math.min(36,Math.hypot(x-a,z-b))-.4*radius-.45*Math.abs(w.height(a,b)-w.height(x,z))
        if(best&&best.score>=score)continue
        const yaw=Math.atan2(x-a,b-z)
        if([2,4,6,8,12].some(t=>w.wall(a+t*Math.sin(yaw),b-t*Math.cos(yaw),.26)))continue
        best={x:a,z:b,yaw,score}
      }
    }
    return best
  }

  for(const pier of w.city.shore.piers){
    const points=pier.p
    const x=points.reduce((s,p)=>s+p[0],0)/points.length,z=points.reduce((s,p)=>s+p[1],0)/points.length
    const heights=[]
    let dry=0
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],n=Math.ceil(distance(a,b)/2)
      for(let j=0;j<n;j++){
        const u=a[0]+(b[0]-a[0])*j/n,v=a[1]+(b[1]-a[1])*j/n
        if(!w.wet(u,v))dry++
        heights.push(w.height(u,v))
      }
    }
    const best=nearby(pier,x,z,[8,15,23,32])??nearby(pier,x,z,[45,60,85])
    const range=Math.max(...heights)-Math.min(...heights)
    const exit=shoreExit(w,player,pier)
    report.push({id:pier.id,dry,range,estimatedWidth:!!pier.line,hasPose:!!best,exit})
    if(!best)continue
    const {x:a,z:b,yaw}=best
    const pitch=Math.max(-.4,Math.min(-.045,Math.atan2(w.height(x,z)-w.height(a,b)-1.3,Math.hypot(x-a,z-b))))
    views.push({id:String(pier.id),x:a,z:b,yaw,pitch,fov:58,hour:14})
  }
  // Group nearby views to reduce worker churn on long city sweeps.
  views.sort((a,b)=>Math.floor(a.x/640)-Math.floor(b.x/640)||a.z-b.z)
  await mkdir(folder,{recursive:true})
  await writeFile(folder+'/pierViews.json',JSON.stringify(views,null,1))
  await writeFile(folder+'/pierSurvey.json',JSON.stringify(report,null,1))
  console.log({views:views.length,steep:report.filter(p=>p.range>3).length,wetPerimeter:report.filter(p=>!p.dry).length,noExit:report.filter(p=>!p.exit.path).length})
  if(views.length!==report.length)throw Error('Check piers without a camera in pierSurvey.json')
  return {views,rows:report}
}

if(import.meta.main)await surveyPiers(process.argv[2]??'dist/shore')
