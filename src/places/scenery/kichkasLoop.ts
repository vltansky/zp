import type {World} from '../../geography.ts'
import type {Site} from '../../landmarks.ts'
import type {City,Point} from '../../types.ts'

// Pavlo-Kichkas terminal. Trees and mast are estimates from the 2017 and
// 2020 overhead views, not survey pins. See docs/trams.md.
export const mast:Point=[2777.2,-4857.5]
export const firs:[number,number,number][]=[
  [2769,-4856,3.7],[2774,-4852,4.4],[2779,-4850,4.7],[2784,-4853,4.6],
  [2781,-4844,4.1],[2788,-4847,5.1],[2791,-4853,4.8],[2795,-4858,5.2],
  [2796,-4846,4.6],[2800,-4850,4.2],[2791,-4865,3.9],[2799,-4866,4.6],
  [2804,-4861,4.2],[2801,-4872,4.4],[2806,-4869,3.8]
]

export function loopWire(city:City){
  const track=city.roads.find(r=>r.id===82379376&&r.tramPower==='contact_line')
  if(!track)return []
  // Use the actual post-spacing contact wire joints, never the raw OSM
  // positions. Short chords fan around the bend between the two tangents.
  const arc=track.p.filter(([x,z])=>x<2814&&z> -4874)
  const anchors=arc.filter((_,i)=>i%2===0||i===arc.length-1)
  const end=arc.at(-1)
  if(end){
    // The long eastern tangent has no interior OSM vertex. Meet the
    // middle joint of the same six-metre chord mesh as railAndDeck.
    const next=track.p[track.p.indexOf(end)+1]
    if(next){
      const dx=next[0]-end[0],dz=next[1]-end[1],n=Math.ceil(Math.hypot(dx,dz)/6)
      if(n>1)anchors.push([end[0]+dx*Math.floor(n/2)/n,end[1]+dz*Math.floor(n/2)/n])
    }
  }
  return anchors
}

export function loopMast(w:World,s:Site,wire:Point[]){
  const [x,z]=mast,y=w.height(x,z),steel=0x504f49
  const top=Math.max(y+8.25,...wire.map(p=>w.height(...p)+7.35))
  s.bar(x,y-.22,z,x,y+.84,z,.59,0x797872)
  s.bar(x,y+.8,z,x,top+.36,z,.34,0xb4b2a9)
  for(const at of [y+.82,top-.18,top,top+.34])s.bar(x,at-.05,z,x,at+.05,z,.41,steel)
  s.range=225
  for(const [a,b] of wire){
    const end=w.height(a,b)+6.2
    const u=x+(a-x)*.65,v=z+(b-z)*.65,h=top+(end+.47-top)*.65-.23
    s.bar(x,top,z,u,h,v,.032,steel)
    s.bar(u,h,v,a,end+.47,b,.032,steel)
    s.bar(a,end,b,a,end+.47,b,.042,steel)
    s.bar(a,end+.25,b,a,end+.4,b,.13,0x49392b)
    s.put(a,end+.058,b,.13,.105,.12,steel)
  }
}
