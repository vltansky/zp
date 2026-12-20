import {apartmentBalcony} from './balcony.ts'
import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors} from './retail.ts'
import type {Elevation} from './types.ts'

const white=0xeeeadd,iron=0x413937,stone=0x85756d

function entrance(f:Face,x:number,y:number,paint:number,near:boolean){
  f.box(x,y,1.89,2.86,.16,.19,paint)
  for(const side of [-1,1]){
    const u=x+side*.423
    f.panel(u,y+.14,.78,2.09,.174,0x253338)
    f.panel(u,y+2.32,.78,.44,.174,0x687671)
    if(near){
      f.panel(u,y+.12,.78,.21,.19,paint)
      f.box(x+side*.115,y+.93,.037,.45,.257,.1,0xb4a78c)
    }
  }
}

function grille(f:Face,x:number,y:number,paint:number){
  for(let i=-5;i<=5;i++)f.panel(x+i*.145,y,.022,1.86,.155,paint)
  for(const h of [.08,1.21,1.78])f.panel(x,y+h,1.61,.036,.16,paint)
}

// The metal arch runs parallel to the pavement. A low opaque skirt
// suggests the basement descent without opening a hole in walkable terrain.
function shantaram(f:Face,x:number,y:number,lod:number){
  const dark=0x27222a
  f.box(x,y-.24,5.25,.64,1.41,1.45,0x47383a)
  f.panel(x,y+.11,4.95,.29,1.43,dark)
  f.panel(x,y+.29,3.54,1.12,.12,0x271f21)
  for(const side of [-1,1]){
    const u=x+side*2.51
    f.box(u,y+.39,.068,1.05,1.37,.073,iron)
    f.box(u,y+.88,.06,.058,1.38,1.4,iron)
    if(lod===0)for(let k=0;k<5;k++)f.box(u,y+.4,.026,.48,.22+k*.24,.032,iron)
  }
  const n=lod===2?6:12
  const curve=(a:number)=>1.3+.91*(1-a*a)
  for(let i=0;i<n;i++){
    const a=i*2/n-1,b=(i+1)*2/n-1
    const l=x+a*2.75,r=x+b*2.75,h=y+curve(a),k=y+curve(b)
    f.poly([l,h,1.59],[r,k,1.59],[r,k,0],[l,h,0],0x39343b)
    f.poly([l,h-.14,1.59],[r,k-.14,1.59],[r,k,1.59],[l,h,1.59],dark)
    if(!lod)f.box(l,h-.035,.031,.046,1.6,1.61,iron)
  }
  f.box(x,y+1.79,2.93,.64,1.65,.119,dark)
  f.text('Shantaram',x,y+1.91,.377,1.67,0xefcb76,true)
}

function musicSchool(f:Face,doors:number[],y:number,top:number,lod:number,ground:(x:number)=>number){
  const w=f.length,p=w/21,door=w*doors[1],base=ground(door)
  const rise=(top-y-.72)/5
  f.box(door,y+.86,w,.16,.19,.21,0x6d5150)
  for(const h of [top-.39,top-.65,y+rise*3+.24,y+rise*3+.55])
    f.box(door,h,w,.115,.25,.26,0x83695e)
  for(let i=0;i<21;i++){
    const x=(i+.5)*p
    for(let j=0;j<5;j++){
      if(i===10&&!j)continue
      const at=y+j*rise
      if((j===2||j===3)&&[2,4,13,17].includes(i)){
        const old=j===3
        apartmentBalcony(f,x,at+.26,2.85,rise,123+i+j,lod===0,false,{
          enclosed:i!==17||old,skirt:old?0x755f57:i===4?0xd6d4d2:0x908878,frame:old?0x56453d:white
        })
        continue
      }
      const h=at+(j?.94:1.32)
      f.roomWindow(x,h,1.57,1.85,.067,(i+3*j)%12)
      if(lod===2)continue
      f.box(x,h-.072,1.81,.076,.191,.21,0x816458)
      if(!j&&!lod)grille(f,x,h,0x655957)
      if(!lod&&j&&(i*3+j*5)%13===1){
        f.box(x+1.21,h,.73,.52,.43,.44,0xc4bcb0)
        for(let k=0;k<6;k++)f.panel(x+1.21,h+.078+k*.069,.54,.03,.446,0x736e63)
      }
    }
  }
  for(const s of [-1,1]){
    f.box(door+s*1.48,base,.46,4.12,.41,.42,white)
    f.box(door+s*1.67,base+.4,.045,.75,1.31,.05,iron)
    f.box(door+s*1.67,base+1.14,.051,.05,1.33,1.31,iron)
  }
  f.box(door,base+3.63,3.43,.51,.412,.45,white)
  f.box(door,base+3.34,2.42,.11,.95,.97,stone)
  entrance(f,door,base+.42,white,!lod)
  for(let k=0;k<3;k++)f.box(door,base-.18,3.64,.6-.14*k,.85+.32*k,.96+.32*k,stone)
  f.panel(door-2.17,base+1.64,.76,.95,.153,0x214974)
  if(!lod)f.text('ДМШ 2',door-2.17,base+2,.16,.17,white)
  shantaram(f,w*doors[0],ground(w*doors[0]),lod)
}

