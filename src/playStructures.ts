import {Swing} from './swing.ts'
import {yard149Play} from './yard149Plan.ts'
import {painted,sand,sandMaterial} from './playMaterials.ts'
import {BoxGeometry,ConeGeometry,CylinderGeometry,TorusGeometry,Quaternion,Vector3} from 'three'
import type {detailFrame} from './detailPlay.ts'
import type {PlayUnit} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const pipe=new CylinderGeometry(.5,.5,1,10),plank=new BoxGeometry()
const cap=new ConeGeometry(.81*Math.SQRT2,1,4,1,false,Math.PI/4)
pipe.name='play-pipe'
plank.name='play-board'
// Bury the open ends below the sampled grade. One instanced arc serves
// both the painted border and the individual wheels beside its entrance.
const tyre=new TorusGeometry(.257,.074,8,16,Math.PI+.32).rotateZ(-.16)
tyre.name='play-tyre'
const up=new Vector3(0,1,0)
type V=[number,number,number]
type Frame=ReturnType<typeof detailFrame>
const red=0xb04c37,blue=0x377aa1,yellow=0xd8ac43,green=0x518062,steel=0xa9b6ba,iron=0x494c47
const slats=[red,blue,yellow,green]
const palettes=[[yellow,blue,red],[0x528693,0xd38b3e,0x984034],[0x47785c,0xa54135,0xecab37],[0xa64a3f,0x4778a2,0xdcaa43]]

