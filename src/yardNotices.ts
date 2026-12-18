import {Face,hash,type Vertex} from './masonry.ts'

// The 2019 frame shows paper remnants, not a readable notice. These are
// generic typeset fragments with no phone numbers, names or copied artwork.
export function yardNotices(f:Face,x:number,y:number,key:number){
  const b=f.batches
  const scrap=(u:number,v:number,w:number,h:number,d:number,c:number,seed:number)=>{
    const edge=(k:number):Vertex=>{
      const a=k*Math.PI/5,r=.62+.58*hash(seed+k%10)
      return [u+w*Math.cos(a)*r,v+h*Math.sin(a)*r,d]
    }
    const centre:Vertex=[u,v,d+.001]
    for(let i=0;i<10;i+=2)f.poly(centre,edge(i),edge(i+1),edge(i+2),c,.93)
  }
  for(let i=0;i<49;i++){
    const u=x+(hash(i+key)-.5)*.63,v=y+(hash(i*3+924)-.5)*.95
    if(Math.abs(v-y)<.192&&Math.abs(u-x)<.251)continue
    const size=.009+.05*hash(778+i)**3
    scrap(u,v,size,size*(.44+.84*hash(i+813)),.181+i*.00009,[0xceb394,0x95695b,0xe5d2b7,0xeddcc0][i%4],57*i)
  }
  f.box(x,y-.205,.553,.432,.195,.03,0x51423a)
  f.panel(x,y-.193,.531,.409,.198,0xb5a183,b.basement,.49)
  for(const side of [-1,1]){
    f.box(x+.269*side,y-.203,.011,.423,.209,.017,0x827364)
    f.box(x,y+.21*side+.01,.549,.012,.207,.015,0x978370)
  }

  const page=(u:number,v:number,w:number,h:number,d:number,heading:string,tone:number,ink:number,seed:number)=>{
    f.panel(u+.003,v-.003,w+.002,h+.002,d-.001,0x665746)
    f.panel(u,v,w,h,d,tone)
    const title=Math.min(.033,(w-.014)/(heading.length*.56))
    f.text(heading,u,v+h-title-.014,title,d+.002,ink)
    const rows=Math.floor((h-title-.042)/.012)
    for(let j=0;j<rows;j++){
      const width=(w-.022)*(.38+hash(seed+j)*.61)
      const edge=u-w*.5+.011
      f.panel(edge+width*.5,v+h-title-.024-j*.012,width,.0035,d+.001,j%5?0x857974:ink)
    }
    // Several stubs were torn off. Surviving strips curl away from the backing.
    const n=Math.floor(w/.021),step=w/n
    for(let j=0;j<n;j++){
      const r=hash(seed+j+55),l=u-w/2+step*j+.001,a=l+step-.002
      const bottom=v-(r>.32?.042:.006)*(.8+.31*r),out=d+.003+.025*r*r
      f.poly([l,bottom,out],[a,bottom+.003,out],[a,v,d],[l,v,d],tone,.91)
      if(r>.32)f.poly([l+.008,bottom+.007,out],[l+.012,bottom+.007,out],[l+.012,v,d+.002],[l+.008,v,d+.002],ink)
    }
    for(const s of [-1,1])f.panel(u+s*w*.39,v+h-.007,.028,.013,d+.003,0xd6c7a4)
  }
  page(x-.165,y+.007,.185,.18,.203,'РЕМОНТ',0xe6d8b3,0x763e2e,key+5)
  page(x+.026,y-.096,.162,.266,.209,'ЗБОРИ',0xefeee3,0x34312f,key+11)
  page(x+.191,y+.012,.125,.151,.215,'СЕРВІС',0xacc7c4,0x27425c,key+7)
  page(x-.13,y-.137,.216,.148,.221,'ЗНАХІДКА',0xf5eddb,0x404254,key+82)
  scrap(x+.173,y-.101,.068,.054,.206,0xdfca9a,key+51)
  scrap(x+.14,y-.124,.071,.037,.212,0xeddfc2,key+113)
}
