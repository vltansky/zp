import {interiors} from '../retail.ts'
import {disc} from '../fittings.ts'
import {Face} from '../masonry.ts'
import {displayGlass} from '../shopGlass.ts'
import type {Place} from './place.ts'

const white=0xfaf5e9,red=0xb01426,gold=0xffd435,frame=0xe7d374
// The upstairs AVON banner joins frames 88 and 89. The storefront spans
// the middle pair of otherwise unassigned shop bays in universFront.
export const place:Place={name:'sobornyi-152',buildings:[[60905886,{facade:({b,building,elevation,y,lod})=>{
  const f=new Face(building.p[0],building.p[3],b),x=f.length/2
  const base=elevation(f.x+x*f.u,f.z+x*f.v),pitch=f.length/6
  f.box(x,base+2.41,9.73,1.11,.64,.51,red)
  f.box(x,base+3.52,9.73,.62,.61,.48,0x993b34)
  f.box(x,base+4.14,9.78,.046,.68,.57,0x574548)
  f.text('ПРОДУКТЫ',x,base+2.443,.378,.661,white)
  f.text('ССС',x-.33,base+2.806,.71,.663,0xe4c24a)
  disc(f,x+.64,base+3.16,.317,0xe6c934,.662)
  for(const side of [-1,1]){
    const u=x+side*4.19
    disc(f,u,base+2.98,.398,white,.654)
    f.panel(u,base+2.77,.38,.46,.66,side<0?0x236058:0xa23942)
    f.text(side<0?'ВКУСНО':'ДОСТУПНО',x+side*2.46,base+2.85,.285,.663,white)
    disc(f,x+.64+side*.107,base+3.247,.044,0x393130,.67)
    f.box(x+side*.854,base-.1,.334,2.51,.495,.25,frame)
    f.box(x+side*4.65,base-.22,.338,2.63,.495,.25,frame)
    f.box(x+side*.654,base+.05,.065,2.36,.44,.14,white)
    f.panel(x+side*.33,base+.075,.605,2.27,.376,0x364047)
    f.box(x+side*.048,base+.05,.042,2.36,.45,.14,white)
    if(!lod)f.box(x+side*.146,base+.811,.033,.508,.548,.044,white,true)
  }
  f.panel(x+.64,base+3.012,.164,.036,.67,0x423435)
  for(const [i,label] of ['СЫР','МОЛОКО','КОЛБАСА','МЯСО','КУРИЦА','РЫБА'].entries()){
    const u=x+(i-2.5)*1.16+(i<3?-1:1)
    displayGlass(f,u,base+.28,1.14,2.12,interiors.indexOf('market'),undefined,false,.364)
    f.box(u-.55,base+.21,.069,2.2,.419,.087,white)
    f.box(u,base-.28,1.16,.58,.438,.24,0x90847b)
    f.panel(u,base+.3,1.071,.392,.382,gold)
    f.panel(u,base+.692,1.071,.201,.382,red)
    f.text(label,u,base+.707,.165,.39,white)
  }
  f.panel(x-1.58,base+1.06,.764,1.18,.39,0xb32756)
  for(const [i,line] of ['СССР','ПИВО','НА РАЗЛИВ','ВОДКА','СИГАРЕТЫ'].entries())
    f.text(line,x-1.58,base+2.003-i*.209,.143,.395,white)

  const right=x+pitch*2.25
  f.box(right,base+3.14,4.68,.99,.618,.51,0x849b4b)
  f.panel(right,base+3.14,4.68,.495,.628,0x534b49)
  f.text('СУПЕРМАРКЕТ',right,base+3.655,.374,.64,white)
  f.text('КАНЦТОВАРОВ',right,base+3.185,.374,.64,white)
  const avon=x-pitch*.5
  for(const [i,c] of [...'АРЕНДА'].entries())
    f.text(c,avon+(i-2.5)*pitch/2,y+5.13,1.21,.198,0xd3d13e)
  f.box(avon,y+7.186,3.45,.914,.508,.087,0xb73364,true)
  f.text('AVON',avon,y+7.3,.682,.517,white)
  f.box(avon,y+10.78,4.38,.949,.508,.087,0x275386,true)
  f.text('МІГ-ТУР',avon-.748,y+10.886,.642,.522,white)
  f.text('ТУРИСТИЧНА',avon+1.259,y+11.368,.218,.522,white)
  f.text('ФІРМА',avon+1.259,y+11.135,.215,.522,white)
  f.text('ОФІС 413',avon+1.259,y+10.882,.176,.522,white)
  return false
}}]]}
