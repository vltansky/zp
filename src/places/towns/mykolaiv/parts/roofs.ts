import type {Face} from '../../../../masonry.ts'
import {bays} from './walls.ts'

/** Hipped roof over a plan rectangle of the wall frame, d0 behind d1. `gable` keeps both ends upright. */
export function hipped(f:Face,x0:number,x1:number,d0:number,d1:number,y:number,rise:number,lod:number,col:number,{over=.4,gable=false,seams=0}={}){
  const [l,r,b,t]=[x0-over,x1+over,d0-over,d1+over],top=y+rise
  const wide=r-l>=t-b,run=gable?0:Math.min(r-l,t-b)/2
  const [a,c]:[number,number,number][]=wide
    ?[[l+run,top,(b+t)/2],[r-run,top,(b+t)/2]]
    :[[(l+r)/2,top,b+run],[(l+r)/2,top,t-run]]
  if(wide){
    f.poly([l,y,t],[r,y,t],c,a,col)
    f.poly([r,y,b],[l,y,b],a,c,col)
    f.poly([l,y,b],[l,y,t],a,a,col)
    f.poly([r,y,t],[r,y,b],c,c,col)
  }else{
    f.poly([l,y,b],[l,y,t],c,a,col)
    f.poly([r,y,t],[r,y,b],a,c,col)
    f.poly([l,y,t],[r,y,t],c,c,col)
    f.poly([r,y,b],[l,y,b],a,a,col)
  }
  f.poly([l,y,b],[r,y,b],[r,y,t],[l,y,t],col,.7)
  if(lod||!seams||!wide)return
  // Standing seams on the two long slopes, lifted clear of the sheet.
  bays(l+run,r-run,Math.round((r-l-2*run)/seams),x=>{
    for(const [d,s] of [[t,1],[b,-1]])
      f.poly([x-s*.05,y+.05,d],[x+s*.05,y+.05,d],[x+s*.05,top+.05,(b+t)/2],[x-s*.05,top+.05,(b+t)/2],col,.8)
  })
}
