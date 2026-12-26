import {HOME,quarterColors} from './profiles.ts'
import {estimatedFloors} from './residential.ts'
import type {Building} from './types.ts'

const dwellings=new Set(['apartments','residential','house','detached','dormitory'])
export function apartmentWindows(b:Building,tower:boolean){
  return tower||b.id===HOME||quarterColors.has(b.id)||dwellings.has(b.type)||
    (b.type==='yes'&&!!estimatedFloors(b))
}

// Seed by the physical opening, never by render order or atlas index.
function openingSeed(x:number,y:number,z:number){
  const seed=Math.imul(Math.round(x*4),73856093)^Math.imul(Math.round(y*4),19349663)^
    Math.imul(Math.round(z*4),83492791)
  return (seed^(seed>>>13))&255
}

// Three bytes per vertex. Zero width opts out, including cropped stair
// panes and the shop quads which bypass Face.pane entirely.
export class RoomCodes{
  private cells:number[]=[]
  pane(end:number,idx:number,w:number,h:number,x:number,y:number,z:number,inset=false){
    if(idx<0||idx>=12||w<.77||w>3.6||h<.94||h>3.25)return
    // Plain heights stop at 130. Reserve 144..255 for shallow openings
    // without extra attributes. Balcony ranges have zero width instead.
    const height=Math.round(h*40)
    this.cells.push(end,Math.round(w*40),height+(inset&&height<=111?144:0),openingSeed(x,y,z))
  }
  // A zero width keeps room projection off. Reserve the other two
  // bytes for a balcony pane's position across one shared light spill.
  balcony(end:number,start:number,stop:number){
    this.cells.push(end,0,1+Math.round(start*254),1+Math.round(stop*254))
  }
  // Halls, offices and stairs have no projected room, only a variant that also
  // picks the lamp in src/windowLight.ts, and the look in
  // src/windowDressing.ts. Below 32 it stays bare (stairs, doors)
  // or hangs tulle in a curtain wall, above it may carry blinds or curtains. Later codes override.
  sash(end:number,idx:number,w:number,h:number,x:number,y:number,z:number,bare:boolean){
    if(idx<0||idx>=12)return
    const seed=openingSeed(x,y,z)
    // Width 1 (no real room is 25 mm wide) marks glazed halls: wider or taller
    // than one sash, hung with tulle by day. The variant still picks the lamp.
    const small=bare||w<.77||h<.94,hall=!small&&(w>3.6||h>3.25)
    this.cells.push(end,Number(hall),0,small||hall?1+seed%31:32+seed%224)
  }
  // Shop glass keeps both room bytes at zero and stores its opening hours
  // in the third one (src/shopHours.ts).
  shop(end:number,hours:number){
    this.cells.push(end,0,0,hours)
  }
  pack(count:number){
    const data=new Uint8Array(count*3)
    for(let i=0;i<this.cells.length;i+=4){
      const end=this.cells[i]*3
      for(let k=end-12;k<end;k+=3){
        data[k]=this.cells[i+1]
        data[k+1]=this.cells[i+2]
        data[k+2]=this.cells[i+3]
      }
    }
    return data
  }
}
