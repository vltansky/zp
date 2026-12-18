import type {Elevation} from './types.ts'
import type {Face} from './masonry.ts'
import {strip} from './fittings.ts'
import {light,rail,ring,type Lod} from './poliakStone.ts'

// At No. 173 the 2015 photograph shows tenants that have no corresponding
// pins in the present map. The first two pairs of axes start at the arch.
export function passageShops(f:Face,unit:number,y:number,grade:Elevation,lod:Lod){
  const height=(x:number)=>grade(f.x+f.u*x,f.z+f.v*x)
  const lintel=y+3.49
  for(const i of [0,1]){
    const door=unit*(1.5+2*i),start=2*i*unit,m=start+unit,at=height(door)
    const sill=at+(i?.147:.265),w=i?1.848:1.526,shade=i?0xb99d67:0x86664f
    f.panel(m,at-.791,unit*2,lintel-at+.816,.088,shade,f.batches.stucco,2.56,.71)
    f.box(m,lintel,unit*2,.14,.141,.186,0x715442)
    f.box(door,sill,w+.172,lintel-.44-sill,.131,.149,light)
    f.pane(door,sill,w,lintel-.475-sill,.151,12,0xbac4bd)
    f.box(door,at-.198,w+.976,sill-at+.198,.599,.58,0x62554b)
    f.box(door,at-.225,w+1.068,sill-at+.094,.846,.736,0x796655)
    f.box(door,sill-.058,w+1.023,.053,.641,.578,0x968676)
    const glazing=m-unit*.5
    if(!i){
      f.box(glazing,sill+.296,1.543,lintel-.746-sill,.131,.144,light)
      f.pane(glazing,sill+.443,1.406,lintel-.898-sill,.147,7,0x666245)
    }
    const band=lintel-.738
    if(!i){
      f.box(m,band,unit*1.817,.703,.357,.304,0x573f31)
      f.panel(m,band+.07,unit*1.806,.58,.36,0xb79860)
      f.text('БИЖУТЕРИЯ',m-1.248,band+.133,.411,.381,0x14504e)
      f.box(m+1.201,band+.018,2.362,.747,.408,.114,0x24433d)
      f.text('БЛЕСК',m+1.201,band+.096,.59,.428,0xd6e6cc)
    }else{
      const x=door-.518
      const rainbow=[0x443d79,0x327884,0x719d62,0xe3b84b,0xed773d,0xbd4b3a]
      f.box(x,band,4.022,1.121,.359,.393,0xc3834f)
      for(const [j,color] of rainbow.entries())f.panel(x,band+j*.179,4.002,.188,.363,color)
      f.panel(x,band+.02,3.362,1.086,.381,0xf0ad60)
      f.text('БИБИГОН',x,band+.429,.575,.408,0xb52421)
      if(lod<2){
        f.text('МАГАЗИН',x,band+.106,.234,.414,0x35355c)
        for(const s of [-1,1])ring(f,x+s*1.69,band+.371,.213,.402,.264,0xf0ad60)
        f.panel(door-.38,y+5.112,.655,1.793,.192,0xf6dec2)
        for(const [j,c] of [...'КУХНІ'].entries())f.text(c,door-.38,y+6.514-j*.339,.328,.215,0xb12e28)
      }
    }
    if(lod!==0)continue
    for(const s of [-1,1])f.box(door+s*w*.461,sill,.083,band-sill,.179,.097,light)
    f.box(door-.236,sill+.836,.058,.371,.243,.152,light)
    if(i)continue
    f.panel(m,sill+1.081,.464,.324,.19,rail)
    f.text('10 19',m,sill+1.179,.128,.202,light)
    for(const [j,row] of ['БИЖУТЕРИЯ','ШАРФЫ','СУМКИ','КОШЕЛЬКИ'].entries())
      f.text(row,glazing,sill+1.866-.276*j,.162,.17,0xf1c55e)
    const x=start+unit*1.892
    strip(f,x,lintel+.995,x-.046,band-.432,.188,.027,rail)
    f.patina(m,sill+.031,1.843,.291,.093,1)
  }
}
