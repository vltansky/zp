import {markDoor} from '../doorways.ts'
import {Face} from '../masonry.ts'
import {domeProfile,halfDisc,turned} from '../turnedForms.ts'
import type {Place} from './place.ts'

const cream=0xf0e7d7,frame=0x928779,blue=0x65b8cf,green=0x8fb449
// Charivna 115. Two glazed cheeks and the signed portal face the street.
// The same premises had already changed tenants by the 2016 panorama.
export const place:Place={name:'charivna-planet',buildings:[[234448587,{facade({building,ring,b,bottom,top,elevation,lod}){
  if(ring.length!==30||ring[0]!==building.p[29])return false
  for(const [i,a] of ring.entries()){
    const edge=29-i,f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,m=w/2
    const g=elevation(f.x+m*f.u,f.z+m*f.v),sill=g+.48
    f.panel(m,bottom,w,top-bottom,0,cream)
    f.panel(m,bottom,w,sill-bottom,.025,frame)
    if(edge===25){
      turned(f,[m,-11],domeProfile(9.5,top-.08,3.2,lod?4:7),lod?16:28,0x884836)
      f.panel(m,sill,5.6,top-sill,.04,frame)
      for(const side of [-1,1]){
        f.pane(m+side*.81,g+.04,1.52,2.42,.12,5,0x364957)
        f.box(m+side*2.62,g,.45,top-g+.52,.44,.48,cream,true)
      }
      if(!lod)markDoor(f,'door',m,g,{name:'Дитяча планета'})
      f.box(m,g+2.55,5.5,top-g-2.03,.42,.46,cream,true)
      f.panel(m,g+2.83,4.82,top-g-2.63,.49,0xded852)
      f.text('ДИТЯЧА',m,top-.82,.94,.54,0xb93749)
      f.text('ПЛАНЕТА',m,g+3.02,.88,.54,0x523579)
      const cy=(top+g+3.05)/2
      for(const r of [-.93,.93])halfDisc(f,m,cy,r,.53,blue,lod?6:10)
      f.panel(m-.28,cy-.15,.64,.77,.56,green)
      f.panel(m+.32,cy-.61,.5,.65,.56,green)
    }
    if(edge<20||edge===21||edge===22){
      if(w>4&&lod<2)for(let x=2;x<w-1;x+=3.7)f.pane(x,top-2.6,2.4,1.75,.045,4,0x718087)
      continue
    }
    const centre=edge>=24&&edge<=26
    const half=edge===25?(w-5.6)/2:w
    const n=Math.ceil(half/2.1),step=half/n
    for(const start of edge===25?[0,w-half]:[0]){
      for(let k=0;k<n;k++){
        const x=start+(k+.5)*step,h=top-sill-.54
        f.pane(x,sill,step-.09,h,.05,k%3+4,centre?0x427386:0x586771)
        if(lod<2)f.panel(x,sill+h*.65,step,.095,.08,frame)
      }
      if(!centre){
        f.panel(start+half/2,sill,half,1.65,.09,blue)
        f.panel(start+half/2,sill,half,.47,.12,green)
      }
    }
    if(edge===23||edge===27){
      f.panel(m,sill,3.1,top-sill,.16,cream)
      f.panel(m,sill+.19,2.78,top-sill-.36,.2,blue)
      f.panel(m,sill+.19,2.78,2.16,.22,green)
      if(lod<2)for(const [x,y,c] of [[-.65,4,0xffda51],[.1,4.56,0xe26e5b],[.63,3.54,cream]])
        for(const r of [-.37,.37])halfDisc(f,m+x,sill+y,r,.24,c,5)
    }
  }
  return true
}}]]}
