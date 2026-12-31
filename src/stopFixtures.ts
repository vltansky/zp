import {avenueShelter,bayWidth,platform,supports,latticeStop,shelterSize} from './platforms.ts'
import type {MapDetail} from './mapDetail.ts'

export const pavilionFrame={front:.86,back:-.59,post:1.93}
// The slim road-side posts stand flush with the eave, as in the photo.
export const corner=(r:MapDetail)=>shelterSize(r).length/2-.07
// A continuous back and two full-depth sides. Keep the waiting area
// open at the front. Reuse the samples for movement and boarding.
const foldedWalls=[
  ...Array.from({length:22},(_,i)=>({u:(i-10.5)*.2,v:-.8,radius:.11})),
  ...[-2.11,2.11].flatMap(u=>Array.from({length:9},(_,i)=>({u,v:-.64+i*.19,radius:.11}))),
]
const foldedCentre=[...foldedWalls,{u:0,v:.94,radius:.066}]
// Avenue shelters add the two road-side posts and a short end panel to the
// anchored rear posts and the bench. The panel stops well short of the
// front, leaving the gap used to walk past the seat.
export function pavilionWalls(r:MapDetail){
  if(r.kind==='shelter'&&r.material==='corrugated_metal')return r.shelterFrame?.centrePost?foldedCentre:foldedWalls
  const kind=avenueShelter(r.id)
  if(!kind||latticeStop(r.id)||platform(r.id))return []
  const {front,back,post}=pavilionFrame
  return [...kind==='vault'?[{u:0,v:back,radius:.05}]:[],{u:-corner(r),v:front,radius:.05},{u:corner(r),v:front,radius:.05},...[-.5,-.32,-.14].map(v=>({u:post,v,radius:.05}))]
}

// Only the tower-side marker is visible in the 2012 avenue photograph.
export function poliakMarker(r:MapDetail){
  return r.kind==='bus_stop'&&r.id==='stop/1738581416'
}

// Rendering and collisions measure offsets along the kerb and towards traffic.
export function stopFixtures(r:MapDetail){
  // Sample both end frames and the transverse seat. The same discs
  // constrain the vehicle, waiting positions and pedestrian approaches.
  if(latticeStop(r.id)){
    const parts=[{kind:'pole',u:-3.046,v:1.31,radius:.31}]
    for(const u of [-1.68,1.68])for(let j=-3;j<=3;j++){
      parts.push({kind:'post',u,v:j*.2,radius:.112})
      if(u<0)parts.push({kind:'seat',u:-1.46,v:j*.2,radius:.157})
    }
    return parts
  }
  const wide=r.stop?.shelter||r.stop?.bench
  const spec=platform(r.id)
  const end=spec&&r.stop?.shelter?spec.bays*bayWidth/2+.52:2.58
  const parts=[{kind:'sign',u:wide?end:0,v:r.insetSign?pavilionFrame.back:wide?.38:0,radius:poliakMarker(r)?.122:.075}]
  if(r.stop?.bin)parts.push({kind:'bin',u:wide?-2.34:-.94,v:.13,radius:.245})
  if(r.stop?.shelter)for(const u of supports(r))parts.push({kind:'post',u,v:spec?-.87:-.59,radius:.08})
  // Mylenko frame 190 looks back across way 162975639. The opposite kerb
  // is 10.54 m from the platform origin. Only four blocks are in view.
  if(r.id==='stop/4126457164')for(const u of [-1.62,-.4,.82,2.04]){
    parts.push({kind:'stone',u,v:11.09,radius:.16})
  }
  return parts
}
