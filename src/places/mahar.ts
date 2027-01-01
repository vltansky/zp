import {flyFlag} from '../flagCloth.ts'
import {roundPane} from '../fanlight.ts'
import {Face} from '../masonry.ts'
import {maharColumns,stairs} from '../entrances.ts'
import type {Place} from './place.ts'

const cream=0xf4ebd4
export const place:Place={name:'mahar',buildings:[[127596501,{
  facade({building,b,y,top,bottom,lod}){
    const p=building.p
    if(p.length!==12)return false
    const f=new Face(p[6],p[5],b),cols=maharColumns(f.length)
    const h=y+stairs.get(building.id)!.rise
    // The public hall renderer supplies columns, fanlights, doors and pediment.
    // Keep the warm, smooth wall behind them and the broken window crowns.
    f.panel(f.length/2,bottom,f.length,top-bottom,.016,0xebdbad)
    for(const i of [3,7]){
      const wing=new Face(p[i+1],p[i],b),w=wing.length,x=w/2
      wing.box(x,bottom,w,top-bottom,.37,.4,0xebdbad)
      wing.box(x,top-1.55,w+.28,1.56,.68,.72,cream)
      wing.box(x,top-.12,w+.44,.18,.84,.88,cream,true)
      for(const u of [w*.13,w*.87])wing.box(u,h,.69,top-1.53-h,.56,.25,cream)
      roundPane(wing,x,h,1.09,2.72,.39,5,lod?6:12,0xb5ada2)
      if(lod===2)continue
      wing.box(x,h-.12,2.4,.13,.62,.26,cream)
      wing.panel(x,h+2.59,2.23,.11,.415,cream)
      wing.panel(x,h,.08,2.6,.414,cream)
      wing.box(x,h+4.08,.05,1.35,1.24,.06,0x544935,true)
      wing.box(x,h+4.08,.05,.06,1.21,.87,0x544935,true)
      flyFlag(wing,x,h+5.4,1.2,1.45,.93,[0x216bce,0xffd231],lod,{wall:'porch'})
    }
    if(lod===2)return false
    for(let i=1;i<cols.length;i++){
      const x=(f.length+cols[i]+cols[i-1])/2
      f.box(x,h+8.25,2.65,.19,.35,.36,cream)
      for(const s of [-1,1]){
        const a=x+s*1.1,c=x+s*1.45
        f.box(a,h+5.12,.18,3.17,.22,.24,cream)
        if(!lod){
          f.box(a,h+7.97,.28,.26,.31,.32,cream)
          const l=Math.min(c,x+s*.64),r=Math.max(c,x+s*.64)
          const slope=(v:number)=>h+8.5+(1.45-Math.abs(v-x))*.49
          f.poly([l,slope(l),.31],[r,slope(r),.31],[r,slope(r)+.16,.31],[l,slope(l)+.16,.31],cream)
        }
      }
    }
    return false
  }
}]]}
