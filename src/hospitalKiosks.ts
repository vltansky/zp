import {inferredGrill} from './kioskTypes.ts'
import {round} from './detailPlay.ts'
import type {Frame} from './kiosk.ts'
import {kioskAtlas,signColor,type Sign,type Display} from './kioskAtlas.ts'
import {kioskSize,type MapDetail} from './mapDetail.ts'

const steel=0xbabbb5,white=0xebe9df,dark=0x353537,red=0xa61c1a

function spit(f:Frame,u:number,v:number,lod:number){
  const {block}=f
  block([u,1.54,v],.79,1.15,.04,0x372720)
  for(const s of [-1,1]){
    block([u+s*.37,1.54,v+.07],.04,1.15,.18,steel)
    block([u+s*.3,1.55,v+.04],.054,.93,.038,0xf67525)
  }
  block([u,1.54,v+.17],.035,1.1,.035,steel)
  block([u,1.01,v+.18],.84,.052,.44,steel)
  const n=lod===0?9:4
  for(let k=0;k<n;k++){
    const width=.23+k*.29/n
    block([u,1.09+(k+.5)*.9/n,v+.17],width,.9/n+.009,width,k%2?0x974726:0xc97738,0,round)
  }
}

// The registry supplies the footprints. The green board, white shutters
// and yellow roof lettering come from the later view along Peremohy.
export function hospitalCounter(f:Frame,r:MapDetail,lod:number,place:(u:number,v:number,radius:number)=>boolean){
  const {width:w,depth:d}=kioskSize(r),v=d/2,half=w/2
  const {block,face,rod,ground}=f,atlas=kioskAtlas()
  const green=r.id==='ts/1259',small=r.id==='ts/1346',snack=r.id===inferredGrill
  const sign:Sign=green?'grill':small?'doner':snack?'shawarma-dog':'shawarma'
  const menu:Display=green?'green-menu':'yellow-menu'
  const trim=signColor(sign),height=green?2.94:small?2.59:2.78
  const label=(u:number,y:number,z:number,width:number,h:number,turn=0)=>
    face(u,y,z,width,h,atlas.material,0xffffff,turn,atlas.sign.get(sign)!)
  const poster=(name:Display,u:number,y:number,z:number,width:number,h:number,turn=0)=>
    face(u,y,z,width,h,atlas.material,0xffffff,turn,atlas.display.get(name)!)
  const grill=small?-.96:green||snack?-.99:1.05,hatch=small?.12:0
  // Keep the roof sign and counter readable from the far side of the road.
  block([0,.09,0],w+.05,.27,d+.05,0x595552)
  block([0,height/2+.11,0],w,height-.22,d,small?0xb6cbd1:white)
  block([0,height+.035,0],w+.27,.09,d+.29,0x838a8d)
  block([0,1.56,v+.01],w-.22,1.29,.04,dark)
  block([0,2.27,v+.15],w+.12,.135,.49,white)
  block([hatch,.988,v+.2],small?1.18:1.63,.08,.52,steel)
  const width=small?w*.88:w-.09,y=small?height+.37:height-.19
  block([0,y,v-.06],width,.47,.25,trim)
  label(0,y,v+.077,width-.04,.432)
  if(small){
    for(const s of [-1,1])block([s*.92,height+.13,v-.06],.056,.22,.061,steel)
  }else{
    block([0,2.33,v+.45],w+.24,.093,1.24,green?0x436f61:snack?0xb83521:0x386789)
    block([0,2.22,v+1.058],w+.24,.17,.046,green?0x2f5a4e:snack?0x922720:0x214365)
  }
  if(!small){
    const vent=green?half-.75:-half+.75
    block([vent,height+.24,-.36],.68,.34,.61,0x888985)
    block([vent,height+.59,-.36],.39,.51,.39,steel,0,round)
    block([vent,height+.89,-.36],.57,.084,.57,0x636568,0,round)
  }
  if(lod===2)return
  f.shadow(0,0,w*1.4,d*1.5)
  for(const s of [-1,1]){
    const u=s*(half-.078)
    block([u,1.24,v+.044],.105,2.11,.107,white)
    if(!small)label(s*(half+.023),y,0,d-.12,.4,s*Math.PI/2)
    const side=s*(half+.018)
    if(small)poster('shutter',side,1.24,0,d-.27,2.06,s*Math.PI/2)
    else poster(s===1?'wrap':menu,side,1.38,v-.85,1.16,1.32,s*Math.PI/2)
    if(!lod&&!small)rod([u,1.96,v+.07],[u,2.3,v+.98],.038,steel)
  }
  // One open serving bay, a steel grill and an adjacent printed menu.
  poster('prep',hatch,1.53,v+.046,.95,1.1)
  block([hatch,1.12,v+.076],.92,.21,.043,0x9c9991)
  if(!lod){
    for(let i=0;i<4;i++){
      const u=hatch-.35+i*.229
      block([u,1.26,v+.11],.216,.095,.14,steel)
      block([u,1.323,v+.11],.185,.049,.108,[0x77a03b,0xc6532e,0xe8dfbd,0x874225][i])
    }
  }
  poster(menu,small?1:green||snack?1.04:-1.04,1.56,v+.053,small?.71:.97,1.19)
  spit(f,grill,v+.062,lod)
  for(const s of [-1,1])block([hatch+s*.5,1.6,v+.092],.058,1.18,.088,white)
  block([hatch,2.04,v+.112],1,.19,.076,steel)
  poster('wrap',small?-.89:grill,.57,v+.051,small?.99:1.45,.68)
  if(!small){
    for(const s of [-1,1]){
      const wide=half-1.72,u=s*(1.56+wide/2)
      poster(s===1?'drinks':'shutter',u,1.24,v+.055,wide,1.98)
      block([s*1.55,1.23,v+.083],.087,2.05,.108,white)
    }
    // Outdoor drinks cabinets flank the row, away from the serving line.
    const cabinet=green?half-.52:-half+.52,front=v+.61
    if(!snack&&place(cabinet,front,.46)){
      const base=ground(cabinet,front)
      block([cabinet,base+1,front],.72,2,.64,green?0x214365:red)
      block([cabinet,base+.98,front+.32],.64,1.65,.04,steel)
      poster('drinks',cabinet,base+.98,front+.346,.55,1.55)
      block([cabinet+.25,base+1,front+.39],.032,.44,.047,white)
    }
    // A menu board and a standing table occupy opposite ends of the row.
    // Reserve their bases before drawing so a pedestrian can pass the hatch.
    const u=green?-half+.57:half-.6,z=v+(green?1.47:.83)
    if(!snack&&place(u,z,.39)){
      const h=ground(u,z)
      if(green){
        block([u,h+.67,z],.74,1.14,.069,0x48563b)
        for(const s of [-1,1]){
          poster(menu,u,h+.67,z+s*.043,.7,1.09,s===1?0:Math.PI)
          block([u+s*.31,h+.06,z],.07,.12,.48,0x53554b)
        }
      }else{
        block([u,h+.54,z],.31,1.07,.31,red,0,round)
        block([u,h+1.09,z],.77,.045,.77,red,0,round)
        block([u,h+.05,z],.52,.09,.52,steel,0,round)
      }
    }
  }
  if(snack){
    for(const s of [-1,1])block([s*(half-.16),1.19,v+.107],.14,2.29,.103,red)
    block([0,.57,v+.056],1.22,.66,.059,red)
    label(0,.57,v+.092,1.02,.26)
  }
  if(lod)return
  for(const s of [-1,1]){
    for(let k=0;k<d/.17;k++)block([s*(half+.006),1.3,-v+.055+k*.17],.018,2.19,.026,0xb5b6b2)
    block([s*(half-.12),1.46,-v-.012],.078,2.19,.04,steel)
  }
  for(let k=0;k<3;k++){
    const u=hatch+.19+k*.128
    block([u,1.146,v+.26],.091,.228,.091,[0xf8e4bb,red,0xcd9b21][k],0,round)
    block([u,1.287,v+.26],.04,.066,.04,white,0,round)
  }
  for(let k=0;k<5;k++)block([hatch,1.97+k*.036,v+.156],.964,.012,.018,0x818783)
  block([0,2.205,v+.29],w*.57,.04,.09,0xffefbd)
}
