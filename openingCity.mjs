import {gunzipSync,gzipSync} from 'node:zlib'

// Use the final survey so the starter and full World see the same outlines,
// estimated storeys and height samples. Keep a margin beyond the playable edge.
export function openingCity(bytes){
  const city=JSON.parse(gunzipSync(bytes))
  const place=city.places.find(p=>p.id==='april')
  const [x,z]=place.p,r=850
  const near=([a,b])=>Math.abs(a-x)<r&&Math.abs(b-z)<r
  const touches=({p})=>p.some(near)
  const t=city.terrain
  const i=Math.floor((x-r-t.x)/t.step),j=Math.floor((z-r-t.z)/t.step)
  const n=Math.ceil(2*r/t.step)+2
  const terrain={x:t.x+i*t.step,z:t.z+j*t.step,nx:n,nz:n,step:t.step,
    h:Array.from({length:n*n},(_,k)=>t.h[(j+Math.floor(k/n))*t.nx+i+k%n])}
  return gzipSync(JSON.stringify({terrain,places:[place],bounds:[x-650,z-650,x+650,z+650],
    roads:city.roads.filter(touches),buildings:city.buildings.filter(touches),
    areas:city.areas.filter(touches),items:city.items.filter(o=>near(o.p)),
    trees:{pages:city.trees.pages.filter(([a,b])=>near([a*128+64,b*128+64]))}}))
}
