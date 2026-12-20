import type {periodVehicle} from './periodFleet.ts'

type Panel=(x:number,y:number,z:number,w:number,h:number,d:number,colour:number)=>void
const black=0x23272d,silver=0xbfc1be

// The donor owns the lights, bumpers and moving doors. Only add fittings
// inside the measured window and grille recesses.
export function periodTrim(v:NonNullable<ReturnType<typeof periodVehicle>>,panel:Panel,near:boolean){
  if(!near)return
  const {name}=v
  if(v.body==='Bogdan'){
    if(name==='PAZ-32054'){
      for(const side of [-1,1])for(let i=0;i<5;i++)
        panel(-1.92+i*.93,1.83,side*1.117,.034,.94,.027,silver)
    }
    if(name==='Ataman A09204'||name==='BAZ-A079'){
      panel(3.608,1.073,0,.018,.252,.99,black)
      for(let i=-2;i<=2;i++)panel(3.622,1.073+i*.046,0,.011,.011,.947,silver)
      panel(3.633,1.073,0,.016,.077,.135,name==='Ataman A09204'?silver:0x284351)
    }
  }else if(name.startsWith('LT')){
    panel(2.839,.881,0,.042,.193,.88,black)
    for(const y of [.827,.88,.933])panel(2.864,y,0,.011,.009,.84,0x626669)
    panel(2.879,.881,0,.022,.098,.098,silver)
  }else if(name.startsWith('BAZ')){
    for(const side of [-1,1]){
      panel(-1.72,1.748,side*.937,.043,.706,.035,black)
      panel(-1.39,1.926,side*.939,2.58,.023,.035,black)
    }
  }
}
