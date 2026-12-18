import {Face,hash} from './masonry.ts'
import {apartmentBalcony} from './balcony.ts'

// Domik.ua, 2 October 2018. Full-height masonry piers, unglazed
// parapets and continuous horizontal runs of enclosed loggias.
// Widths, occupancy and the unseen opposite elevation are estimates.
export function centralLoggia(f:Face,x:number,floor:number,bay:number,rise:number,index:number,seed:number,lod:number,last:boolean){
  const w=bay-.24,y=floor+.23
  const pier=index%4===0
  const wide=pier||index%4===1
  const depth=pier?1.41:.91
  const finish=f.batches.brick
  if(lod===2){
    f.panel(x,y+.87,w,1.73,.27,0x5f5956)
    f.pane(x,y+.93,w-.04,1.56,.34,seed%12,0xced4d3)
    return
  }
  if(!wide&&index%4===2){
    apartmentBalcony(f,x,y,w,rise,seed,lod===0,false)
    return
  }
  if(last){
    f.box(x,floor+rise+.028,bay,.24,depth+.17,depth+.19,0x9f9685)
    f.panel(x,floor+rise+.252,bay,.37,depth+.17,0xbfb79f,finish,2.56,.91)
    f.box(x,floor+rise+.616,bay,.064,depth+.23,depth+.24,0x7c7467)
  }
  const open=hash(seed+5)>(pier?.5:.91)
  const frame=hash(seed+2)>.52?0xe2e0d7:0x77665a
  f.box(x,y-.166,bay,.17,depth+.04,depth+.055,0x938877)
  f.panel(x,y,w,rise-.17,.044,0x483f3a)
  f.box(x,y,w,.91,depth,.15,0x90856f)
  f.panel(x,y+.024,w-.018,.864,depth+.008,0xd2cabb,finish,2.56,.79)
  f.box(x,y+.907,w,.058,depth+.063,.238,0x706356)
  for(const side of [-1,1]){
    const width=pier?.291:.117,a=x+side*(bay-width)/2
    const wallDepth=depth+(pier?.21:.079)
    f.box(a,y-.17,width,rise,wallDepth,wallDepth+.015,0xafa797)
    f.panel(a,y-.17,width,rise,wallDepth+.009,0xd2c6ae,finish,2.56,.89)
  }
  const h=rise-1.148
  if(open){
    f.pane(x,y+.76,w*.68,1.49,.071,seed%12,0x948a7e)
    f.panel(x,y+1.11,w,.032,depth+.007,0x534e47)
    for(const dir of [-1,1])f.panel(x+dir*w*.35,y+.95,.031,.18,depth,0x504940)
  }else{
    const count=w>3.4?3:2
    for(let k=0;k<count;k++){
      const u=x-w/2+w*(k+.5)/count
      f.pane(u,y+.95,w/count,h,depth-.084,(seed+k)%12,0xb4c2c4)
      if(k)f.panel(u-w/(2*count),y+.95,.058,h,depth-.041,frame)
    }
    f.panel(x,y+.95,w,.068,depth-.027,frame)
    if(!lod&&seed%4)f.panel(x,y+2.223,w,.047,depth-.024,frame)
  }
  if(!lod&&hash(seed+37)>.66)f.patina(x,y+.03,w,.83,depth+.019,1)
}
