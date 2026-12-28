import {lanternHeight} from './towerProfile.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Point} from './types.ts'
import {light,plaster,stone,shade,rail,ring,railing,type Lod} from './poliakStone.ts'

// The stepped parapet is visible against the roof. The same scroll motif
// surrounds the ventilation hole above the angled balcony at No. 173.
export function cartouche(f:Face,x:number,y:number,lod:Lod,corner=false){
  const z=corner?.954:.287
  const outline=[[-1.71,.44],[-1.48,.92],[-1.24,.77],[-.97,.86],[-.79,1.47],[-.48,1.57],
    [-.31,1.75],[0,1.81],[.31,1.75],[.48,1.57],[.79,1.47],[.97,.86],[1.24,.77],[1.48,.92],[1.71,.44]]
  const p=(i:number,d:number):Vertex=>[x+outline[i][0],y+outline[i][1],d]
  for(let i=1;i<outline.length;i++){
    const a=p(i-1,z),b=p(i,z)
    f.poly([a[0],y,z],[b[0],y,z],b,a,plaster)
    f.poly(a,b,p(i,z-.45),p(i-1,z-.45),stone)
    strip(f,a[0],a[1],b[0],b[1],z+.019,.124,light)
  }
  const cy=y+.862
  // A solid fan avoids the spoke-shaped holes left by wide radial strips.
  const center:Vertex=[x,cy,z+.011]
  const edge=(t:number):Vertex=>[x+.393*Math.cos(t),cy+.393*Math.sin(t),z+.028]
  for(let i=0;i<16;i++)f.poly(center,edge(i*Math.PI/8),edge((i+1)*Math.PI/8),center,corner?0x282423:0x716458)
  if(corner)f.box(x,y-.442,3.385,.478,z-.06,1.164,plaster,true)
  ring(f,x,cy,.433,z+.05,.137,light)
  if(lod===2)return
  for(const s of [-1,1]){
    ring(f,x+s*1.32,y+.685,.151,z+.071,.078,stone)
    for(const v of [-1,1])ring(f,x+s*.524,cy+.432*v,.139,z+.067,.063,stone,2*Math.PI,8)
    strip(f,x+s*.854,y+.31,x+s*.854,y+1.52,z+.065,.079,light)
    strip(f,x+s*.765,y+.16,x+s*1.53,y+.56,z+.068,.097,light)
  }
  f.panel(x,y+1.52,.92,.09,z+.053,stone)
  if(corner){
    f.box(x,y-.413,1.326,.511,z+.013,.653,stone,true)
    f.box(x,y-.373,1.212,.438,z+.039,.089,light)
    f.text('1951',x,y-.335,.369,z+.071,shade)
  }
}

export function towerRoof(f:Face,top:number,landing:number,center:Point,lod:Lod){
  const w=f.length,m=w/2
  f.box(m,top+.29,w+.1,.128,.151,.51,shade,true)
  f.box(m,top+.398,w-5.12,1.021,.117,.48,0xcab8a2,true)
  f.box(m,top+1.368,w-4.92,.104,.204,.682,plaster,true)
  cartouche(f,m,top+1.029,lod)
  for(const side of [-1,1]){
    const post=m+side*(m-.251)
    f.box(post,top+.351,.54,1.058,.224,.56,plaster,true)
    f.box(post,top+1.349,.663,.143,.278,.681,light,true)
    f.box(post-side*1.234,top+1.341,2.48,.146,.179,.359,stone,true)
    if(lod!==2)railing(f,post-side*1.236,top+.412,2.063,.059,.891,lod)
  }
  const dx=center[0]-f.x,dz=center[1]-f.z
  const u=dx*f.u+dz*f.v,d=dz*f.u-dx*f.v
  // The hip ends under the octagonal drum. Terminating it at a single
  // exposed point previously left a gap at the lantern landing.
  const a:Vertex=[u-1.19,landing+.06,d+2.44],b:Vertex=[u+1.19,landing+.06,d+2.44]
  f.poly([0,top+.524,0],[w,top+.524,0],b,a,0x953e32)
  const inner:Vertex=[u,landing+.08,d]
  f.poly([0,top+.52,0],a,inner,inner,0x9c4338)
  f.poly(b,[w,top+.52,0],inner,inner,0x84372f)
  if(lod===2)return
  for(let i=0;i<=24;i++){
    const t=i/24,x=w*t,to=a[0]+t*2.38
    f.poly([x,top+.539,0],[x+.048,top+.539,0],[to+.041,landing+.074,a[2]],[to,landing+.074,a[2]],i%2?0xb45347:0x692e28)
  }
}

// Circular ladder hoops and a tapered finial use the tower's stone batch.
// A closed octagon would turn the safety cage into a second chimney.
function shell(f:Face,m:number,d:number,y:number,r:number,h:number,tip:number,color:number,steps=10){
  const point=(i:number,w:number,v:number):Vertex=>[m+w*Math.sin(i*Math.PI*2/steps),y+v,d+w*Math.cos(i*Math.PI*2/steps)]
  for(let i=0;i<steps;i++)f.poly(point(i,r,0),point(i+1,r,0),point(i+1,tip,h),point(i,tip,h),color)
}

