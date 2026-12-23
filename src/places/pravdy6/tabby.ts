import {hash,type Face,type Vertex} from '../../masonry.ts'
import {roundSection} from '../../roundSection.ts'

const ink=0x241f1d, stripe=0x3c3431, coat=0x817268, sand=0xad9072, cream=0xe0ceb1
const tau=2*Math.PI
type Profile=[number,number,number,number,number][]

// Horizontal sections in mm: height, lateral offset, half-width, front and back.
// Use the same interpolated skin to seat the eyes and lay the markings on the muzzle.
function section(rows:Profile,h:number){
  let i=1
  while(i<rows.length-1&&rows[i][0]<h)i++
  const a=rows[i-1],b=rows[i],t=(h-a[0])/(b[0]-a[0])
  return a.map((v,j)=>v+(b[j]-v)*t)
}

const skull:Profile=[
  [-82,0,5,75,63],[-78,0,29,91,22],[-69,0,48,105,-23],[-54,0,75,110,-61],
  [-33,0,96,105,-88],[-14,0,104,99,-100],[6,0,101,94,-106],[29,0,95,91,-101],
  [49,0,86,81,-88],[65,0,72,63,-75],[78,0,50,38,-52],[85,0,24,16,-30],[87,0,2,-5,-9],
]
function faceDepth(x:number,y:number){
  const [,,w,front,back]=section(skull,y),u=Math.abs(x)
  const z=(front+back+(front-back)*Math.sqrt(Math.max(0,1-(u/w)**2)))/2
  const bump=(a:number,b:number,rx:number,ry:number)=>Math.exp(-(((u-a)/rx)**2+((y-b)/ry)**2))
  return z+17*bump(0,-29,17,31)+14*bump(23,-49,24,17)-5*bump(40,8,22,16)+6*bump(58,25,36,15)
}

const torso:Profile=[
  [-113,111,144,448,239],[-45,96,194,481,207],[28,89,212,495,204],[83,79,215,502,205],
  [128,64,210,521,215],[166,45,195,535,225],[193,19,170,536,238],
  [220,0,139,527,256],[263,-9,114,510,286],[320,-9,87,463,320],[341,-8,39,423,354],
]

