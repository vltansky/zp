import {councilDoors} from './council.ts'
import {Face,hash,type Vertex,type Batches} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Point,Elevation} from './types.ts'

const tau=Math.PI*2
function steps(f:Face,width:number,count:number,ground:Elevation,start=0){
  // The actual surface follows the sampled slope. Narrow pieces keep the
  // nosings at ankle level across the full width of the steps.
  for(let i=0;i<count;i++)for(let j=0;j<16;j++){
    const d=start+.38*(i+1),a=width*j/16-width*.5+f.length*.5
    const point=(x:number,back:number,h:number):Vertex=>[x,ground(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)+h,d-back]
    const r=a+width/16
    f.poly(point(a,0,-.04),point(r,0,-.04),point(r,0,.077),point(a,0,.077),0x726861)
    f.poly(point(a,0,.077),point(r,0,.077),point(r,.38,.077),point(a,.38,.077),0xb0a497,.78+hash(i+j*43)*.19)
  }
}

export function circus(b:Batches,p:Point[],ground:Elevation,lod:number){
  const f=new Face(p[0],p[21],b),m=f.length*.5,y=ground(f.x+m*f.u,f.z+m*f.v)
  const n=lod===0?120:60
  // The centre of the circle lies behind the entry chord, aligned with
  // the long sides of the stage block. Each cone shares its adjacent rim.
  const point=(a:number,r:number,h:number):Vertex=>[m+Math.sin(a)*r,y+h,-27.06+Math.cos(a)*r]
  const surface=(r:number,h:number,s:number,k:number,c:number,shade=1)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n,t=tau*(i+1)/n
      const face=[point(a,r,h),point(t,r,h),point(t,s,k),point(a,s,k)]
      for(const [index,v] of face.entries())f.vertex(b.basement,v,c,(i+((index===1||index===2)?1:0))*2/n*13,v[1]*.12,shade*(.912+.101*hash(i)))
      b.basement.quad()
    }
  }
  // The front of the lobby follows the mapped arc beyond the chord.
  // Model each glass bay on the arc itself, leaving the middle for doors.
  for(const [i,a] of p.entries()){
    const next=(i+1)%p.length
    if(i>=9&&i<12)continue
    const bay=new Face(p[next],a,b),w=bay.length
    bay.panel(w/2,y-2,w,6.1,0,0xc3b7a5,b.paint,3)
    if(i>=22&&i<=29){
      const n=Math.max(1,Math.round(w/1.71))
      for(let k=0;k<n;k++){
        const u=w*(k+.5)/n,door=i===25||i===26
        bay.pane(u,y-.13,w/n-.085,4.08,.041,(k+i)%8,door?0xcddeeb:0x9aa9b1)
        bay.box(u,y+2.56,w/n,.089,.128,.141,0xd5d5cd)
        bay.box(u-w/n*.5,y-.13,.067,4.13,.123,.131,0xeae4d9)
        if(door){
          bay.box(u,y-.1,w/n,.37,.136,.14,0xcac7bf)
          bay.box(u+.42,y+1,.051,.49,.191,.087,0xfff0cd)
        }
      }
    }
  }
  surface(31.65,3.91,24.08,4.06,0xf1eae1)
  surface(24.08,4.06,24.08,7.37,0x394345)
  surface(24.08,7.37,32.81,13.16,0x897f72,.75)
  surface(32.81,13.16,32.81,13.48,0xf4ecdb)
  surface(32.81,13.48,32.81,14.1,0x58504c)
  surface(32.81,14.1,8.3,19.38,0x6b8393)
  surface(8.3,19.38,8.3,21.24,0xaaa7a0)
  surface(8.34,21.24,8.34,21.47,0x4c4643)
  surface(8.34,21.47,0,21.55,0x818179)
  const tangent=(a:number,r:number)=>{
    const [x,,d]=point(a,r,0),ax=f.x+f.u*x-f.v*d,az=f.z+f.v*x+f.u*d
    return new Face([ax,az],[ax+f.u*Math.cos(a)+f.v*Math.sin(a),az+f.v*Math.cos(a)-f.u*Math.sin(a)],b)
  }
  for(let i=0;i<72;i++){
    const a=tau*i/72,glass=tangent(a,24.1)
    glass.pane(0,y+4.12,2.065,3.15,.01,i%8,0x9eaeb5)
    if(lod===2)continue
    glass.box(1.044,y+4.11,.072,3.2,.12,.128,0x473f39)
    const rim=tangent(a,32.53)
    rim.box(0,y+14.05,.055,1.08,.03,.069,0x493f35,true)
    for(const h of [14.39,14.74,15.08])rim.box(0,y+h,2.843,.047,.04,.052,0x564b41,true)
    const seam=tangent(a,32.8)
    seam.poly([-.031,y+14.12,0],[.031,y+14.12,0],[.031,y+19.42,-24.5],[-.031,y+19.42,-24.5],0x425360)
    const drum=tangent(a,8.35)
    drum.box(0,y+19.44,.052,2.8,.03,.069,0x513e33,true)
    drum.box(0,y+22.19,.739,.062,.03,.059,0x594940,true)
  }
  for(const a of [-Math.PI/2,-Math.PI/4,0,Math.PI/4,Math.PI/2]){
    const sign=tangent(a,32.48)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*4.56
      sign.box(x,y+14.14,.18,2.39,.19,.27,0x493b32,true)
      sign.text('ЦИРК'[i],x+.12,y+15.05,5.21,.41,0x513d31)
      sign.text('ЦИРК'[i],x,y+15.14,5.21,.51,a===0?0xffdf89:0xffc87a)
    }
  }
  const back=new Face(p[11],p[10],b)
  back.box(back.length/2,y-3,back.length,10.65,0,46.88,0xbcb5a8,true)
  for(const side of [-1,1]){
    const x=m+side*22.5
    f.box(x,y-1.96,7.5,6.03,.013,1.26,0xb8ac95,true)
    f.panel(x,y+.14,7.3,3.71,.083,0x98362c,b.paint,2.4)
    f.text('ЦИРК',x,y+.73,2.41,.111,0xffdf90)
  }
  f.box(m,y+3.96,2*m+5.16,.73,7.04,10.3,0xeae3d9,true)
  f.box(m,y+4.64,2*m+5.22,.14,7.07,10.38,0x55483f,true)
  f.box(m,y+4.78,33,1.31,5.63,1.2,0x334557,true)
  f.text('ЗАПОРІЗЬКИЙ ДЕРЖАВНИЙ ЦИРК',m,y+4.66,1.57,5.69,0xffead0)
  if(lod<2)steps(f,2*m+4,13,ground,4.52)

}

