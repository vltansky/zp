import {apartmentBalcony} from './balcony.ts'
import {downspout} from './downspout.ts'
import {floorAboveStairToe,riser,tread} from './entrances.ts'
import type {Face} from './masonry.ts'
import {sobornyi175Doors,sobornyi175Risalits} from './quarter12.ts'
import type {Elevation} from './types.ts'

type Door=typeof sobornyi175Doors[number]

function portraitDoor(f:Face,door:Door,grade:Elevation,lod:number){
  const x=f.length*door.center
  const sill=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,grade,door)
  const half=door.width*.5,jamb=.19,stone=0xe3ccb0
  const offset=door.edge===13&&door.center<.8?.148:0
  const head=door.head==='round'?.89:door.head==='segment'?.37:0
  const spring=sill+(door.head==='round'?2.81:2.32),lower=sill-.036
  f.box(x-half+.095,lower,jamb,spring-lower,.152+offset,.19,stone)
  f.box(x+half-.095,lower,jamb,spring-lower,.152+offset,.19,stone)
  f.panel(x,sill,door.width-.31,spring-sill,.104+offset,door.tint)
  if(head){
    const n=lod===2?5:12
    const point=(i:number,r:number,h:number,d:number)=>{
      const a=i*Math.PI/n
      return [x-r*Math.cos(a),spring+h*Math.sin(a),d] as const
    }
    for(let i=0;i<n;i++){
      const a=point(i,half-jamb,head,.159+offset),b=point(i+1,half-jamb,head,.159+offset)
      const c=point(i+1,half,head+jamb,.159+offset),d=point(i,half,head+jamb,.159+offset)
      f.poly([...a],[...b],[...c],[...d],stone)
      f.poly([x,spring,.107+offset],[b[0],b[1],.107+offset],[a[0],a[1],.107+offset],[x,spring,.107+offset],
        door.head==='round'?0x53675d:door.tint)
    }
  }else f.box(x,spring,door.width+.14,.17,.144+offset,.19,stone)
  if(door.head==='round'){
    f.pane(x,sill+2.24,door.width-.63,.54,.121,5,0xa6afa0)
    f.box(x,sill+2.17,door.width-.33,.068,.141,.043,0x65483c)
    if(lod<2)for(const bar of [-.46,0,.46])f.box(x+bar,sill+2.18,.048,.94,.121,.052,0x644f41)
  }
  if(lod<2){
    f.box(x+.52,sill+.98,.036,.19,.166+offset,.071,0x9f9a8d,true)
    f.panel(x+.27,sill+1.85,.19,.09,.123+offset,0xb7aa8e)
  }
  for(let i=0;i<door.count;i++){
    const depth=door.landing+i*tread,y=sill-i*riser
    f.box(x,y-.21,door.width+.18,.21,depth,depth,0x726a62,true)
    f.box(x,y-.042,door.width+.23,.042,depth+.02,.092,0xa69886,true)
  }
}

// The back has exposed brick, a rendered ground storey and stair risalits.
// Leave the street facades and tower in the existing civic renderer.
export function sobornyi175Rear(f:Face,edge:number,bottom:number,y:number,top:number,rise:number,grade:Elevation,lod:number){
  const w=f.length,brick=0xb7ab9b,plaster=0xd5bf9f
  const north=edge===13,doorways=sobornyi175Doors.filter(d=>d.edge===edge)
  const ground=(x:number)=>grade(f.x+f.u*x,f.z+f.v*x)
  const band=Math.min(y+rise+.12,top-2.2)
  f.panel(w/2,bottom,w,band-bottom,0,plaster,f.batches.stucco,3,.77)
  f.panel(w/2,band,w,top-band,0,brick,f.batches.brick,2.58,.86)
  f.box(w/2,bottom,w,Math.min(y+.19-bottom,.94),.071,.102,0x8f8171)
  f.box(w/2,band-.017,w,.097,.088,.088,0xb8a589)
  f.box(w/2,top-.26,w+.045,.108,.13,.15,0x8e7f6f)
  f.box(w/2,top-.126,w+.061,.126,.173,.197,0xc2ad91)
  const towers=north?sobornyi175Risalits.map(t=>t*w):[]
  for(const x of towers){
    const width=2.98,low=ground(x),lip=top-.05
    f.box(x,band,width,lip-band,.216,.226,0xb09f8c)
    f.panel(x,band,width-.035,lip-band,.222,brick,f.batches.brick,2.58,.81)
    f.box(x,low-.08,width,band-low+.09,.137,.146,0xc4ac8e)
    f.box(x,top-.19,width+.23,.14,.28,.236,0x9b876d)
    f.box(x,top-.055,width+.175,.246,.23,.246,0xbba58b)
    for(let j=1;j<=4;j++){
      const floor=y+j*rise+.71
      f.panel(x,floor-.035,.87,1.61,.231,0x736258)
      f.pane(x,floor,.73,1.47,.241,(j*3+2)%12,0x88918c)
    }
    const s=top-.78,r=.24
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=(i+1)*Math.PI/4
      f.poly([x,s,.241],[x+r*Math.cos(a),s+r*Math.sin(a),.241],
        [x+r*Math.cos(b),s+r*Math.sin(b),.241],[x,s,.241],0x777067)
    }
  }
  const n=Math.max(1,Math.round(w/3.15)),pitch=w/n
  const stacks=north?[.074,.112,.312,.391,.495,.617,.778,.845]:[.16,.275,.437,.532,.662,.77,.87]
  const stackBays=new Set(edge===12?[]:stacks.map(t=>Math.round(t*n-.5)))
  const colours=[0xbdbfba,0x507366,0x775b48,0xc9cbc1,0x9d9e92]
  for(let i=0;i<n;i++){
    const x=pitch*(i+.5),door=doorways.some(d=>Math.abs(d.center*w-x)<d.width*.5+.68)
    if(towers.some(at=>Math.abs(at-x)<2.06))continue
    for(let j=0;j<=4;j++){
      if(!j&&door)continue
      const low=j?y+j*rise+.77:ground(x)+1.27,win=j?1.32:1.24
      const seed=113+i*739+j*71+edge*137
      if(j&&stackBays.has(i)&&lod<2){
        const trim=colours[(i+2*j)%colours.length]
        apartmentBalcony(f,x,y+j*rise+.18,Math.min(2.85,pitch-.19),rise,seed,lod===0,false,
          {enclosed:(i+j)%5!==1,skirt:trim,frame:(i+j)%3?0xb9b9ae:trim})
      }else{
        f.panel(x,low-.03,win+.14,1.65,.028,0x8e7a67)
        f.pane(x,low,win,1.53,.039,(seed+j)%12,0xc3c1ae)
        f.box(x,low-.058,win+.19,.063,.106,.14,0xd4c0a1)
        if(!j&&!lod)for(const side of [-1,0,1])f.box(x+side*.32,low,.021,1.48,.069,.044,0x5f5b50)
      }
    }
  }
  if(edge!==12){
    const pipeY=band+.1
    f.box(w/2,pipeY-.12,w,.047,.121,.049,0x544c3e)
    for(const x of [w*.045,w*.96])downspout(f,x,top,grade,'grey',!lod,pipeY)
  }
  for(const door of doorways)portraitDoor(f,door,grade,lod)
}
