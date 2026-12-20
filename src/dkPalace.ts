import type {Face} from './masonry.ts'
import {opening} from './fittings.ts'

const stone=0xded9cc,aluminium=0x959a9e,frame=0xb6b7b1,shadow=0x383f47
type Lod=0|1|2

// Only the boulevard face owns the roof. Distances run from the poster
// end towards Parkova, with negative depth towards the park.
function roof(f:Face,y:number,lod:Lod){
  function deck(x:number,d:number,w:number,h:number,rise:number){
    const top=y+rise
    f.box(x,y-.08,w,rise+.08,-d,h,0x968e82,true)
    f.box(x,top,w,.08,-d,h,0x676667,true)
    for(const side of [-1,1]){
      f.box(x,top,w,.35,-d-(side>0?h-.21:0),.21,stone,true)
      f.box(x+side*(w-.2)/2,top,.2,.35,-d,h,stone,true)
    }
    if(!lod)for(let i=1;i<h;i+=1.1)f.box(x,top+.08,w-.4,.016,-d-i,.035,0x535256)
  }
  deck(21,13,21,23,2.45)
  deck(43.6,11,23.6,26,3.9)
  deck(72.8,15,22,20,9.3)
  // The aluminium organ screen wraps all four sides of the fly tower.
  // Retain its stepped outer contour even when small folds disappear.
  for(const side of [-1,1]){
    for(let i=0;i<24;i++){
      const x=61.3+i,depth=side>0?-13.3:-35.35
      const h=i<4?10.4:i<13?9.65:i<20?10.95:10.15
      f.box(x,y+1.12,.82,h-1.12,depth,1.42,i%3===0?0x858c94:aluminium,true)
      if(lod<2)f.box(x-.26,y+1.14,.12,h-1.14,depth+.09,1.6,0xb3b9bc,true)
    }
    for(let i=0;i<20;i++){
      const h=i<5?10.2:i<14?10.88:9.97
      f.box(72.8+side*11.6,y+1.12,1.24,h-1.12,-14.65-i,.8,aluminium,true)
    }
  }
  deck(72.8,20,10.6,8.7,11.05)
  if(lod<2){
    for(const x of [9,29,56,90]){
      f.box(x,y,2.55,1.5,-6,2.75,0x978e83,true)
      f.box(x,y+1.5,2.83,.16,-5.86,3.02,0x555454,true)
    }
  }
}

export function dkFront(f:Face,y:number,top:number,lod:Lod){
  const m=f.length/2,bay=f.length/16,rise=(top-y-1.36)/3
  roof(f,top,lod)
  f.box(m,top-1.36,f.length,1.44,.74,.81,stone,true)
  for(let i=0;i<16;i++){
    const x=(i+.5)*bay
    if(i!==7&&i!==8)for(let j=0;j<3;j++){
      const sill=y+j*rise
      f.box(x,sill,bay,.83,.14,.17,0x682932)
      f.pane(x,sill+.83,bay,rise-.83,.09,j+2,0x8d989f)
      if(lod<2)for(let k=-2;k<=2;k++){
        f.box(x+k*bay/5,sill,.068,rise,.22,.16,frame)
        if(!lod)f.box(x+k*bay/5,sill+.76,bay/5,.067,.235,.12,frame)
      }
    }
    if(!lod&&[3,6,10,13].includes(i)){
      f.box(x+1,y+rise*2+.14,.89,.58,.66,.66,0xb4b1a4,true)
      for(let k=0;k<6;k++)f.box(x+.71+k*.1,y+rise*2+.23,.037,.36,.68,.04,shadow)
    }
  }
  for(let i=0;i<=16;i++)if(i!==8)f.box(i*bay,y-.12,.47,top-y-1.21,.71,.83,stone,true)
  f.box(m,y,2*bay,top-y-1.36,.08,.1,shadow)
  for(let i=-4;i<=4;i++){
    f.pane(m+i*1.29,y+3.84,1.26,top-y-5.25,.17,3,0x687982)
    f.box(m+i*1.29-.63,y+3.82,.061,top-y-5.2,.24,.12,frame)
  }
  for(let i=-3;i<=3;i++){
    const x=m+i*1.32
    f.pane(x,y,1.29,2.97,.84,2,0x64727c)
    f.box(x-.64,y,.094,3.08,.96,.21,stone)
    if(!lod)f.box(x+.43,y+1,.042,.57,1.03,.09,stone)
  }
  f.box(m,y+3.05,2*bay,.42,3.1,3.2,0xb6b2a7,true)
  f.box(m,y+3.47,2*bay,1.32,3.06,.15,0x505f69,true)
  if(lod<2)for(let i=-10;i<=10;i++)f.box(m+i*.59,y+3.47,.045,1.33,3.12,.13,frame)
  f.box(m,y+4.79,2*bay,.08,3.15,.21,stone,true)
  f.text('ПК ДНІПРОСПЕЦСТАЛЬ',m,top-1.24,1.12,.81,0x204a72)
  f.box(m-6.34,top-1.22,.6,1.04,.86,.2,0x286092)
  f.box(m-6.03,top-1.22,.23,1.04,.87,.2,0xc88235)
}

// The park side has no second box office, marquee or grand staircase.
export function dkRear(f:Face,y:number,top:number,lod:Lod){
  const bay=f.length/28
  f.box(f.length/2,top-.79,f.length,.87,.31,.39,stone,true)
  for(let i=0;i<28;i++){
    const x=(i+.5)*bay
    if(i>=3&&i<11){
      if(i===6||i===7)f.box(x,y,bay-.07,4.9,.19,.23,0x50514e)
      if(lod<2)f.box(x,y,.18,top-y-.8,.26,.31,stone)
    }else for(let j=0;j<3;j++)opening(f,x,y+1.2+j*4.08,1.64,2.02,i%10,!lod,'landing')
  }
}

export function dkPosters(f:Face,y:number,top:number,lod:Lod){
  f.box(f.length/2,top-.9,f.length,.97,.27,.32,stone,true)
  for(let i=0;i<8;i++){
    const x=2+i*3.24
    opening(f,x,y+1.05,1.64,1.92,i,!lod,'landing')
    if(i>=4)opening(f,x,y+5.21,1.52,3.25,i,!lod,'landing')
  }
  for(let i=0;i<2;i++){
    const x=f.length-4.25-i*7.31
    f.box(x,y+1,6.91,top-y-3.3,.19,.24,stone)
    for(let j=0;j<2;j++){
      const h=(top-y-3.8)/2,b=y+1.21+j*(h+.09)
      f.box(x,b,6.51,h,.23,.09,[0x263d58,0x743333,0x482947,0xb4a47d][2*i+j])
      if(lod<2){
        f.text(['ТЕАТР','АФІША','МУЗИКА','БАЛЕТ'][2*i+j],x,b+h*.6,.98,.26,0xf8e9b6)
        f.box(x,b+.47,5.8,.19,.27,.05,0xc88044)
      }
    }
  }
  f.text('ДНІПРОСПЕЦСТАЛЬ',f.length-7.9,top-1.69,.88,.36,0x244666)
}