function ladder(f:Face,m:number,y:number,h:number,lod:Lod){
  // The ladder sits against the sky even at street level. Wider,
  // lower-contrast steel keeps its uprights continuous at a distance.
  const steel=0x786e64
  for(const s of [-1,1])f.box(m+s*.334,y-.35,.086,h+1.35,.799,.086,steel,true)
  if(lod===2)return
  for(let i=0;i<=20;i++)f.box(m,y-.176+i*h/18.3,.73,.056,.837,.056,steel,true)
  for(let i=0;i<8;i++){
    const v=y+.42+i*(h+.32)/7
    for(const s of [-1,1])f.box(m+s*.334,v,.062,.062,.778,.83,steel)
    shell(f,m,1.088,v,.49,.062,.49,steel)
  }
  if(lod===0)for(const t of [-1.52,0,1.52])f.box(m+.49*Math.sin(t),y+.39,.056,h+.32,1.088+.49*Math.cos(t),.056,steel)
}

function antenna(f:Face,m:number,d:number,y:number,north:boolean,lod:Lod){
  const foot=north?.46:.617
  shell(f,m,d,y,foot,.23,foot+.02,stone)
  shell(f,m,d,y+.23,foot,north?.81:1.36,foot-.09,plaster)
  const a=y+(north?1.04:1.59)
  shell(f,m,d,a,foot+.04,.165,foot+.04,shade)
  shell(f,m,d,a+.165,foot+.048,.253,.244,0xab7843)
  shell(f,m,d,a+.417,.246,.219,.164,0xceb081)
  shell(f,m,d,a+.625,.173,2.711,.107,0x896638)
  const h=y+8.252
  shell(f,m,d,a+3.326,.103,h-a-3.326,.056,0x423831)
  shell(f,m,d,a+3.297,.173,.134,.175,rail)
  f.box(m,h-.257,.342,.053,d+.028,.056,rail,true)
  for(const s of [-1,1]){
    strip(f,m,h-.085,m+s*.324,h+.352,d+.013,.055,rail)
    strip(f,m+s*.324,h+.352,m+s*.098,h+.218,d+.014,.067,rail)
    if(lod!==2)strip(f,m+s*1.956,y+.89,m,h-3.412,d+.025,.023,shade)
  }
  ring(f,m,h+.211,.098,d+.019,.044,0x92663e,2*Math.PI,8)
}

export function lantern(b:Batches,center:Point,y:number,angle:number,lod:Lod,north:boolean){
  const r=north?2.767:2.64,depth=r*Math.cos(Math.PI/8),h=lanternHeight(north)
  const point=(i:number):Point=>[center[0]+r*Math.cos(angle-i*Math.PI/4),center[1]+r*Math.sin(angle-i*Math.PI/4)]
  for(let i=0;i<8;i++){
    const f=new Face(point(i),point(i+1),b),m=f.length/2,w=f.length
    for(const [v,d,t,c] of [[-.42,.274,.31,shade],[-.139,.67,.158,rail],[0,.366,.344,stone],[.267,.217,.174,light],
      [h-.687,.103,.315,plaster],[h-.477,.212,.173,stone],[h-.32,.36,.28,light],[h-.078,.442,.113,shade]]){
      f.box(m,y+v,w+d*.844,t,d,.842,c,true)
    }
    const spring=y+3.465,R=.633
    // The pane sits behind the reveal. A dark wedge above the last
    // horizontal mullion closes the arch without letting sky leak through.
    f.box(m,y+4.063,w,h-4.56,0,.417,plaster,true)
    f.pane(m,y+.337,1.36,3.207,-.238,5,0x635966)
    for(const s of [-1,1]){
      f.box(m+s*(m+R)/2,y+.324,m-R,3.813,0,.391,plaster,true)
      f.box(m+s*(R+.037),y+.38,.097,3.128,.064,.147,light)
      f.box(m+s*(m-.087),y+.34,.201,h-.875,.13,.226,light)
    }
    const count=lod===2?6:12
    for(let j=0;j<count;j++){
      const arc=(i:number,d:number):Vertex=>[m+R*Math.cos(Math.PI*i/count),spring+R*Math.sin(Math.PI*i/count),d]
      const a=arc(j+1,0),c=arc(j,0)
      f.poly(a,c,[c[0],spring+.72,0],[a[0],spring+.72,0],plaster)
      f.poly(c,a,arc(j+1,-.263),arc(j,-.263),shade)
      f.poly([a[0],spring,-.227],[c[0],spring,-.227],arc(j,-.227),arc(j+1,-.227),0x443a3d)
    }
    ring(f,m,spring,.683,.073,.092,light,Math.PI,count)
    if(lod!==2){
      for(const v of [.55,1.03,1.59,2.11,2.78,3.41])f.panel(m,y+v,1.262,.049,-.131,rail)
      for(const u of [-.213,.213])f.panel(m+u,y+.36,.052,3.623,-.127,rail)
      railing(f,m,y+.064,w+.472,.556,1.002,lod)
      ring(f,m,y+4.985,.191,.076,.146,0xcdbba8)
    }else f.box(m,y+.98,w+.544,.077,.584,.07,rail)
    f.box(0,y+h,.255,.813,.113,.35,light,true)
    f.box(m,y+h+.78,w+.116,.126,.077,.347,stone,true)
    if(lod!==2)railing(f,m,y+h+.03,w-.198,.018,.735,lod)
    if(i===(north?5:0))ladder(f,m,y,h,lod)
    const floor:Vertex=[m,y+h,-depth]
    f.poly([0,y+h,0],[w,y+h,0],floor,floor,stone)
    if(i===0)antenna(f,m,-depth,y+h,north,lod)
  }
}
