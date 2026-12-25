// The country beyond the map: fields, villages and both reservoirs out to
// 40 km, for the view from the air. data/far_country.py bakes the two images.
// Their samples crowd towards the city, about 26 m there and 230 m at the rim.
export const country={centre:[1700,800],reach:40000,knee:20000} as const
// It starts almost underfoot, because the map can end right below the machine.
const near=60,far=39500

// One pixel of either image as a share of its width, for a world offset.
export const countryShare=(offset:number)=>{
  const a=Math.min(Math.abs(offset),country.reach)
  return .5+.5*Math.sign(offset)*a/(a+country.knee)*(country.reach+country.knee)/country.reach
}

// Angle and range pairs like reachGrid(), outer strips first, so the ring is
// painted from the back and needs no depth of its own.
export function countryGrid(n:number,m:number){
  const positions=new Float32Array(3*(n+1)*(m+1)),indices=new Uint16Array(6*n*m)
  let index=0
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const k=j*(n+1)+i
    positions[3*k]=2*i/n-1
    positions[3*k+1]=far*Math.pow(near/far,j/m)
    if(i===n||j===m)continue
    for(const v of [k,k+1,k+n+1,k+1,k+n+2,k+n+1])indices[index++]=v
  }
  return {positions,indices}
}
