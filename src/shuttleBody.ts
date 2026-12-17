// Keep a fixed identity for the entire service, even after departure.
// The first part of the travel clears the gasket before sliding back.
export function shuttleMotion(seed:number,door:number){
  return {ruta:seed%4>=2,dx:-Math.max(0,door-.12)*1.25,dz:Math.min(1,door/.12)*.145}
}
