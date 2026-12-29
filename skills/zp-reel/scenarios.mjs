// Metres along and across the lane. The browser and headless physics runner
// share these initial conditions. Only the game computes motion after release.
export function scenario(name){
  if(name==='chain-crash')name='pileup'
  if(!['collision','pileup','rollover'].includes(name))throw Error('Choose collision, pileup (chain-crash) or rollover')
  const roll=name==='rollover'
  const cars=roll?[[13,0,true]]:[[10,.74]]
  if(name==='pileup')cars.push([16,.83])
  return {name,start:roll?-15:-10,speed:roll?40:23,gear:roll?5:3,model:roll?3:2,cars}
}

export function storyboard(names,preview){
  return {season:'summer',width:preview?384:896,height:preview?216:504,fps:preview?10:24,
    shots:names.split(',').map(id=>({id,seconds:2.5,native:true,hour:14,
      anchor:[33.26846501789038,-163.07103837778232],data:scenario(id)}))}
}

// Serialized by Playwright. Run again after streaming to reset the starting grid.
export function stage({shot,release}){
  const {player:p,traffic,tracks,world,replay}=sim
  const {start,speed,model,gear,cars}=shot.data
  const [x,z]=shot.anchor,yaw=-.8981276870446828,u=Math.sin(yaw),v=-Math.cos(yaw)
  const position=(at,right=0)=>({x:x+u*at-v*right,z:z+v*at+u*right})
  if(!p.drive)p.toggle('opening')
  p.resetHandling()
  Object.assign(p,position(start),{drive:true,view:0,yaw,pitch:-.08,model,gear,speed:release?speed:0,side:0,steer:0,contacts:0})
  p.y=world.ground(p.x,p.z,undefined,true)
  tracks.update(p,260)
  if(!release)return
  const source=traffic.cars.find(c=>!c.service)
  if(!source||!sim.fleet||sim.ui.paused)throw Error('Start an unpaused game with traffic enabled')
  const targets=cars.map(([at,right,cross],i)=>({...source,...position(at,right),
    u:cross?-v:u,v:cross?u:v,speed:0,curvature:0,sweep:0,metres:0,seed:3+i,
    shape:i?.38:.99,paint:i?.72:.35,knock:{vx:0,vz:0,spin:0,rest:8}}))
  traffic.cars=[...targets,...traffic.cars.filter(c=>Math.hypot(c.x-x,c.z-z)>90)]
  traffic.index()
  replay.targets=targets
}

export function verifyEvents(name,events){
  if(events.impact==null)throw Error(name+' missed the vehicle impact')
  if(name==='rollover'&&events.inverted==null)throw Error('Target never reached the upside-down phase')
  if(name==='pileup'&&events.secondary==null)throw Error('No secondary impact')
}
