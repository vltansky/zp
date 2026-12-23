export const entryAltitude=215
export const maxAltitude=900

// Ease toward a plan view beyond the old zoom limit. Even at maximum
// tilt the top of the frame must hit terrain before the 1580 m far plane.
export function mapTilt(tilt:number,altitude:number){
  const wide=Math.max(0,(altitude-455)/(maxAltitude-455))
  return tilt*(1-.55*wide)
}
