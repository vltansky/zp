import type {Service} from './busNetwork.ts'

// The model belongs to the vehicle for its entire journey. Unspecified
// services retain their seeded model when a stop or route changes.
// The first part of the travel clears the gasket before sliding back.
export function shuttleMotion(seed:number,door:number,model?:Service['shuttle']){
  return {ruta:model?model==='Ruta':seed%4>=2,dx:-Math.max(0,door-.12)*1.25,dz:Math.min(1,door/.12)*.145}
}
