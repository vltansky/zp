import {stairs} from './entrances.ts'
import {steps} from './facades.ts'
import type {Face} from './masonry.ts'

// The front starts at the court end of the block. Keep the plaque at
// the projection of OSM node 13961871568 even if the wall is resampled.
export function baida(f:Face,y:number,top:number,lod:number){
  const stone=0xbdb5a8,metal=0x343c44,w=f.length
  const plaque=(2360.65-f.x)*f.u+(1264.44-f.z)*f.v
  const entry=stairs.get(9298377)!
  const door=entry.center*w
  const floor=y+entry.rise
  f.box(w/2,y-2,w,6.7,.085,.1,0x777573)
  for(let i=0;i<14;i++){
    const x=(i+.5)*w/14
    if(Math.abs(x-door)<7.5||Math.abs(x-plaque)<1.5)continue
    f.pane(x,floor+.38,2.91,3.17,.13,7,0x83959c)
    f.box(x,floor+.28,3.08,.13,.33,.29,stone)
    f.box(x,floor+.38,.073,3.17,.18,.08,metal)
  }
  f.box(w/2,y+4.58,w,.21,.37,.38,stone)
  for(let i=0;i<14;i++){
    const x=(i+.5)*w/14
    for(let j=0;j<5;j++){
      const sill=y+5.4+j*(top-y-4.8)/5
      f.pane(x,sill,1.94,1.83,.045,(i+3*j)%6)
      if(lod===0)f.box(x,sill-.095,2.12,.095,.2,.22,stone)
    }
  }
  for(let i=0;i<=14;i++)f.box(i*w/14,y+4.7,.39,top-y-4.7,.22,.24,0xe0d8c9)
  f.box(door,y+4.15,13,.42,2.9,2.94,metal)
  f.box(door,y+4.44,13,.14,2.94,2.98,stone)
  f.text('БАЙДА',door,y+3.35,.73,2.89,0xffdfa5,true)
  f.box(door,y+3.25,12.9,.91,2.86,.24,metal,true)
  for(let i=0;i<10;i++){
    const x=door+(i-4.5)*1.14
    f.pane(x,floor,1.08,3.9,.14,7,0x93a9b4)
    f.box(x+.565,floor,.065,4.24,.23,.12,metal)
    if(i>=3&&i<=6)f.box(x+.41,floor+1.1,.043,.69,.31,.09,stone)
  }
  steps(f,9298377,y,stone)
  if(lod===2)return
  f.box(plaque,floor+.69,1.05,1.46,.2,.14,0x302e2d)
  f.box(plaque,floor+1.19,.7,.81,.23,.04,0x795b3a)
  f.text('В’ЯЧЕСЛАВ',plaque,floor+.97,.125,.22,0xe4d1ab)
  f.text('ЧОРНОВІЛ',plaque,floor+.79,.155,.22,0xe4d1ab)
}
