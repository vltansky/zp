import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'
import {cellarLight,outlet} from './plinthPlan.ts'

type Metal='ivory'|'zinc'|'brown'|'sand'|'grey'
const enamel={ivory:0xe1dccb,zinc:0x99a4a6,brown:0x816255,sand:0xa99e89,grey:0x94958d}
const band={ivory:0xb9b2a1,zinc:0x686f70,brown:0x533d34,sand:0x605240,grey:0x575956}
const ring=(n:number)=>Array.from({length:n+1},(_,i)=>{
  const a=i*2*Math.PI/n
  return [Math.sin(a),Math.cos(a)] as const
})
const coarse=ring(6),fine=ring(12)

function street(f:Face,x:number,d:number,elevation:Elevation){
  return elevation(f.x+f.u*x-f.v*d,f.z+f.v*x+f.u*d)
}

// Build in wall space so the eave stays level while each outlet follows
// the pavement. Corners and long blocks may differ by a full storey.
export function downspout(f:Face,x:number,top:number,grade:Elevation,metal:Metal,detail:boolean,crossing?:number){
  const mouth=outlet(street(f,x,.09,grade),street(f,x,.36,grade),top)
  if(mouth===undefined)return
  const tint=enamel[metal],iron=band[metal],n=detail?fine:coarse
  const depth=.145,r=detail?.068:.058
  // The shoe turns out of the wall. Tilt the end section to expose a
  // dark bore when seen from the pavement, with a folded outer edge.
  function section(y:number,d:number,radius:number,tilt=0){
    const v=Math.sin(tilt),u=Math.cos(tilt)
    return n.map(([s,c]):Vertex=>[x+radius*s,y+v*radius*c,d+u*radius*c])
  }
  function bridge(a:Vertex[],b:Vertex[],color:number){
    for(let i=0;i<n.length-1;i++)f.poly(a[i],a[i+1],b[i+1],b[i],color,.86+.11*n[i][1])
  }
  const rim=section(mouth,.354,r+.011,.96)
  const tip=section(mouth+.045,.29,r,.82)
  let last=section(mouth+.206,depth,r,.34)
  bridge(rim,tip,tint)
  bridge(tip,last,tint)
  const bore=section(mouth+.024,.322,r*.86,.96)
  bridge(bore,rim,iron)
  const center:Vertex=[x,mouth+.041,.3]
  for(let i=0;i<n.length-1;i+=2)f.poly(bore[i],bore[i+1],bore[i+2],center,0x25211e,.48)

  const bypass=crossing!==undefined&&crossing>mouth+.67&&crossing<top-.86
  if(bypass){
    for(const [offset,d] of [[-.43,depth],[-.24,.338],[.16,.338],[.36,depth]]){
      const next=section(crossing+offset,d,r)
      bridge(last,next,tint)
      last=next
    }
  }
  const neck=section(top-.55,depth,r)
  bridge(last,neck,tint)
  const inlet=section(top-.14,metal==='brown'?.51:.248,r+.027)
  bridge(neck,inlet,tint)
  bridge(inlet,section(top-.055,metal==='brown'?.51:.248,r+.039),iron)
  const count=Math.max(1,Math.round((top-mouth-1)/2.56))
  for(let i=0;i<count;i++){
    let y=mouth+.431+i*(top-mouth-.91)/count
    if(bypass&&Math.abs(crossing-y)<.5)y=crossing+.47
    if(detail){
      bridge(section(y,depth,r+.009),section(y+.051,depth,r+.009),iron)
      f.box(x,y+.006,.175,.035,depth,.165,iron,true)
      f.box(x+.083,y+.009,.027,.029,depth+.023,.051,tint)
    }else f.panel(x,y,.143,.055,depth+r+.005,iron)
  }
  if(detail){
    f.patina(x,mouth-.27,.47,.681,.037,2)
    f.patina(x,top-1.74,.495,1.4,.04,0)
  }
}

export function basementWindow(f:Face,x:number,span:number,belt:number,grade:Elevation,wide:boolean){
  const check=wide?.98:.62
  const light=cellarLight(street(f,x-check,.14,grade),street(f,x+check,.14,grade),belt,span,wide,street(f,x,.2,grade))
  if(!light)return
  const {width:w,bottom:y,height:h}=light
  const trim=wide?0xd3cbb8:0x827867
  f.panel(x,y-.036,w+.092,h+.101,.034,0x453e37)
  f.pane(x,y,w,h,.04,wide?5:2,wide?0x788181:0x5f6665)
  f.box(x,y+h,w+.163,.065,.151,.186,0x857968)
  f.box(x,y-.064,w+.155,.068,.173,.188,trim)
  for(const sign of [-1,1])f.box(x+sign*(w-.05)/2,y,.054,h,.127,.139,trim)
  f.panel(x,y+h-.056,w,.052,.093,trim)
  if(wide){
    f.box(x,y,.054,h,.081,.067,trim)
    f.box(x,y+h*.72,w,.038,.077,.064,trim)
    f.patina(x,y-.191,w+.14,.187,.032,1)
  }else{
    for(let j=-3;j<=3;j++)f.panel(x+j*w/8,y,.023,h,.102,0x403e39)
    f.panel(x,y+h*.59,w,.023,.103,0x4f4a41)
  }
}