function badge(f:Face,x:number,y:number){
  f.box(x,y,3.87,4.42,2.21,.31,0xb8a272,true)
  f.panel(x,y+.14,3.59,4.13,2.24,0x144599)
  const gold=0xffdf68
  for(const s of [-1,1]){
    const p=[[.04,.29],[.59,1.02],[1.29,1.02],[1.29,3.58],[.94,3.06],[.81,1.96],[1.23,1.68]]
    for(let i=1;i<p.length;i++)strip(f,x+p[i-1][0]*s,y+p[i-1][1],x+p[i][0]*s,y+p[i][1],2.28,.147,gold)
    strip(f,x+s*.59,y+1.02,x,y+2.37,2.28,.167,gold)
  }
  f.box(x,y+.29,.171,3.71,2.31,.06,gold)
}

export function festival(b:Batches,p:Point[],ground:Elevation,lod:number){
  const f=new Face(p[0],p[3],b),m=f.length/2,y=ground(f.x+m*f.u,f.z+m*f.v)
  const depth=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])
  f.box(m,y-3,2*m,31.2,0,depth,0x8d867d,true)
  for(let side=0;side<4;side++){
    const a=new Face(p[side],p[(side+3)%4],b),w=a.length,n=side%2?29:46
    const span=w/n
    a.panel(w/2,y-2,w,9.61,.02,side===0?0xb47c6b:0x914f3b,b.basement,6,.88)
    a.panel(w/2,y+7.61,w,19.57,.021,0x665c54,b.paint,4,.79)
    a.box(w/2,y+26.65,w+3.7,2.97,1.9,2.54,0xb6a48e)
    a.panel(w/2,y+26.75,w,2.81,1.91,0xc8b59f,b.basement,5,.85)
    a.box(w/2,y+29.6,w+3.9,.24,2.03,2.54,0x675b4c)
    a.box(w/2,y+7.29,w+3.52,1.16,1.8,2.31,0xc5ac91)
    for(let i=0;i<n;i++){
      const x=span*(i+.5)
      if(i%2===0)for(let j=0;j<2;j++){
        if(side===0&&!j&&Math.abs(x+.46*span-m)<31.7)continue
        a.pane(x+.46*span,y+.64+j*3.39,span*1.58,2.36,.071,(i+j)%12,0xbcd3d7)
      }
      a.box(x-span*.5,y+8.31,.352,19.84,1.27,1.3,0xaca292,true)
      if(side===0&&lod<2){
        a.box(x,y+28.37,span-.09,.31,1.94,.074,0x443f36)
        a.box(x-span*.5,y+28.18,.124,.87,2.02,.21,0xc2b7a6)
        a.panel(x,y+8.38,span-.35,14.98,.042,0x494644,b.paint,2.3,.77)
      }
      for(let j=0;j<5;j++){
        const h=y+8.91+j*3.66,seed=i*97+j*421
        a.pane(x,h,span-.41,2.48,.058,seed%12,0xb9d2df)
        if(lod===2)continue
        a.box(x,h+1.84,span-.41,.06,.13,.104,0x564d44)
        a.box(x,h,.053,2.53,.13,.103,0x544740)
        if(hash(seed)<.135){
          a.box(x+.16,h-.81,.91,.63,.665,.57,0xd7d0bd)
          a.panel(x+.28,h-.733,.5,.45,.672,0x8b8b81,b.steel,.46)
        }
      }
    }
  }
  councilDoors(f,y,ground,lod)
  badge(f,m,y+23.31)
  f.box(m,y+29.72,.082,9.18,0,.095,0x695e56,true)
  for(let i=0;i<13;i++){
    const x=m+i*.24,d=(u:number)=>Math.sin(u*.51)*.34
    for(const [h,tint] of [[36.78,0xfdd124],[37.78,0x187ad6]]){
      const v=(u:number,up:number):Vertex=>[u,y+h+up+Math.cos(u)*.13,d(u)]
      const l=v(x,0),r=v(x+.24,0),t=v(x+.24,1),q=v(x,1)
      f.poly(l,r,t,q,tint);f.poly(q,t,r,l,tint)
    }
  }
}
