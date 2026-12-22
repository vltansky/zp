import {archBase,courtArches} from '../courtyardArchPlan.ts'
import {strip} from '../fittings.ts'
import {Face} from '../masonry.ts'
import type {Place} from './place.ts'

const white=0xfff5e6,ink=0x221d2b,red=0xbd3526,blue=0x263568

// Thin, irregular strokes of the STEP lettering in Mylenko 173.
// Points are measured relative to the centre of the red panel.
function step(f:Face,x:number,y:number){
  f.panel(x,y,3.12,.86,.414,white)
  f.panel(x,y+.227,3.12,.633,.42,red)
  f.text('ОБУВЬ & АКСЕССУАРЫ',x,y+.024,.174,.428,ink)
  const paths=[
    [-.63,.71,-.76,.766,-1.01,.765,-1.12,.71,-1.13,.64,-1.03,.59,-.74,.54,-.63,.49,-.61,.41,-.71,.34,-1,.33,-1.14,.39],
    [-.46,.756,.095,.756],[-.19,.756,-.19,.33],
    [.73,.756,.26,.756,.26,.33,.73,.33],[.26,.565,.59,.565],
    [.89,.33,.89,.756,1.19,.756,1.3,.72,1.34,.65,1.29,.58,1.17,.554,.89,.554]
  ]
  for(const p of paths)for(let i=2;i<p.length;i+=2)
    strip(f,x+p[i-2],y+p[i-1],x+p[i],y+p[i+1],.428,.042,white)
}

function stereo(f:Face,x:number,y:number,lod:number){
  f.panel(x,y,2.14,.86,.414,0xad6145)
  f.panel(x,y,1.28,.86,.42,ink)
  f.panel(x,y+.02,1.23,.82,.424,white)
  f.text('ГИГА',x-.244,y+.659,.18,.43,red)
  f.text('БАЙТ',x+.169,y+.659,.18,.43,blue)
  f.text('HI-FI',x,y+.228,.422,.43,ink)
  f.text('ДОМАШНИЕ КИНОТЕАТРЫ',x,y+.135,.107,.43,red)
  f.text('АКУСТИКА',x,y+.036,.102,.43,red)
  for(const side of [-1,1])for(const [h,r] of [[.612,.193],[.231,.149]]){
    const u=x+side*.852,v=y+h
    for(const [scale,d,color] of [[1,.42,0x928987],[.88,.424,ink],[.63,.428,0x494857],[.35,.432,0x191725],[.19,.436,0xbbbcbc]]){
      if(lod===2&&scale<.88)break
      const count=lod?8:16
      for(let i=0;i<count;i++){
        const a=i*2*Math.PI/count,b=(i+1)*2*Math.PI/count
        f.poly([u,v,d],[u+r*scale*Math.cos(a),v+r*scale*Math.sin(a),d],
          [u+r*scale*Math.cos(b),v+r*scale*Math.sin(b),d],[u,v,d],color)
      }
    }
  }
}

export const place:Place={name:'sobornyi-171',buildings:[[92417267,{
  facade:({building,b,elevation,lod})=>{
    const arch=courtArches.get(building)
    if(!arch)return false
    const f=new Face(arch.front,building.p[building.p.indexOf(arch.front)-1],b)
    const mid=(arch.x-f.x)*f.u+(arch.z-f.z)*f.v
    const base=archBase(arch,elevation)
    f.box(mid,base+7.42,1.23,.54,.215,.23,0x9d775e)
    f.text('1951',mid,base+7.494,.36,.231,white)
    for(const side of [-1,1]){
      const x=mid+side*7.93,y=base+1.34,w=side<0?2.2:3.18
      const ground=elevation(f.x+x*f.u,f.z+x*f.v)
      f.box(x,ground-.22,1.85,y-ground+.22,.19,.21,0x504038)
      for(const u of [x-.389,x+.389]){
        f.box(u,ground,.76,y-ground,.239,.063,0xb9ada1)
        f.pane(u,ground+.22,.643,y-ground-.32,.252,3,0x64777e)
        if(!lod)f.box(u+(x-u)*.77,ground+.83,.032,.43,.306,.067,0xd2cabb)
      }
      f.box(x,y-.026,w,.91,.405,.424,0x483c35,true)
      if(side<0)stereo(f,x,y,lod)
      else step(f,x,y)
    }
    return false
  }
}]]}
