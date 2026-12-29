import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {scenario,verifyEvents} from './scenarios.mjs'

// Keep rendering, road streaming, setup and asset loading outside the timing.
export async function fixture(root,name){
  const load=file=>import(pathToFileURL(join(root,'src',file+'.ts')))
  const {Player}=await load('motion'),{Traffic,hits}=await load('traffic'),{targetAt}=await load('contactTargets')
  const {model,speed,gear,cars,start}=scenario(name)
  const cell={parked:[],solids:[]},street={edge:{r:{w:5.8}},d:0}
  const world={signals:{lanes:[]},cells:new Map(),near:()=>cell,crossingAt:()=>undefined,street:()=>street,
    ground:()=>0,wall:()=>false,wet:()=>false}
  const traffic=new Traffic(world),district={pages:new Map()},movers={shove:traffic.shove,loose:{at:()=>undefined}}
  const lane={road:{bridge:false},a:[0,-20],u:0,v:-1}
  return ()=>{
    const p=Object.assign(new Player(world),{drive:true,sport:true,model,speed,gear})
    const targets=cars.map(([at,x,cross],i)=>({x,z:start-at,u:cross?1:0,v:cross?0:-1,
      speed:0,seed:3+i,metres:0,lane,knock:{vx:0,vz:0,spin:0,rest:8}}))
    traffic.cars=targets
    traffic.index()
    p.obstacle=(x,z,r)=>targets.some(o=>hits(o,x,z,r))
    p.vehicleTarget=(x,z,r)=>targetAt(world,district,targets,x,z,r,movers)
    return ()=>{
      const events={}
      for(let frame=0;frame<60;frame++){
        for(let j=0;j<5;j++)p.tick(1/120,0,0,false,false,false)
        for(let j=0;j<2;j++)for(let i=0;i<targets.length;i++)
          if(targets[i].knock)traffic.slide(targets[i],i,1/48,p,false)
        if(p.impact?.kind==='car')events.impact??=frame
        const roll=targets[0].knock?.rollHit
        if(roll?.air&&Math.abs(roll.angle)>=Math.PI)events.inverted??=frame
        if(targets[1]?.knock?.vx||targets[1]?.knock?.vz)events.secondary??=frame
      }
      return events
    }
  }
}

export async function measure(root,name){
  const prepare=await fixture(root,name),samples=[]
  let events
  for(let i=0;i<160;i++){
    const run=prepare(),t=performance.now()
    events=run()
    const ms=performance.now()-t
    verifyEvents(scenario(name).name,events)
    if(i>=60)samples.push(ms)
  }
  samples.sort((a,b)=>a-b)
  return {events,steps:60,samples:samples.length,p50Ms:samples[49],p95Ms:samples[94]}
}
