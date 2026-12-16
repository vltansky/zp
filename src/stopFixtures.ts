import {bayWidth,platform,supports} from './platforms.ts'
import type {MapDetail} from './mapDetail.ts'

// Rendering and collisions measure offsets along the kerb and towards traffic.
export function stopFixtures(r:MapDetail){
  const wide=r.stop?.shelter||r.stop?.bench
  const spec=platform(r.id)
  const end=spec&&r.stop?.shelter?spec.bays*bayWidth/2+.52:2.58
  const parts=[{kind:'sign',u:wide?end:0,v:wide?.38:0,radius:.075}]
  if(r.stop?.bin)parts.push({kind:'bin',u:wide?-2.34:-.94,v:.13,radius:.245})
  if(r.stop?.shelter)for(const u of supports(r))parts.push({kind:'post',u,v:spec?-.87:-.59,radius:.08})
  // Mylenko frame 190 looks back across way 162975639. The opposite kerb
  // is 10.54 m from the platform origin. Only four blocks are in view.
  if(r.id==='stop/4126457164')for(const u of [-1.62,-.4,.82,2.04]){
    parts.push({kind:'stone',u,v:11.09,radius:.16})
  }
  return parts
}
