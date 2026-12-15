export const circusId=112599984,festivalId=2852676

// Local coordinates along each front and out into the open forecourt.
// Keep the trees along the sides and the sidewalk across the avenue.
export function frontCourt(x:number,z:number){
  const a=x-1891,b=z-432.75,d=.771*b-.636*a
  if(d> -3&&d<77&&Math.abs(.771*a+.636*b)<33)return true
  const u=x-2265.835,v=z-1170.165,t=.777*v-.629*u
  return t> -2&&t<114&&Math.abs(.777*u+.629*v)<48
}
