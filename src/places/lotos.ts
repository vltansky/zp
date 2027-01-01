import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'
import {lotos} from './scenery/singleStoreyServices.ts'

const ivory=0xe6d6bc,stone=0x998b76,white=0xf5efe2,green=0x287749,pink=0xc04077

// Both shops share a tiled pavilion. The pink band turns around the corner,
// but its door faces Stalevariv. The green door faces Peremohy.
export const place:Place={name:'lotos',buildings:[[lotos.id,{
  facade({building:{p},b,ring,bottom,top,lod,elevation}){
    if(p.length!==4||ring[0]!==p[3])return false
    for(const [i,a] of ring.entries()){
      const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length
      const front=a===p[0],side=a===p[1]
      f.panel(w/2,bottom,w,top-bottom,0,ivory)
      f.box(w/2,top-.08,w,.08,.06,.1,stone,true)
      if(!front&&!side)continue
      const x=front?9:4.8,y=elevation(f.x+x*f.u,f.z+x*f.v)
      f.panel(w/2,bottom,w,y+.22-bottom,.015,stone)
      if(!lod){
        for(let s=.94;s<w;s+=.94)f.panel(s,y+.22,.018,top-y-.22,.018,0xc9bda9)
        for(let s=y+.68;s<top-.8;s+=.46)f.panel(w/2,s,w,.018,.019,0xc9bda9)
      }
      const width=front?3.25:4.65
      f.box(x,y-.08,width,2.52,.07,.1,white,true)
      for(const d of [-1,1]){
        f.pane(x+d*.37,y+.09,.66,2.02,.09,4,0x7e9095)
        f.pane(x+d*(width/4+.38),y+.32,width/2-.86,1.79,.09,4,0x758a90)
        if(!lod)f.box(x+d*.12,y+.89,.04,.46,.16,.07,white,true)
      }
      f.pane(x,y+2.18,width-.14,.19,.09,4,0x71898b)
      if(!lod)markDoor(f,'shop',x,y,{name:front?'Лотос':'Для тебе'})
      const band=top-.77
      f.box(w/2,band-.12,w+.3,.12,.25,.28,0xe5905b,true)
      if(front){
        f.box(3,band,6,.86,.24,.28,pink,true)
        f.box((w+6)/2,band,w-6,.86,.24,.28,green,true)
        f.text('ДЛЯ ТЕБЕ',3,band+.24,.36,.26,white)
        for(const [k,letter] of [...'ЛОТОС'].entries())
          f.text(letter,x+(k-2)*.64,band-.04,.96,.27,white,true)
        f.text('МЕРЕЖА МАГАЗИНІВ',14.4,band+.16,.48,.26,white)
        // Only the broad colours of the three poster panels are legible.
        if(lod<2){
          for(const [at,col] of [[6.1,0x908fa1],[11.7,0x853438]]){
            f.panel(at,y+.58,1.23,1.75,.04,0xe6b0a1)
            f.panel(at,y+.59,1.2,1.06,.05,col)
            f.panel(at,y+1.77,1.2,.56,.05,0x9a384b)
          }
          f.panel(15.74,y+1.21,1.95,.9,.04,0x305063)
          f.panel(16.21,y+1.3,.9,.46,.05,0xaf484c)
        }
        // Three coloured petals straddle the join between the two bands.
        for(const [u,h,col] of [[5.8,.4,0xe37783],[6.22,.4,0x88c294],[6,.71,0xe9cd61]]){
          f.poly([u-.32,band+h,.28],[u,band+h-.33,.28],[u+.32,band+h,.28],[u,band+h+.33,.28],col)
        }
      }else{
        f.box(w/2,band,w,.86,.24,.28,pink,true)
        f.text('ДЛЯ ТЕБЕ',x,band+.09,.68,.26,white)
      }
    }
    return true
  }
}]]}