// All tubes and inclined boards share two geometries. Orient the broad
// axis across the chute even where its slope levels out near the soil.
export function playStructure(batch:Batch,height:Elevation,frame:Frame,p:PlayUnit,lod:number,style:number,site:string){
  const {block,ground,shadow}=frame
  const c=Math.cos(p.angle),s=Math.sin(p.angle),base=height(p.x,p.z),near=!lod
  const court149=site===yard149Play
  const soc=site==='soc/175'
  const court151=site==='mtm/151'
  const sport170=site==='mtm/170-sport'
  const slide170=site==='mtm/170'&&p.kind==='slide'
  const swing170=site==='mtm/170'&&p.kind==='swing'
  const redFrame=p.ref==='red-frame',hood=p.ref==='green-hood',striped=p.ref==='striped-rim'
  const [post,edge,trim]=redFrame?[0xbb2945,0xa8273b,0x273875]:
    hood?[0x137b5b,0xbe263c,0xe02237]:striped?[0xc62441,0xe6b336,0x354386]:
    p.ref==='blue-rails'||p.ref==='arched-panel'?[0xc3c5bf,0x245197,0xc62a36]:court149?
    p.kind==='swing'?[0x923b36,0x7b302e,0x8d6b49]:[0x744939,0x5e4638,0x90604c]:soc?
    p.kind==='swing'?[0x254d83,0x254d83,yellow]:[0x248a71,yellow,red]:
    court151?
    p.kind==='bridge'?[0xe8bb31,0x437a9c,0xe5bb89]:
      p.kind==='swing'?[0x235994,0x235994,0xbe4533]:[0x44804a,0xd6ad49,0xc54d35]:
    slide170?[0xe4b62e,0x437c49,0xe4b62e]:
    swing170?[0xe4b62e,0x265a92,0xc34b32]:p.kind==='bridge'?[style%2?0xbf9240:0x997551,style%2?0x345986:0x365771,style%2?0xb34832:0x9d3a2e]:palettes[style%palettes.length]
  const beam=([a,h,b]:V,[u,k,v]:V,d:number,color:number,width?:number)=>{
    const vec=new Vector3(u-a,k-h,v-b),mid=(u+a)/2,side=(v+b)/2
    const q=new Quaternion().setFromAxisAngle(up,-p.angle)
    if(width){
      q.multiply(new Quaternion().setFromAxisAngle(up,-Math.atan2(v-b,u-a)))
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.atan2(k-h,Math.hypot(u-a,v-b))))
    }else q.multiply(new Quaternion().setFromUnitVectors(up,vec.clone().normalize()))
    batch.stamp(width?plank:pipe,painted,p.x+c*mid-s*side,base+(h+k)/2,p.z+s*mid+c*side,
      width?vec.length()+.008:d,width?d:vec.length(),width??d,q,color)
  }
  const tube=(a:V,b:V,d:number,color:number)=>beam(a,b,d,color)
  const leg=(u:number,v:number,h:number,d=.08,color=post)=>{
    const y=ground(u,v)
    tube([u,y-.11,v],[u,h,v],d,color)
    if(near){
      shadow(u,v,.64)
      tube([u,y+.061,v],[u,Math.min(h,y+.186),v],d*1.04,0x72543e)
      tube([u,y-.03,v],[u,y+.079,v],d*1.51,iron)
      tube([u,h-.052,v],[u,h+.013,v],d*1.09,edge)
    }
  }
  const slide=(a:number,b:number,h:number)=>{
    const n=near?10:4,z=ground(b,0)+.125
    const pt=(i:number):V=>{
      const t=i/n
      return [a+t*(b-a),h+(z-h)*(t*t*(3-2*t)),0]
    }
    for(let i=0;i<n;i++){
      const f=pt(i),t=pt(i+1)
      beam(f,t,.044,hood?trim:slide170?0xbc4031:steel,.51)
      for(const side of [-.277,.277]){
        beam([f[0],f[1]+.047,side],[t[0],t[1]+.047,side],.14,trim,.048)
      }
    }
    for(const v of [-.21,.21])leg(b-.14,v,z,.055,iron)
    shadow((a+b)/2,0,b-a+.54,.89)
  }
  const steps=(a:number,b:number,h:number,curved:boolean)=>{
    const y=ground(a,0)+.075,n=near?10:6
    const at=(i:number,v:number):V=>{
      const t=i/n
      return [a+(b-a)*(curved?1-Math.cos(t*Math.PI*.5):t),y+(h-y)*(curved?Math.sin(t*Math.PI*.5):t),v]
    }
    for(let i=0;i<n;i++){
      const m=at(i,0),t=at(i+1,0)
      if(curved)beam(m,t,.055,slats[i%4],.72)
      else block([t[0],t[1],0],Math.abs(t[0]-m[0])+.04,.052,i%2?.68:.7,i%2?edge:trim)
      for(const v of [-.38,.38]){
        const f=at(i,v),to=at(i+1,v)
        tube(f,to,.054,edge)
        if(!curved)tube([f[0],f[1]+.54,v],[to[0],to[1]+.54,v],.034,post)
      }
    }
    if(!curved)for(const v of [-.38,.38])leg(a,v,y+.55,.045)
  }
  const platform=(x:number,h:number)=>{
    for(const u of [x-.53,x+.53])for(const v of [-.52,.52])leg(u,v,h+1.25,.095)
    block([x,h-.068,0],1.19,.117,1.16,edge)
    if(near)for(let i=-3;i<=3;i++)block([x+i*.154,h,0],.148,.031,1.04,0xac8659)
    if(p.kind!=='platform')for(const v of [-.53,.53]){
      tube([x-.54,h+.7,v],[x+.54,h+.7,v],.05,trim)
      for(let i=-2;i<=2;i++)block([x+i*.184,h+.332,v],.14,.56,.037,(court151?slats[(i+2)%slats.length]:i%2?edge:post))
    }
    shadow(x,0,2.41,2.05)
  }
  const roof=(x:number,h:number)=>{
    if(p.kind==='bridge'&&!court151){
      const y=h-.53
      batch.stamp(cap,painted,p.x+c*x,base+y+.45,p.z+s*x,1,.9,1,
        new Quaternion().setFromAxisAngle(up,-p.angle),trim)
      for(const u of [-.53,.53])tube([x+u,y,-.71],[x+u,y,.71],.091,iron)
      for(const u of [-.81,.81])for(const v of [-.81,.81]){
        tube([x+u,y,v],[x,y+.91,0],.052,post)
        tube([x+u,y,v],[x+u,y,0],.042,post)
        tube([x+u,y,v],[x,y,v],.042,post)
      }
      if(near)for(let i=1;i<8;i++)for(const sign of [-1,1]){
        const r=.814*(1-i/8),k=y+.9*i/8
        tube([x-r,k,r*sign],[x+r,k,r*sign],.016,0x7c352a)
        tube([x+r*sign,k,-r],[x+r*sign,k,r],.016,0x7c352a)
      }
      tube([x,y+.88,0],[x,y+1.02,0],.079,post)
      return
    }
    for(const side of [-1,1]){
      beam([x,h,0],[x,h-.52,.81*side],.055,trim,1.56)
      tube([x-.8,h-.51,.817*side],[x+.8,h-.51,.817*side],.054,post)
      if(near)for(let i=-4;i<=4;i++)tube([x+i*.17,h+.024,0],[x+i*.17,h-.49,.817*side],.018,0x873e31)
    }
    tube([x-.83,h+.025,0],[x+.83,h+.025,0],.068,post)
    if(court151)for(const end of [-.81,.81]){
      for(const side of [-1,1])tube([x+end,h,0],[x+end,h-.52,side*.81],.075,0x44804a)
      for(let i=1;i<=5;i++){
        const z=.81*i/5
        block([x+end,h-.52*i/5+.046,0],.052,.099,2*z,0x44804a)
      }
    }
  }
  const l=p.length/2,w=p.width/2
  switch(p.kind){
    case 'rocket':{
      const at=(i:number,h:number,r=.57):V=>[r*Math.cos(i*Math.PI/3),h,r*Math.sin(i*Math.PI/3)]
      for(let i=0;i<6;i++){
        const [u,,v]=at(i,0)
        tube(at(i,ground(u,v)-.1),at(i,1.52),.048,i%2?yellow:green)
        tube(at(i,1.52),at(i,3.08),.046,0xd8622b)
        tube(at(i,3.08),at(i,4.07,.064),.041,blue)
        for(let j=1;j<=7;j++){
          if(j<4&&i%2===0)continue
          const h=j*.44
          tube(at(i,h),at(i+1,h),.035,j<4?green:0xce6c32)
        }
        if(near)shadow(u,v,.36)
      }
      tube([0,3.98,0],[0,4.15,0],.14,blue)
      tube([0,4.1,0],[0,4.77,0],.047,0x2766a2)
      shadow(0,0,1.64)
      break
    }
    case 'tyres':{
      const count=Math.max(1,Math.round(p.length/.73))
      const paint=[0x67aca9,0xd6a34a,0x388675,0xba563b]
      const rot=new Quaternion().setFromAxisAngle(up,-p.angle)
      for(let i=0;i<count;i++){
        const u=count===1?0:(i/(count-1)-.5)*(p.length-.66)
        const x=p.x+c*u,z=p.z+s*u
        // The two loose wheels flank the green bench at x = -317.57.
        const color=count===1?(p.x>-317.57?paint[3]:yellow):paint[i%paint.length]
        batch.stamp(tyre,painted,x,height(x,z)-.02,z,1,1,1.26,rot,color)
        if(near)shadow(u,0,.85,.42)
      }
      break
    }
    case 'bridge':{
      const deck=1.13,n=near?14:8
      for(const x of [-1.54,1.54]){
        platform(x,deck)
        roof(x,deck+1.64)
      }
      const arch=(i:number,v:number,h:number):V=>{
        const u=2*i/n-1
        return [u,deck+h+.26*(1-u*u),v]
      }
      for(let i=0;i<n;i++){
        beam(arch(i,0,0),arch(i+1,0,0),.069,i%2?0x997554:0xb38b54,.89)
        for(const v of [-.445,.445]){
          tube(arch(i,v,-.06),arch(i+1,v,-.06),.081,edge)
          tube(arch(i,v,.69),arch(i+1,v,.69),.049,trim)
          if(i>0)tube(arch(i,v,0),arch(i,v,.69),.032,i%2?edge:post)
        }
      }
      shadow(0,0,4.7,1.89)
      shadow(-2.97,0,2.35,1.16)
      // The lower rungs climb vertically before curving onto the landing.
      const rung=(i:number,v:number):V=>{
        const t=i*Math.PI/20
        return [-2.07-1.72*Math.cos(t),.13+(deck-.13)*Math.sin(t)+ground(-3.79,v)*(1-Math.sin(t)),v]
      }
      for(let i=0;i<10;i++){
        for(const v of [-.395,.395]){
          tube(rung(i,v),rung(i+1,v),.055,red)
          if(!i)leg(-3.79,v,rung(0,v)[1],.055,red)
        }
        tube(rung(i,-.4),rung(i,.4),.044,red)
      }
      slide(2.07,3.85,deck)
      for(const v of [-.33,.33]){
        tube([2.065,deck,v],[2.065,deck+.58,v],.055,yellow)
        tube([2.065,deck+.58,v],[2.37,deck+.4,v],.052,yellow)
        tube([2.37,deck+.4,v],[2.37,deck-.02,v],.052,yellow)
      }
      break
    }
    case 'tower':{
      const deck=1.09
      platform(-.46,deck)
      if(court149||style%4!==0)roof(-.46,deck+1.64)
      steps(-2.08,-1,deck,style%2===0)
      if(!court149)slide(.06,2.08,deck)
      break
    }
    case 'swing':{
      const h=2.26,u=l-.14,rigid=swing170||redFrame
      for(const a of [-u,u])for(const v of [-w*.91,w*.91]){
        tube([a,ground(a,v)-.09,v],[a,h,0],.082,post)
        if(near){
          const foot=ground(a,v)
          tube([a,foot-.065,v],[a,foot+.115,v*.91],.136,iron)
          shadow(a,v,.54,.54)
          if(v>0)tube([a,.82,v*.62],[a,.82,-v*.62],.042,edge)
        }
      }
      tube([-l,h,0],[l,h,0],.104,edge)
      for(const x of l>1.12?[-l*.426,l*.426]:[0]){
        const y=ground(x,0)+.49
        const sx=p.x+c*x,sz=p.z+s*x
        const rig=new Swing(sx,base+h-.085,sz,p.angle).seat(sx,base+y+.0325,sz,p.angle)
        for(const side of [-1,1]){
          const a=x+.225*side
          batch.swing=undefined
          tube([a,h-.088,0],[a,h+.078,0],.095,iron)
          batch.swing=rig
          tube([a,h-.085,0],[a,y+.25,0],rigid?.036:.021,rigid?trim:steel)
          for(const v of [-.145,.145])tube([a,y+.26,0],[a,y,v],.018,iron)
        }
        block([x,y,0],.49,.065,.32,redFrame?post:trim)
        if(near)for(const a of [-.17,.17])block([x+a,y+.036,0],.024,.01,.274,steel)
        if(near&&l>1.12&&(soc||redFrame||x<0)){
          for(const v of [-.21,.21]){
            tube([x+v,y,.13],[x+v,y+.36,.155],.028,edge)
            tube([x+v,y+.24,.15],[x+v,y+.24,-.13],.026,edge)
            tube([x+v,y+.24,-.13],[x+v,y,-.13],.025,edge)
          }
          for(const h of [.21,.35])tube([x-.22,y+h,.15],[x+.22,y+h,.15],.032,edge)
          block([x,y+.12,.145],.41,.119,.025,0x895938)
        }
        if(near)for(const side of [-1,1]){
          const a=x+.225*side
          tube([a,y+.25,0],[a,y+.64,0],.036,trim)
          for(const k of [.68,.76,.84])tube([a,y+k,0],[a,y+k+.033,0],.033,iron)
        }
        batch.swing=undefined
        shadow(x,0,.96,1.9)
      }
      break
    }
    case 'roundabout':{
      leg(0,0,.84,.142,red)
      const rig=batch.swing=new Swing(p.x,base,p.z,p.angle,'disc')
      tube([0,.77,0],[0,.88,0],.24,blue)
      // MTM, 7 September 2016. The visible bench spans two places.
      // Three repeated bays are an estimate confined to this courtyard.
      if(site==='mtm/170'){
        tube([0,.13,0],[0,.19,0],2.32,0x454449)
        for(let i=0;i<3;i++){
          const a=i*2*Math.PI/3,u=Math.cos(a),v=Math.sin(a)
          const point=(r:number,h:number,t=0):V=>[u*r-v*t,h,v*r+u*t]
          beam(point(.84,.49,-.42),point(.84,.49,.42),.048,0x3899c2,.32)
          for(const side of [-1,1]){
            const t=.38*side
            tube(point(.84,.18,t),point(.84,.48,t),.052,iron)
            tube(point(.99,.49,t),point(.99,.77,t),.036,red)
            tube(point(.99,.77,t),point(.99,.85,.30*side),.036,red)
          }
          tube(point(.99,.85,-.30),point(.99,.85,.30),.036,red)
          tube([0,.79,0],point(.99,.79),.036,red)
          tube(point(.99,.50),point(.99,.85),.036,red)
          for(const t of [-.21,.21])rig.place(p.angle+a,.84,base+.514,t)
          const gap=a+Math.PI/3,x=.97*Math.cos(gap),z=.97*Math.sin(gap)
          tube([0,.79,0],[x,.79,z],.036,red)
          tube([x,.79,z],[x,.18,z],.036,red)
          if(near){
            tube(point(.84,.45,-.4),point(.84,.45,.4),.05,red)
            for(const t of [-.38,.38])tube(point(.7,.45,t),point(1,.45,t),.04,red)
          }
        }
        batch.swing=undefined
        shadow(0,0,2.78)
        break
      }
      for(let i=0;i<6;i++){
        const theta=i*Math.PI/3,dx=Math.cos(theta),dz=Math.sin(theta)
        const pos=(r:number,h:number):V=>[r*dx,h,r*dz]
        tube([0,.34,0],pos(1,.34),.059,red)
        tube([0,.78,0],pos(.66,.78),.039,red)
        tube(pos(.66,.78),pos(.66,.35),.039,red)
        tube(pos(.93,.34),pos(.93,.405),.38,blue)
        rig.place(p.angle+theta,.93,base+.405)
        if(near){
          tube(pos(.31,.78),pos(.49,.78),.041,0x88695c)
          tube(pos(.53,.78),pos(.594,.78),.041,0x928275)
          tube(pos(.66,.47),pos(.66,.59),.042,0x935b4b)
          const outer:V=[1.112*dx,.72,1.112*dz]
          tube(pos(1.06,.34),outer,.033,red)
          tube([outer[0]-.12*dz,.72,outer[2]+.12*dx],[outer[0]+.12*dz,.72,outer[2]-.12*dx],.038,red)
        }
        tube(pos(.91,.16),pos(1,.33),.044,red)
        tube(pos(.91,.16),pos(.58,.16),.064,iron)
        if(near){
          const end:V=[Math.cos(theta+Math.PI/3)*.58,.16,Math.sin(theta+Math.PI/3)*.58]
          tube(pos(.58,.16),end,.043,red)
        }
      }
      batch.swing=undefined
      if(near)for(let i=0;i<6;i++)shadow(.92*Math.cos(i*Math.PI/3),.92*Math.sin(i*Math.PI/3),.58)
      shadow(0,0,2.78)
      break
    }
    case 'sandpit':{
      const y=Math.max(...[-l,l].flatMap(u=>[-w,w].map(v=>ground(u,v))))+.14
      if(near)batch.stamp(sand,sandMaterial,p.x,base+y-.03,p.z,p.length,1,p.width,
        new Quaternion().setFromAxisAngle(up,-p.angle),0xffffff)
      else block([0,y-.116,0],l*2-.04,.195,w*2-.04,0xbda377)
      for(const side of [-1,1]){
        const rim=(h:number,d:number,tint:number,front=tint)=>{
          block([side*l,h,0],.072,d,2*w,tint)
          block([0,h,side*w],l*2,d,.073,front)
        }
        if(striped){rim(y-.135,.17,post);rim(y+.004,.117,edge)}
        else rim(y-.087,.26,edge,post)
        block([side*l,y+.055,0],.234,.057,2*w+.15,striped?trim:post)
        block([0,y+.055,side*w],l*2-.18,.057,.214,trim)
        if(near)for(const k of [-1,1])tube([side*l,y+.078,k*w],[side*l,y+.097,k*w],.042,iron)
      }
      if(near&&!soc&&!striped){
        const a=l*.52,b=w*.41
        tube([a,y-.034,b],[a,y+.163,b],.192,red)
        tube([a,y+.164,b],[a,y+.185,b],.21,yellow)
        tube([a,y+.186,b],[a,y+.19,b],.174,0x654937)
        for(const s of [-1,1])tube([a+s*.095,y+.14,b],[a+s*.054,y+.268,b],.011,steel)
        tube([a-.054,y+.268,b],[a+.054,y+.268,b],.013,steel)
        block([a-.34,y-.006,b],.118,.03,.14,blue)
        tube([a-.34,y,b],[a-.43,y+.013,b-.26],.029,yellow)
      }
      shadow(0,0,l*2+1,w*2+1)
      break
    }
    case 'seesaw':{
      for(const v of [-.18,.18])leg(0,v,.63,.111,edge)
      tube([0,.55,-.244],[0,.55,.244],.113,iron)
      const rig=batch.swing=new Swing(p.x,base+.55,p.z,p.angle-Math.PI/2,'board')
      beam([-l,.38,0],[l,.72,0],.089,post,.18)
      for(const s of [-1,1]){
        const y=.59+s*.146,u=s*(l-.22)
        rig.seat(frame.x(u,0),base+y+.037,frame.z(u,0),p.angle-s*Math.PI/2)
        block([s*(l-.22),y,0],.44,.074,.34,trim)
        tube([s*.95,y,0],[s*.95,y+.32,0],.048,edge)
        tube([s*.95,y+.32,-.23],[s*.95,y+.32,.23],.055,edge)
        if(near)for(const v of [-1,1])tube([s*.95,y+.32,v*.09],[s*.95,y+.32,v*.2],.057,0x866d58)
      }
      batch.swing=undefined
      shadow(0,0,p.length+.52,1)
      if(near)for(const x of [-l+.28,l-.28])shadow(x,0,.81)
      break
    }
    case 'rope':
      for(const x of [-4.3,4.3]){
        leg(x,0,4.23,.29,0x786044)
        block([x,2.28,0],1.49,.137,1.59,0x81674a)
      }
      for(let i=0;i<20;i++){
        const x=(i-9.5)*.36,y=1.78+.51*(x/3.6)**2
        block([x,y,0],.256,.08,.96,0x866e50)
        for(const v of [-.46,.46])tube([x,y,v],[x,3.52,v],.024,0xa79872)
      }
      for(const v of [-.46,.46])tube([-4.3,3.52,v],[4.3,3.52,v],.036,iron)
      break
    case 'house':platform(0,.17);roof(0,1.92);break
    case 'platform':platform(0,.91);break
    case 'slide':
      if(slide170){
        steps(-l,-l+1.3,1.3,false)
        for(const side of [-1,1]){
          leg(-l+1.3,side*.32,1.86)
          tube([-l,.65,side*.39],[-l+1.3,1.74,side*.39],.054,edge)
        }
        slide(-l+1.3,l,1.3)
      }else if(p.length>3){
        steps(-l,-l+1.3,1.09,false)
        for(const v of [-.31,.31]){
          leg(-l+1.3,v,1.61)
          if(hood){
            block([-l+1.3,1.3,v],.76,.48,.058,post)
            tube([-l+1.3,1.54,v-.032],[-l+1.3,1.54,v+.032],.76,post)
            block([-l+1.3,1.08,v*1.12],.116,.116,.05,yellow)
          }
        }
        slide(-l+1.3,l,1.09)
      }else slide(-l,l,.91)
      break
    case 'steps':steps(-l,l,.91,false);break
    case 'pole':leg(0,0,2.08,.06,red);break
    case 'bench':
      if(p.ref==='loop-seat'){
        for(const a of [-.84,.84]){
          for(const v of [-.25,.25])tube([a,ground(a,v)-.09,v],[a,.43,v],.058,0x243477)
          const end=(i:number):V=>[a,.43+.23*Math.sin(i*Math.PI/8),.25*Math.cos(i*Math.PI/8)]
          for(let i=0;i<8;i++)tube(end(i),end(i+1),.058,0x243477)
        }
        for(const v of [-.15,0,.15])block([0,.46,v],1.78,.067,.14,0xb82a43)
        shadow(0,0,2.13,.87)
        break
      }
      if(soc){
        for(const a of [-.77,.77]){
          const y=ground(a,0)
          beam([a,y-.06,-.24],[a,.47,-.09],.088,post,.1)
          beam([a,y-.06,.24],[a,.91,.17],.088,post,.1)
          block([a,.42,0],.093,.072,.54,post)
        }
        for(const v of [-.15,0,.15])block([0,.48,v],1.78,.063,.14,post)
        for(const h of [.64,.86])block([0,h,.18],1.78,.137,.056,post)
        shadow(0,0,2.22,1.1)
        break
      }
      for(const x of [-.6,.6]){
        leg(x,0,.48)
        if(!p.ref){
          tube([x,.36,0],[x,.46,.16],.048,iron)
          tube([x,.46,.16],[x,.9,.23],.048,iron)
        }
      }
      for(const v of [-.14,0,.14])block([0,.51,v],1.72,.071,.124,0x996543)
      if(!p.ref)for(const y of [.691,.833]){
        block([0,y,.16+(y-.69)*.16],1.72,.122,.039,0x966343)
        if(near)for(const x of [-.6,.6])tube([x,y,.11],[x,y,.19],.027,iron)
      }
      shadow(0,0,2.26,.95)
      break
    case 'monkey':
      if(p.ref==='arched-panel'){
        for(const x of [-l,l]){
          for(const v of [-w,w])leg(x,v,2.3,.095)
          for(let i=1;i<=6;i++)tube([x,i*.3,-w],[x,i*.3,w],.045,edge)
        }
        for(const v of [-w,w]){
          tube([-l,2.25,v],[l,2.25,v],.074,edge)
          // The circular handhold is open on both faces. Keep the same
          // aperture in the distant batch with fewer horizontal slices.
          const x=-l+.44,r=.19,mid=1.67,n=near?10:4
          block([x,.78,v],.86,1.4,.055,trim)
          block([x,2.03,v],.86,.34,.055,trim)
          for(let i=0;i<n;i++){
            const y=r*((2*i+1)/n-1),hole=Math.sqrt(r*r-y*y)
            for(const d of [-1,1])block([x+d*(.43+hole)/2,mid+y,v],.43-hole,2*r/n+.001,.055,trim)
          }
          for(let i=0;i<8;i++){
            const h=.11+.13*Math.sin(Math.PI*(i+.5)/8)
            block([x+(i-3.5)*.1075,2.2+h/2,v],.108,h,.055,trim)
          }
          block([l-.41,1.14,v],.76,2.12,.055,trim)
          leg(l-.82,v,2.3,.078)
          leg(x+.43,v,2.3,.078)
          if(near)for(const y of [.4,1.95])for(const u of [-.31,.31])
            tube([x+u,y,v-.05],[x+u,y,v+.05],.04,steel)
        }
        for(let i=-3;i<=3;i++)tube([i*.3,2.25,-w],[i*.3,2.25,w],.047,edge)
        break
      }
      for(const x of [-l,l])for(const v of [-w,w])leg(x,v,2.05,.08,sport170?0x235994:post)
      for(const v of [-w,w])tube([-l,2.05,v],[l,2.05,v],.073,sport170?0xdf7836:post)
      for(let i=-3;i<=3;i++)tube([i*.287,2.05,-w],[i*.287,2.05,w],.04,sport170?0xdf7836:edge)
      break
    case 'horizontal':case 'bar':case 'ladder':{
      if(sport170){
        // The footage shows blue square supports and red straight rails.
        const rails=p.kind==='ladder'?[.34,.63,2.08]:[1.76]
        const top=rails.at(-1)!+.09
        for(const x of [-l,l]){
          const y=ground(x,0)
          block([x,(top+y-.07)/2,0],.086,top-y+.07,.086,0x235994)
          if(near)shadow(x,0,.57)
        }
        for(const y of rails)tube([-l,y,0],[l,y,0],.055,0xbe4533)
        break
      }
      if(soc&&p.kind==='bar'){
        for(const v of [-.21,.21]){
          for(const u of [-l,l])tube([u,ground(u,v)-.09,v],[u,1.17,v],.038,yellow)
          tube([-l,1.17,v],[l,1.17,v],.043,v>0?red:green)
          if(near)tube([-l,.37,v],[l,.37,v],.032,yellow)
        }
        break
      }

      const h=p.kind==='horizontal'?2.18:p.kind==='bar'?1.21:1.69
      for(const x of [-l,l])leg(x,0,h)
      tube([-l,h,0],[l,h,0],.063,edge)
      if(p.kind==='ladder')for(let i=1;i<=5;i++)tube([-l,i*.27,0],[l,i*.27,0],.042,edge)
      break
    }
  }
}
