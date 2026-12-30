import {metalurhivPlaster} from '../metalurhivPlaster.ts'
import {shopMark} from '../chains.ts'
import {steps} from '../facades.ts'
import {floorAboveStairToe} from '../entrances.ts'
import {pavilion218,shopStair} from './entrances/sobornyi218.ts'
import {Face} from '../masonry.ts'
import {interiors} from '../retail.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// The existing L-shaped footprint wraps the end of no. 218. Only the
// avenue, Metalurhiv and the short return have street-facing displays.
export const place:Place={name:'sobornyi-218',buildings:[[114520204,{
  // The residential wing continues over the storefront. Keep the shop's own
  // cap, stairs and collision on the ground footprint below.
  facade:({b,building,y,top:wing,lod,cap})=>{
    const top=y+21.4
    const [a,d]=building.p,edge=new Face(a,d,b)
    const extend=([x,z]:Point):Point=>[x+12.7*edge.v,z-12.7*edge.u]
    const ring=[extend(d),extend(a),a,d]
    const wall=0xded6c6,trim=0xeee5ce
    cap(b,ring,top,0x77736a)
    for(const [i,start] of ring.entries()){
      const f=new Face(start,ring[(i+1)%4],b),m=f.length/2
      if(i===2){
        metalurhivPlaster(f,wing-.05,top,wall)
        continue
      }
      metalurhivPlaster(f,y+1,top,wall)
      if(lod<2)f.patina(m,top-2.14,2*m,1.33,.018,0)
      f.box(m,y+4.82,2*m+.4,.24,.2,.24,trim,true)
      for(let col=-2;col<=2;col++)f.pane(m+col*m*.39,y+3.45,1.28,1.16,.045,4+col)
      f.box(m,top-.81,2*m+.56,.4,.28,.32,trim,true)
      f.box(m,top-.42,2*m+1,.43,.5,.55,wall,true)
      if(lod<2)for(let x=.32;x<2*m;x+=.55)f.box(x,top-1.04,.23,.25,.22,.24,trim)
      const rise=(top-y-6.2)/4
      for(let j=0;j<4;j++){
        const base=y+5.23+j*rise
        for(let col=-2;col<=2;col++){
          const x=m+col*m*.39
          if(col!==0){
            f.pane(x,base+.5,1.26,1.85,.045,j+col+3)
            if(lod<2){
              f.patina(x,base-.42,1.78,.85,.016,2)
              f.box(x,base+.43,1.46,.08,.16,.17,trim,true)
              f.box(x,base+.5,.055,1.85,.073,.05,trim)
            }
          }else{
            // The corner photograph shows open rails mixed with glazed loggias.
            if((i===1&&j%2===0)||(i===0&&j===2)){
              f.box(x,base,2.8,.18,1.02,1.06,trim,true)
              f.pane(x,base+.18,1.83,2.26,.04,3+j)
              f.box(x,base+1.16,2.73,.07,1,.105,0x46413d,true)
              if(lod<2)for(let k=-7;k<=7;k++)f.box(x+k*.185,base+.18,.042,1,.96,.055,0x54504a)
              for(const side of [-1,1])f.box(x+side*1.33,base+.18,.065,1.03,1,.98,0x817969,true)
              continue
            }
            const brown=j===1||j===3?0x754f40:0xafa694
            f.box(x,base,2.82,.18,1.02,1.06,trim,true)
            f.box(x,base+.18,2.67,.94,.98,1,brown,true)
            f.pane(x,base+1.12,2.66,rise-1.13,.97,5+j)
            for(const side of [-1,1])f.box(x+side*1.30,base+1.12,.065,rise-1.12,.97,1,0x737778)
            for(let k=-2;k<=2;k++)f.box(x+k*.655,base+1.08,.065,rise-1.06,1,.1,brown)
          }
        }
      }
      if(!i&&lod<2){
        for(let k=-6;k<=6;k++)f.box(m+k*.46,top,.05,2.74,-.4,.07,0x524f48)
        for(let k=0;k<=5;k++)f.box(m,top+.42+k*.46,5.57,.048,-.37,.07,0x524f48)
      }
    }
    return false
  },
}],[pavilion218,{
  shell:({b,building,ring,y,bottom,lod,cap,elevation})=>{
    const [corner,side,,,,front]=building.p
    const top=y+4.32,frame=0x373638
    cap(b,ring,top,0x676461)
    for(const [i,from] of ring.entries()){
      const f=new Face(from,ring[(i+1)%ring.length],b),w=f.length
      f.panel(w/2,bottom,w,top-bottom,0,0x736c62)
      if(from!==corner&&from!==side&&from!==front)continue
      f.box(w/2,y+3.4,w,.92,.16,.16,frame)
      f.box(w/2,top-.075,w+.12,.088,.24,.27,0x898784,true)
      f.box(w/2,y+3.35,w,.06,.205,.21,0x151519)
      const count=from===corner?10:Math.round(w/2.1),span=w/count
      const c=w*shopStair.center
      const floor=from===corner?floorAboveStairToe(f.x+c*f.u,f.z+c*f.v,f.u,f.v,elevation,shopStair):y
      if(from===corner){
        if(lod<2)shopMark(f,'colins',c,y+3.5,3.1,.73,.18)
        steps(f,pavilion218,floor,0x918a80)
      }
      for(let j=0;j<count;j++){
        const x=(j+.5)*span
        const door=from===corner&&j===5
        const sill=door?floor-y:.54
        // Each display spans several panes. Restart at the double doors
        // to avoid slicing the same rack across two different sill heights.
        const start=from===corner&&j>5?6:0
        const end=from===corner&&j<5?5:count
        const n=door?1:Math.min(4,end-start-Math.floor((j-start)/4)*4)
        displayGlass(f,x,y+sill,span-.1,3.38-sill,interiors.indexOf('clothes'),[door?0:(j-start)%4,n,n*span],false,.045)
        if(!door){
          f.box(x,bottom,span,.49+y-bottom,.076,.1,0x655e57)
          f.box(x,y+.48,span,.062,.136,.15,0x272626,true)
        }
        if(lod<2){
          f.box(x,y+3.03,span,.065,.085,.06,frame)
          f.box(x-span/2+.05,y+.1,.1,3.3,.09,.09,frame)
          if(door){
            f.box(x,y+sill,.07,3.03-sill,.09,.09,frame)
            for(const side of [-1,1]){
              f.box(x+side*.14,y+sill+.76,.046,.68,.154,.09,0xccc9c1,true)
              f.box(x+side*span*.25,y+sill,span*.48,.14,.118,.11,frame,true)
            }
          }else{
            f.box(x-span/2+.04,bottom,.024,y+.48-bottom,.082,.045,0x383532)
          }
        }
      }
    }
    return true
  },
}]]}