export function sittingCat(f:Face,x:number,rim:number,lod:number){
  const mesh=f.batches.plain,near=lod===0
  const point=(a:number,h:number,d:number):Vertex=>[x+a*.001,rim+h*.001,d*.001]
  // Pitch towards the pavement and turn slightly towards the school.
  function head(a:number,h:number,d:number){
    const depth=.405*h+.914*d
    return point(-14+.978*a-.208*depth,312+.914*h-.405*d,478+.208*a+.978*depth)
  }
  const vertex=(p:Vertex,tint:number,shade=1)=>f.vertex(mesh,p,tint,0,0,shade)
  function surface(cols:number,rows:number,emit:(u:number,v:number)=>void,reverse=false){
    const first=mesh.positions.length/3
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      emit(i/cols,j/rows)
      if(i&&j){
        const c=first+j*(cols+1)+i,a=c-cols-2,b=a+1,d=c-1
        if(reverse)mesh.indices.push(a,d,c,a,c,b)
        else mesh.indices.push(a,b,c,a,c,d)
      }
    }
  }
  // A tapered lock with a lifted tip. Roots share the coat colour and grow
  // outwards from the cheeks, then down over the shoulders and chest.
  function lock(left:Vertex,right:Vertex,tip:Vertex,tint:number,shade:number){
    const n=mesh.positions.length/3
    vertex(right,tint,shade*.9);vertex(left,tint,shade);vertex(tip,tint,shade*1.07)
    mesh.indices.push(n,n+1,n+2)
  }
  const sides=[-1,1]
  const steps=near?36:22
  surface(steps,near?20:13,(u,v)=>{
    const y=-113+454*v,[,dx,w,front,back]=section(torso,y)
    const a=tau*u,s=Math.sin(a),c=Math.cos(a),t=dx+w*s
    const bib=c>0&&Math.abs(t+9)<(76+.23*y)*Math.min(1,y/95)
    const band=Math.cos(14*a+.029*y+1.3*Math.sin(.037*y+a))
    const tint=bib?(Math.abs(t+15)<34+y*.09?cream:sand):band>.21?stripe:coat
    vertex(point(t,y,(front+back+(front-back)*c)/2),tint,(.72+.4*hash(Math.round(v*1111+u*333)))*(y<18?.62:1))
  })
  for(let i=0;i<(near?1010:90);i++){
    const y=56+222*hash(i+121),a=(hash(i+1451)-.5)*3.66
    const [,dx,w,front,back]=section(torso,y)
    const t=dx+w*Math.sin(a),c=Math.cos(a),z=(front+back+(front-back)*c)/2
    const r=hash(i+661),width=1+4*r,drop=23+39*hash(i+578)
    const bib=Math.abs(t+9)<77+.18*y&&c>0
    const out=(t+12)*.16+12*hash(i+122)-6
    const color=bib?(Math.abs(t+12)<30+.12*y?(r<.44?0xc8b191:cream):r<.36?coat:sand):r<.45?stripe:coat
    lock(point(t-width*c,y,z+width*Math.sin(a)),point(t+width*c,y,z-width*Math.sin(a)),
      point(t+out,y-drop,z+11+6*r),color,.71+.26*hash(i+812))
  }

  // Forelegs lean over the front board. A lobed toe line curls around its edge.
  const leg:Profile=[
    [-23,0,3,598,581],[-13,0,30,609,572],[0,0,38,614,538],[17,0,41,617,464],
    [38,0,39,597,439],[54,0,34,558,417],[80,0,33,527,399],[138,0,46,519,366],[184,0,27,473,364],
  ]
  for(const side of sides)surface(near?22:12,near?17:12,(u,v)=>{
    const y=-23+207*v,[,,w,front,back]=section(leg,y)
    const a=tau*u,c=Math.cos(a),t=w*Math.sin(a)
    const toe=c>0&&y<42?Math.cos(t*.28)*4:0
    const tint=y<40?Math.abs(t)<24?sand:coat:Math.cos(.137*y+a*.84+side*1.6)>.35?0x5d5148:coat
    vertex(point(side*(51+v*14)-9+t,y,(front+back+(front-back)*c)/2+toe+side*6*(1-v)),tint,
      (.85+toe*.055)*(.8+.32*hash(Math.round(u*615+v*547))))
  })

  // A plume of ringed fur sweeps up from the haunch and turns over the lip.
  const tail=(u:number,v:number)=>{
    const a=tau*u,angle=v*3.69-1.51
    const r=62*Math.min(1,Math.sqrt(6*(1-v)))+1
    const t=260+(161+r*Math.cos(a))*Math.cos(angle)
    const z=368+v*60+(143+r*Math.cos(a))*Math.sin(angle)
    const y=4+85*Math.sin(v*2.91)+r*Math.sin(a)
    return {t,y,z,tint:v>.84||Math.cos(30*v+.73*Math.sin(a))>.19?stripe:coat}
  }
  surface(near?14:8,near?23:14,(u,v)=>{
    const {t,y,z,tint}=tail(u,v)
    vertex(point(t,y,z),tint,.66+.47*hash(Math.round(u*811+v*477)))
  })
  if(near)for(let i=0;i<215;i++){
    const u=hash(i+328),v=.31+.67*hash(i+559),{t,y,z,tint}=tail(u,v)
    const {t:a,y:h,z:d}=tail(u,Math.min(1,v+.06))
    lock(point(t-5,y,z),point(t+5,y,z),point(a-9,h-10,d+12),tint,.75+hash(i+931)*.38)
  }

  surface(near?68:36,near?24:14,(u,v)=>{
    const y=-82+169*v,[,,w,front,back]=section(skull,y)
    const a=tau*u,s=Math.sin(a),c=Math.cos(a),t=w*s
    const z=c>0?faceDepth(t,y):(front+back+(front-back)*c)/2
    const jaw=y< -33-Math.abs(t)*.36
    const brow=Math.abs(t),fork=13+Math.abs(y-55)*.53
    const tabby=c<.6?Math.cos(14*a+y*.025)>.43:
      (y>22&&Math.abs(brow-fork)<6)||(y>33&&brow<5)||
      (y>26&&Math.abs(brow-38-.23*(y-26))<6)
    const tint=jaw?cream:Math.abs(t)<22&&y<18?sand:tabby?ink:coat
    vertex(head(t,y,z),tint,.7+.54*hash(Math.round(u*12345+v*371)))
  })

  for(const side of sides){
    const skin=(a:number,h:number,lift=0)=>head(side*a,h,faceDepth(a,h)+lift)
    const reverse=side<0
    // Sweep a tapered marking over the cheeks and brow in local skin coordinates.
    const mark=(path:Vertex[],color:number,lift=1.6)=>{
      surface(path.length-1,1,(u,v)=>{
        const [t,h,r]=path[Math.round(u*(path.length-1))]
        vertex(skin(t,h+(2*v-1)*r,lift),color,v?.88:1.09)
      },reverse)
    }
    // Fine broken hairs follow the forked bars up the forehead.
    if(near)for(let i=0;i<86;i++){
      const y=37+32*hash(i+617+side),a=i%2?38+.23*(y-26):12+Math.abs(y-54)*.57
      const t=a+18*hash(i+17)-9
      lock(skin(t+side*1.5,y,2),skin(t-side*1.5,y,2),skin(t+.6,y+5+hash(i+8)*6,3),i%4?stripe:coat,.91)
    }
    mark([[17,16,1],[29,24,5],[43,29,5],[58,29,2],[68,24,.2]],sand)
    mark([[48,7,2],[63,11,5],[77,17,4],[92,25,.2]],ink)
    mark([[18,-3,.3],[30,-9,4],[43,-9,5],[57,-3,4],[74,3,.2]],cream)
    mark([[19,-4,1],[33,-16,3],[54,-22,4],[72,-21,5],[87,-14,5],[99,-6,.4]],stripe)
    mark([[44,-29,1],[65,-38,5],[79,-39,4],[87,-37,.6]],stripe)
    for(let i=0;i<(near?174:24);i++){
      const h=27-79*hash(701+i*5+side),r=hash(393+i*9+side)
      const t=section(skull,h)[2]*(.61+.37*hash(i+847))
      const z=faceDepth(t,h),width=1+4*hash(129+i+side)
      const tone=h< -28?i%3?sand:cream:h< -12||h>7?i%3?coat:stripe:sand
      lock(head(side*t-width,h,z+side*width),head(side*t+width,h,z-side*width),
        head(side*(t+9+22*r),h-10-r*22-19*hash(i*13+side),z-7),tone,.67+.52*hash(i+67))
    }
    // Folded pinnae. The inner ear recedes behind both furred edges.
    for(const rear of [false,true])surface(near?10:6,near?7:5,(u,v)=>{
      const w=44*(1-v**1.54)+1,c=2*u-1
      const t=67+(30+side*4)*v+w*c,h=35+99*v-19*c*(1-v)
      const hollow=(1-c*c)*(1-v)
      const d=13-18*c*(1-v)-24*v-(rear?66:33)*hollow
      const color=rear||Math.abs(c)>.77||v>.84?stripe:Math.abs(c)>.54?sand:0x796057
      vertex(head(side*t,h,d),color,.88+.23*v+.31*Math.abs(c))
    },rear!==reverse)
    for(let j=0;j<(near?66:8);j++){
      const r=hash(j+17*side),a=47+57*r,h=37+20*hash(j*4+side)
      const tip=j<8
      const t=tip?97+side*4:a
      const y=tip?121:h
      lock(head(side*t+2,y,tip?-7:17),head(side*t-2,y,tip?-7:17),
        head(side*(t+(r-.45)*20),y+9+24*hash(871+j),tip?-14:4),tip?ink:j%3?coat:sand,.86)
    }

    // The outline, iris and pupil follow the same sloping eye socket.
    function eye(width:number,height:number,lift:number,tint:number,offset=0){
      surface(near?12:8,near?4:2,(u,v)=>{
        const k=2*u-1,b=2*v-1
        const t=39+offset+width*k
        const h=7+.22*(t-39)+height*b*(1-k*k)**(tint===ink?.8:.67)
        vertex(skin(t,h,lift+3*(1-k*k)*(1-b*b)),tint===0xbac280&&v>.5?0x838953:tint,v>.5?.64:1)
      },reverse)
    }
    eye(23,15,2.6,ink)
    eye(18.6,11.6,5.6,0xbac280)
    eye(5.5,11.8,9,0x120f0e,-1.8)
    mark([[0,-58,.9],[10,-62,1.2],[21,-62,1.2],[32,-58,.3]],stripe,2.8)
    if(near){
      mark([[34-side*5,12,.5],[37-side*5,12,2.1],[39-side*5,12,.7]],0xfff9e2,14)
      for(let i=0;i<6;i++){
        const a=15+12*(i%3),h=-39-9*Math.floor(i/3)-2*(i%3)
        mark([[a-2,h,.4],[a,h,1.7],[a+2,h,.4]],stripe,2.3)
        roundSection(f,[skin(a,h,3),head(side*(a+42),h+4-i,132),
          head(side*(a+83),h+10-4*i,137),head(side*(a+117),h+11-8*i,130)],.00091,cream,3,.00024)
      }
    }
    // Short bridge, broad nose leather and the groove above the chin.
    mark([[0,-27,9],[9,-25,7],[17,-23,4],[20,-22,.4]],ink,2.6)
    mark([[0,-26,8],[9,-24,6],[15,-22,4],[18,-22,.2]],0x996e67,5)
    mark([[7,-27,.2],[11,-25,1.8],[16,-24,.5]],ink,6)
    mark([[0,-46,12],[1.5,-46,11]],stripe,2.5)
  }
}
