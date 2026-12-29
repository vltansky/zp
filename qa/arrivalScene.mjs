// What the loading picture's camera sees, read from the game's own map.
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {openingCity} from '../openingCity.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {avenueTower} from '../src/aprilPlan.ts'
import {shoreline} from '../src/shoreline.ts'

export function arrivalScene(payload=cityPayload()){
  const bytes=Buffer.from(payload,'base64')
  const city=JSON.parse(gunzipSync(bytes))
  const player=new Player(new World(JSON.parse(gunzipSync(openingCity(bytes)))))
  player.place(player.world.city.places[0])
  if(!player.toggle('opening'))throw Error('No opening lane')
  const {x,z,yaw}=player,s=Math.sin(yaw),c=-Math.cos(yaw)
  // From one kilometre behind the car to the horizon, widening with distance.
  const seen=([a,b],margin=0)=>{
    const ahead=(a-x)*s+(b-z)*c,aside=Math.abs((a-x)*c-(b-z)*s)
    return ahead>-1000-margin&&ahead<8000&&aside<900+(ahead+1000)*1.15+margin
  }
  const pack=p=>p.map(([a,b])=>[Math.round(a*10)/10,Math.round(b*10)/10])
  // Canopy detections include false positives on the river.
  const water=city.areas.filter(a=>a.type==='water').map(shoreline)
  const trees=[]
  function plant(a,b,height,width){
    if(!water.some(hit=>hit(a,b)))trees.push([a,b,height,width])
  }
  for(const [i,j,code] of city.trees.pages){
    if(!seen([i*128+64,j*128+64],100))continue
    const page=Buffer.from(code,'base64')
    for(let k=0;k<page.length;k+=3){
      const a=128*i+page[k]*.5,b=128*j+page[k+1]*.5
      // Beyond four kilometres every second crown is enough.
      if(k%2&&Math.hypot(a-x,b-z)>4200)continue
      plant(a,b,page[k+2]&31,3+(page[k+2]>>5))
    }
  }
  for(const item of city.items??[])if(item.type==='tree'&&seen(item.p))plant(...item.p,9,5)
  return {
    pose:[x,z,yaw],terrain:city.terrain,trees,
    roads:city.roads.filter(r=>r.type!=='steps'&&r.p.some(p=>seen(p,60)))
      .map(r=>[r.w,r.lanes??Math.round(r.w/3.45),pack(r.p),r.type]),
    areas:city.areas.filter(a=>a.type==='water'||a.p.length>2&&a.p.some(p=>seen(p,200)))
      .map(a=>[a.type,[a.p,...a.holes??[]].map(pack)]),
    buildings:city.buildings.filter(b=>b.p.length>2&&seen(b.p[0],80))
      .map(b=>[b.height??(b.levels??b.guess??3)*3.15,Math.abs(b.id)%256,pack(b.p),b.type]),
    towers:city.buildings.map(avenueTower).filter(Boolean).map(t=>[t.center,t.foot])
  }
}