function workshop(f:Face,doors:number[],y:number,top:number,lod:number,ground:(x:number)=>number){
  const w=f.length,p=w/11,door=w*doors[0],g=ground(door)
  for(let i=0;i<11;i++){
    const x=(i+.5)*p
    for(let j=0;j<3;j++){
      if(i===5&&!j)continue
      const at=y+j*(top-y-.66)/3
      if(j&&[1,4,8].includes(i)){
        const yellow=j===1&&i===4
        apartmentBalcony(f,x,at+.24,2.69,3.35,i+j*10,!lod,false,{
          enclosed:!yellow&&i!==8,skirt:yellow?0xc2aa5a:0x957864,frame:0x6f573f
        })
        if(yellow&&!lod)for(let k=-8;k<=8;k++)f.panel(x+k*.16,at+.27,.023,.91,1.13,iron)
        continue
      }
      const h=at+.99
      f.roomWindow(x,h,1.56,1.86,.075,(i+j)%12)
      if(!j&&!lod)grille(f,x,h,white)
      if(lod<2)f.box(x,h-.05,1.73,.085,.18,.2,stone)
    }
  }
  f.box(door,g-.36,3.2,3.71,.17,.19,0xb38962)
  for(let k=0;k<6;k++)f.panel(door,g+.27+k*.52,3.2,.025,.18,0x715644)
  f.panel(door,g,2.28,2.99,.186,0x392d25)
  f.box(door,g,.1,2.21,.224,.05,white)
  f.panel(door,g+2.19,2.26,.54,.228,0xf4cb64)
  f.text('РЕМОНТ ОБУВИ',door,g+2.33,.26,.24,0x9c3222)
  f.box(door,g-.19,2.61,.27,.65,.71,stone)
  f.panel(door+p*2,g+.24,p*2.94,.65,.21,white)
  f.text('SECOND HAND',door+p*2,g+.32,.48,.227,0x752529)
  if(lod<2){
    f.box(door-1.94,g+1.99,.91,1.09,.23,.24,0xa43622)
    f.text('РЕМОНТ',door-1.94,g+2.65,.19,.246,white)
    for(const side of [-1,1])f.panel(door+p*2+side*1.68,g+1.09,1.14,1.53,.13,side<0?0x566c4b:0x693d37)
  }
}

function showroom(f:Face,doors:number[],y:number,top:number,lod:number,ground:(x:number)=>number){
  const w=f.length,p=w/16
  for(let i=0;i<16;i++){
    const x=(i+.5)*p,g=ground(x)
    f.roomWindow(x,top-3.62,p-.55,2.31,.06,(i*7)%12,0xbdd1d5)
    f.box(x,top-3.62,.082,2.31,.12,.08,white)
    if(doors.some(d=>Math.abs(d*w-x)<.01)){
      entrance(f,x,g,0x714b3a,!lod)
      f.box(x,g+2.86,p,.56,1.4,1.45,0x694032)
      if(i===4)f.text('МЕБЕЛЬ',x,g+2.94,.397,1.43,0xffe6b5,true)
      f.box(x,g-.26,2.57,.33,.89,.94,stone)
    }else{
      displayGlass(f,x,g+.49,p-.52,2.35,interiors.indexOf('showroom'))
      f.box(x,g+.47,p-.45,.104,.42,.43,0x75665a)
      if(lod<2)for(const s of [-1,1])f.box(x+s*p*.16,g+.51,.057,2.36,.33,.08,0x564033)
    }
    f.box(x,g+3.12,p,.75,.47,.5,i<8?0x66352b:0x3a5056)
    if(lod<2&&i%4===2){
      for(let k=0;k<9;k++)f.panel(x,g+2.64-k*.065,p-.57,.05,.32,0xbbac91)
    }
    if(lod<2)f.box(x-p/2+.16,g,.32,top-g-.18,.36,.38,0xded0b7)
  }
  f.box(w/2,y+4.22,w,.22,.62,.66,0xe8dbc9)
}

export function streetElevation(f:Face,id:number,doors:number[],bottom:number,y:number,top:number,lod:number,elevation:Elevation){
  const w=f.length,ground=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  const shop=id===47497167
  f.panel(w/2,bottom,w,top-bottom,0,shop?0xd4cab8:id===164367176?0xb5a194:0xb49d7c,shop?f.batches.paint:f.batches.brick)
  f.panel(w/2,bottom,w,y+.92-bottom,.026,shop?stone:0x5d4643)
  f.box(w/2,top-.16,w,.16,.28,.31,stone)
  if(shop)showroom(f,doors,y,top,lod,ground)
  else if(id===164367176)musicSchool(f,doors,y,top,lod,ground)
  else workshop(f,doors,y,top,lod,ground)
}
