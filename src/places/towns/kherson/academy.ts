import {flyFlag,stateFlag} from '../../../flagCloth.ts'
import {Face} from '../../../masonry.ts'
import {halfDisc,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {axes,band,block,sides,type Lod,type Rect} from './parts/masses.ts'
import {door,sash} from './parts/openings.ts'
import {trident} from './parts/trident.ts'

// The maritime academy on проспект Ушакова, after a street photograph of the front.
// Heights are counted from the window rows. The rear walls are not documented and stay plain.
const white=0xefede6,grey=0xb9bcc1,deep=0x9da1a8,seam=0xa4a8ae,stone=0x8f9296,roof=0x7f7b77,blue=0x1f4e9c
const rows=[1.5,5.7,10] as const,eaves=13.7,mid=46,recess=-1.2

/** Joints of the rusticated render. */
function rustic(f:Face,x0:number,x1:number,y:number,top:number,d:number,lod:Lod,col=seam){
  if(lod)return
  for(let h=y+.6;h<top-.2;h+=.6)f.panel((x0+x1)/2,h,x1-x0,.05,d+.015,col)
}

function cornice(f:Face,r:Rect,y:number,out:number,h:number,lod:Lod){
  band(f,r,y-h*.55,h*.3,out*.3,white)
  band(f,r,y-h*.25,h*.5,out,white)
  if(!lod)band(f,r,y-h*.35,h*.1,out*.6,deep)
}

/** A flat pilaster with two small volutes. */
function pilaster(f:Face,x:number,y:number,top:number,w:number,d:number,lod:Lod){
  f.box(x,y,w,top-y,d+.2,.2,white)
  if(lod===2)return
  f.box(x,y,w+.16,.35,d+.28,.28,white)
  f.box(x,top-.18,w+.5,.18,d+.36,.36,white)
  if(lod)return
  for(const s of [-1,1]){
    f.box(x+s*(w/2+.02),top-.5,.36,.32,d+.34,.34,white)
    f.panel(x+s*(w/2+.02),top-.42,.16,.16,d+.36,deep)
  }
}

function wing(f:Face,x0:number,x1:number,y:number,lod:Lod,count:number){
  const at=axes(x0,x1,count),step=(x1-x0)/count
  rustic(f,x0,x1,y+1,y+4.7,0,lod)
  f.box((x0+x1)/2,y+4.75,x1-x0,.35,.22,.22,white)
  for(const x of at){
    sash(f,x,y+rows[0],1.65,2.3,0,lod,{trim:white,band:.12,sill:true})
    // A blind round head stands over the middle row, a grey field between the two rows.
    f.panel(x,y+5.1,step-.9,8,.02,grey)
    if(lod<2)halfDisc(f,x,y+8,1,.05,deep,lod?8:14)
    sash(f,x,y+rows[1],1.65,2.25,0,lod,{trim:white,band:.16,sill:true})
    sash(f,x,y+rows[2],1.65,2.2,0,lod,{trim:white,band:.16,sill:true})
  }
  for(let i=0;i<=count;i++)pilaster(f,x0+(x1-x0)*i/count+(i?i===count?-.45:0:.45),y+5.1,y+13,.85,0,lod)
}

/** The arms on a blue shield between two flags, as on the stage of the tower. */
function arms(f:Face,x:number,y:number,d:number,lod:Lod){
  f.box(x,y,1.9,2.3,d+.12,.12,0xb98a2e)
  f.box(x,y+.14,1.6,2,d+.16,.16,0x1b3f8f)
  trident(f,x,y+.35,1.55,d+.17,lod,0xf4c400)
  for(const s of [-1,1])for(const [k,c] of [[0,0xf0c23a],[.45,0x3d78c4]] as const){
    const near:[number,number]=[x+s,y+.35+k],far:[number,number]=[x+s*2.5,y+.75+k],[l,r]=s>0?[near,far]:[far,near]
    f.poly([...l,d+.08],[...r,d+.08],[r[0],r[1]+.45,d+.08],[l[0],l[1]+.45,d+.08],c)
  }
}

function portal(f:Face,y:number,lod:Lod){
  const x0=mid-4.4,x1=mid+4.4,inner=-2.4
  for(const x of [x0+.35,x1-.35])f.box(x,y,.7,4.9,.06,2.4,white,true)
  f.box(mid,y+3.9,8.8,1,.06,2.4,white,true)
  f.box(mid,y+4.9,9.3,.28,.3,1.6,white,true)
  f.box(mid,y+4,6.4,.7,.14,.08,0x2f9ab8)
  if(lod<2)f.text('Приймальна комісія',mid,y+4.15,.42,.16,0xffffff)
  f.panel(mid,y,7.4,3.9,inner+.03,white)
  for(const k of [-1,0,1]){
    door(f,mid+k*2.55,y+.45,1.5,2.5,inner+.04,lod,0xe9ebea)
    if(lod<2)for(const s of [-1,1])f.pane(mid+k*2.55+s*.37,y+1.1,.5,1.7,inner+.14,3)
    f.pane(mid+k*2.55,y+3.05,1.5,.6,inner+.12,3)
  }
  for(const s of [-1,1])f.panel(mid+s*1.28,y+.5,.75,3,inner+.1,0x8b8f99)
  // The steps stay inside the doorway, so the walk in front is level as mapped.
  for(let i=0;i<3;i++)f.box(mid,y,7.4,.15*(i+1),-.1-i*.35,2.3-i*.35,stone,true)
}

function centre(f:Face,y:number,lod:Lod){
  const x0=37.4,x1=54.6,high=y+17.4,w=(x1-x0)/5
  block(f,[x0,x1,-6,recess],y+4.9,high,grey)
  for(const s of [-1,1])block(f,[s<0?x0:mid+4.4,s<0?mid-4.4:x1,-6,recess],y-1,y+4.9,grey)
  for(const s of [-1,1])sash(f,mid+s*6.5,y+rows[0],1.7,2.5,recess,lod,{trim:white,band:.15,sill:true})
  for(let i=0;i<5;i++){
    const x=x0+(i+.5)*w
    f.panel(x,y+5.2,w-.9,8,recess+.02,deep)
    for(const h of [rows[1],rows[2]])sash(f,x,y+h,1.8,2.5,recess,lod,{trim:white,band:.14,sill:true})
  }
  for(let i=0;i<=5;i++)pilaster(f,x0+i*w+(i?i===5?-.4:0:.4),y+5,y+13.2,.85,recess,lod)
  f.box(mid,y+13.2,x1-x0,.3,recess+.3,.3,white)
  rustic(f,x0,x1,y+13.3,high-.5,recess,lod)
  for(const [i,line] of ['Херсонська','Державна морська','Академія'].entries())
    if(lod<2)f.text(line,mid,y+15.95-i*1.05,.86,recess+.12,blue)
    else f.panel(mid,y+16-i*1.05,[5,8,4][i],.55,recess+.06,blue)
  cornice(f,[x0-.5,x1+.5,-15,recess],high,1.5,1.1,lod)
  block(f,[x0-.5,x1+.5,-15,recess-.3],y+13,high+.3,grey)
  // The lower blocks at both sides of the centre stand forward of it.
  for(const r of [[31.8,37.4,-9,.12],[54.6,60.2,-9,.12]] as Rect[]){
    block(f,r,y-1,y+15,grey)
    rustic(f,r[0],r[1],y+1,y+13.6,.12,lod)
    cornice(f,r,y+14.3,.8,1,lod)
    block(f,[r[0]+.3,r[1]-.3,r[2]+.3,r[3]-.3],y+14.7,y+15.6,white)
    const x=(r[0]+r[1])/2
    for(const h of rows)sash(f,x,y+h,1.65,2.25,.12,lod,{trim:white,band:.14,sill:true})
  }
}

function tower(f:Face,y:number,lod:Lod){
  const stage:Rect=[mid-6.4,mid+6.4,-15,-3],shaft:Rect=[mid-4.1,mid+4.1,-13,-4.4]
  block(f,stage,y+17.4,y+21.6,white)
  cornice(f,stage,y+21.7,.6,.9,lod)
  for(const s of sides(f,stage)){
    const l=s.length
    for(const q of [1.3,l-1.3]){
      s.box(q,y+18,2.3,2.9,.25,.25,white)
      if(!lod)for(let k=-3;k<=3;k++)s.panel(q+k*.3,y+18.2,.1,2.5,.27,deep)
    }
  }
  arms(f,mid,y+18.3,-3,lod)
  block(f,shaft,y+21.7,y+31.3,white)
  cornice(f,shaft,y+31.2,.45,.8,lod)
  band(f,shaft,y+21.9,.9,.25,white)
  for(const s of sides(f,shaft)){
    const m=s.length/2
    rustic(s,.05,s.length-.05,y+23,y+30.6,0,lod,0xd3d2cc)
    if(!lod){
      // The outline of an arch, then the barred window in it.
      halfDisc(s,m,y+28,2.1,.05,0xd6d4cd,16,1.85)
      for(const q of [-1,1])s.panel(m+q*1.97,y+23.1,.25,4.9,.05,0xd6d4cd)
    }
    sash(s,m,y+24.3,2,3.4,0,lod,{trim:white,band:.2,sill:true,pane:3})
    if(!lod){
      for(const q of [-.33,.33])s.panel(m+q,y+24.3,.07,3.4,.11,white)
      for(const h of [1.13,2.27])s.panel(m,y+24.3+h,2,.07,.11,white)
    }
  }
  turned(f,[mid,-8.7],[[.09,y+31.6],[.05,y+37.4],[.01,y+37.5]],lod?4:8,0xe8e8e4)
  flyFlag(f,mid,y+37.3,-8.7,2.9,1.9,stateFlag,lod)
}

export const place:Place={name:'kherson-academy',buildings:[[130742486,{
  shell({building:{p},b,ring,y,bottom,cap,lod}){
    if(p.length!==16)return false
    const f=new Face(p[0],p[11],b),l=f.length,top=y+eaves
    const masses:Rect[]=[[0,12.4,-23.1,0],[12.4,36.7,-20,0],[36.7,mid-4.4,-43.4,-1.3],[mid-4.4,mid+4.4,-43.4,-2.4],[mid+4.4,53.8,-43.4,-1.3],[53.8,74.8,-19.3,0],[74.8,l,-23.8,0]]
    for(const r of masses)block(f,r,bottom,top,grey)
    for(const [x0,x1] of [[0,31.8],[60.2,l]]){
      f.panel((x0+x1)/2,bottom,x1-x0,y+1-bottom,.03,white)
      f.box((x0+x1)/2,y+13,x1-x0+.1,.35,.3,.35,white)
      f.box((x0+x1)/2,y+13.6,x1-x0+.1,.35,.85,1,white)
    }
    wing(f,.1,31.7,y,lod,9);wing(f,60.3,l-.1,y,lod,9)
    cap(b,ring,top,roof)
    // The sides and the court: plain render and the same window rows.
    for(const s of [new Face(p[1],p[0],b),new Face(p[11],p[10],b)]){
      for(const x of axes(.8,s.length-.8,5))for(const h of rows)sash(s,x,y+h,1.65,2.25,0,lod,{trim:white,band:lod?0:.14})
      s.box(s.length/2,y+13.5,s.length,.4,.5,.5,white)
    }
    for(const r of [masses[1],masses[5],[36.7,53.8,-43.4,-2.4] as Rect]){
      const walls=sides(f,r),shown=r[2]<-40?[walls[1],walls[2],walls[3]]:[walls[2]]
      for(const s of shown){
        const n=Math.max(2,Math.round(s.length/3.8)),side=r[2]<-40&&s.length>30
        for(const x of axes(.8,s.length-.8,n)){
          if(side&&(s===walls[1]?x<21:x>s.length-21))continue
          for(const h of rows)sash(s,x,y+h,1.65,2.25,0,lod,{trim:white,band:0})
        }
        s.box(s.length/2,y+13.45,s.length,.3,.3,.3,white)
      }
    }
    centre(f,y,lod)
    portal(f,y,lod)
    tower(f,y,lod)
    return true
  }
}]]}
