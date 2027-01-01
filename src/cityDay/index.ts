import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {hoistFlag,stateFlag} from '../flagCloth.ts'
import {random,type World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {uploadOnce} from '../uploadOnce.ts'
import {smoke} from './smoke.ts'
import {banners,boards,cafes,counter,gates,grills,pennants,signs,slide,spot,stalls,stands,type Side,type Stall,type Stand} from './plan.ts'

const round=new T.CylinderGeometry(.5,.5,1,10),ball=new T.SphereGeometry(.5,10,7),ring=new T.TorusGeometry(.5,.17,6,12)
const cloth=new T.MeshStandardMaterial({roughness:.93,side:T.DoubleSide})
const shiny=new T.MeshStandardMaterial({roughness:.32})
shiny.name='Fair balloons'

/** Unit peaked roof whose cloth sags between the ridge pole and the eaves.
 * `faces` picks the slopes, so one tent can carry two colours. */
function peak(faces:readonly number[],sag=1.55){
  const xyz:number[]=[],n=5,corner=(i:number)=>[[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]][i%4]
  const at=(i:number,k:number)=>{const [x,z]=corner(i),r=1-k/n;return [x*r,(k/n)**sag,z*r]}
  for(const f of faces)for(let k=0;k<n;k++){
    const [a,b,c,d]=[at(f,k),at(f+1,k),at(f+1,k+1),at(f,k+1)]
    xyz.push(...a,...b,...c)
    if(k<n-1)xyz.push(...a,...c,...d)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.computeVertexNormals()
  return g
}
const whole=peak([0,1,2,3]),front=peak([0,2]),sides=peak([1,3])
/** Cone of thatch with a ragged lower edge. */
const thatch=(()=>{
  const g=new T.ConeGeometry(.5,1,40,5,true),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const low=p.getY(i)<-.49,k=1+.05*Math.sin(i*12.9)
    p.setXYZ(i,p.getX(i)*k,p.getY(i)-(low?.05+.04*Math.sin(i*7.7):0),p.getZ(i)*k)
  }
  g.computeVertexNormals()
  return g
})()
const pennant=(()=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,0,-1,0,.5,0,0],3))
  g.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3))
  return g
})()

// Straw laid along the slope: light and dark stalks over the tint of the roof.
let stalks:T.MeshStandardMaterial|undefined
function straw(){
  if(stalks)return stalks
  const c=document.createElement('canvas'),r=random(77)
  c.width=512;c.height=128
  const g=c.getContext('2d')!
  g.fillStyle='#b9b2a4';g.fillRect(0,0,512,128)
  for(let i=0;i<2600;i++){
    const x=r()*512,y=r()*128-20,l=20+r()*60,v=Math.round(95+r()*160)
    g.strokeStyle=`rgba(${v},${v*.95|0},${v*.82|0},.55)`;g.lineWidth=.6+r()*1.3
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*7,y+l);g.stroke()
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  stalks=new T.MeshStandardMaterial({map,roughness:1})
  stalks.name='Fair thatch'
  return stalks
}

// All lettering shares one sheet, a row per sign.
const looks=[['#f3c417','#1c3f8f'],['#2f7fc0','#ffffff'],['#e8b51d','#3a2a1c'],['#eef1f2','#1f4c9a'],['#eef1f2','#1f4c9a'],['#cfdbe4','#a8202a']]
let sheet:T.MeshStandardMaterial|undefined
function lettering(){
  if(sheet)return sheet
  const c=document.createElement('canvas'),k=Math.min(1,device.textureSize/1024)
  c.width=1024*k;c.height=768*k
  const g=c.getContext('2d')!
  g.scale(k,k);g.textAlign='center';g.textBaseline='middle'
  for(const [i,text] of signs.entries()){
    const [ground,ink]=looks[i],y=i*128
    g.fillStyle=ground;g.fillRect(0,y,1024,128)
    if(i===1){g.fillStyle='#a4213d';g.beginPath();g.arc(80,y+64,38,0,7);g.fill();g.fillStyle='#e2bc61';g.fillRect(60,y+58,40,12)}
    if(i>2)for(let x=0;x<1024;x+=24){
      g.fillStyle=i===5?'#2f7d58':x%48?'#f0c419':'#2f6fc4'
      g.beginPath();g.moveTo(x,y+122);g.lineTo(x+12,y+110);g.lineTo(x+24,y+122);g.fill()
    }
    g.fillStyle=ink;g.font=(i===5?'bold 62px Georgia,serif':'bold 66px "Arial Narrow",Arial,sans-serif')
    g.fillText(text,i===1?552:512,y+62,i===1?860:970)
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  sheet=new T.MeshStandardMaterial({map,roughness:.85,side:T.DoubleSide})
  sheet.name='Fair signs'
  return sheet
}
const panels=signs.map((_,i)=>{
  const g=new T.PlaneGeometry(),uv=g.getAttribute('uv')
  for(let k=0;k<uv.count;k++)uv.setY(k,1-(i+1-uv.getY(k))/signs.length)
  return g
})

type Tools={w:World;s:Site;r:()=>number}
const bright=[0xf2c81e,0x2b66c8,0xc8342c,0xe58ab0,0x3f9a55,0xf4f1e8]
/** Enters the frame of a spot: x along the road, z towards it. */
function enter({w,s}:Tools,side:Side,along:number,out:number){
  const p=spot(side,along,out),y=w.ground(p.x,p.z)
  s.at(p.x,y,p.z,p.yaw)
  // Ground under a point of the frame, relative to its middle.
  return (x:number,z:number)=>w.ground(p.x+Math.cos(p.yaw)*x+Math.sin(p.yaw)*z,p.z-Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)-y
}
function balloons({s,r}:Tools,x:number,y:number,z:number,n:number,colours=bright){
  for(let i=0;i<n;i++){
    const a=i*2.4,d=.12+.05*i
    s.put(x+Math.cos(a)*d,y+.1*i,z+Math.sin(a)*d,.27,.33,.27,colours[Math.floor(r()*colours.length)],ball,shiny)
  }
}
function sunflower({s}:Tools,x:number,y:number,z:number,size=.34){
  for(let i=0;i<8;i++){const a=i*Math.PI/4;s.put(x+Math.cos(a)*size*.36,y+Math.sin(a)*size*.36,z,size*.34,size*.34,.03,0xf0b41c,ball)}
  s.put(x,y,z+.015,size*.5,size*.5,.05,0x3c2616,ball)
}

/** What lies on the counter. `y` is its top, `z` its middle. */
function spread(t:Tools,kind:Stall['goods'],w:number,y:number,z:number){
  const {s,r}=t,span=w-.4,x0=-span/2
  const each=(n:number,put:(x:number,i:number)=>void)=>{for(let i=0;i<n;i++)put(x0+span*(i+.5)/n,i)}
  if(kind==='bread'){
    each(6,(x,i)=>{for(const d of [-.17,.15])s.put(x,y+.07,z+d,.36,.17,.25,[0xb9762f,0xc98b42,0x9c5c26][(i+(d>0?1:0))%3],ball,undefined,r())})
    each(3,x=>s.put(x,y+.22,z-.1,.3,.2,.3,0xa9662b,ring,undefined,0,flat))
  }else if(kind==='honey')each(9,(x,i)=>{
    for(const d of [-.2,0,.2]){s.put(x,y+.08,z+d,.12,.16,.12,[0xd98a17,0xb5600f,0xe8b23a,0xa3261c][(i+(d>0?1:0))%4],round);s.put(x,y+.17,z+d,.125,.03,.125,0xe6d9b0,round)}
  })
  else if(kind==='crafts'){
    each(10,(x,i)=>s.put(x,y+.06,z+(r()-.5)*.4,.16,.1,.2,bright[i%6],undefined,undefined,r()*3))
    // Wreaths and ribbons on a rail over the table.
    s.put(0,y+.95,z-.25,span,.03,.03,0x8a6a48)
    each(7,(x,i)=>{s.put(x,y+.78,z-.23,.27,.27,.2,bright[(i+2)%6],ring);s.put(x+.05,y+.45,z-.23,.05,.5,.012,bright[i%6]);s.put(x-.05,y+.42,z-.23,.05,.55,.012,bright[(i+1)%6])})
  }else if(kind==='baskets')each(5,(x,i)=>{
    s.put(x,y+.13,z,.42,.25,.34,[0xa9743c,0xc1904f,0x8c5a2c][i%3],round);s.put(x,y+.28,z,.38,.42,.3,0x9b6733,ring)
  })
  else if(kind==='pottery')each(7,(x,i)=>{for(const d of [-.17,.17]){
    const h=.16+.16*r(),c=[0xb5683a,0xd9b98a,0x8f4a2a,0xe4d3b4][(i+(d>0?2:0))%4]
    s.put(x,y+h*.45,z+d,.2,h,.2,c,ball);s.put(x,y+h*.95,z+d,.12,.09,.12,c,round)
  }})
  else if(kind==='flowers')each(6,(x,i)=>{
    s.put(x,y+.12,z,.24,.26,.24,0x6b4a34,round);s.put(x,y+.36,z,.4,.3,.36,0x3f6b35,ball)
    for(let k=0;k<6;k++)s.put(x+Math.cos(k)*.14,y+.45+.05*(k%2),z+Math.sin(k)*.12,.13,.1,.13,bright[i%6],ball)
  })
  else if(kind==='fruit')each(5,(x,i)=>{
    const c=[0xb5302a,0xb9b63a,0xc8562c,0x7c9a35,0xd9822b][i]
    s.put(x,y+.06,z,span/5-.05,.12,.52,0xb08a58)
    for(let k=0;k<12;k++)s.put(x+(k%3-1)*.13,y+.15+.03*(k%2),z+(Math.floor(k/3)-1.5)*.12,.13,.12,.13,c+(k%2?0x080602:0),ball)
  })
  else if(kind==='meat')each(6,(x,i)=>{
    s.put(x,y+.03,z,.4,.04,.5,0xd8d8d4)
    if(i%2)for(const d of [.34,.2])s.put(x,y+.08,z,d,d,.3,0x8c4526,ring,undefined,0,flat)
    else for(let k=0;k<4;k++)s.put(x,y+.09,z+(k-1.5)*.11,.32,.09,.1,0x9b5230,ball)
  })
  else{
    // Straws of puffed corn, lollipops and gingerbread.
    for(let k=0;k<16;k++){const x=x0+.3+(k%4)*.05,a=(k-8)*.035;s.put(x+a*.8,y+.42,z+(Math.floor(k/4)-1.5)*.05,.05,.8,.05,0xe0b469,round,undefined,0,new T.Quaternion().setFromEuler(new T.Euler(0,0,-a)))}
    s.put(x0+.36,y+.14,z,.34,.28,.34,0xe8e4d8,round)
    each(8,(x,i)=>{if(i>1)for(const d of [-.15,.15])s.put(x,y+.04,z+d,.2,.06,.2,[0x8a5128,0xc93d4a,0xf0e6d6][(i+(d>0?1:0))%3],round)})
  }
}
const flat=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0))

function tent(t:Tools,stall:Stall,i:number){
  const {s,r}=t,{w,d,roof,stripe}=stall,floor=enter(t,stall.side,stall.s,stall.out),eave=2.15
  for(const u of [-1,1])for(const v of [-1,1]){
    const x=u*(w/2-.05),z=v*(d/2-.05),g=floor(x,z)
    s.put(x,(eave+g)/2,z,.045,eave-g,.045,0xc9ced1,round)
  }
  if(stripe!==undefined)for(let k=0;k<9;k++){
    // Striped awning: cloth in strips that rise to the back.
    const x=-w/2+(k+.5)*w/9
    s.put(x,eave+.28,0,w/9,.02,d*1.08,k%2?0xf1f0ea:stripe,undefined,cloth,0,new T.Quaternion().setFromEuler(new T.Euler(.24,0,0)))
    s.put(x,eave-.13,d/2,w/9,.28,.02,k%2?0xf1f0ea:stripe,undefined,cloth)
    s.put(x,eave/2,-d/2,w/9,eave,.02,k%2?0xf1f0ea:stripe,undefined,cloth)
  }else{
    s.put(0,eave,0,w+.06,1.25,d+.06,roof,whole,cloth)
    for(const v of [-1,1]){s.put(0,eave-.11,v*(d/2+.02),w+.06,.24,.015,roof,undefined,cloth);s.put(v*(w/2+.02),eave-.11,0,.015,.24,d+.06,roof,undefined,cloth)}
    if(i%3)s.put(0,eave/2,-d/2,w,eave,.02,roof,undefined,cloth)
  }
  // Trestle table under a long cloth, with an embroidered edge on some.
  const top=.82,z=counter.ahead,low=Math.min(floor(-1.2,z),floor(1.2,z)),linen=i%4===1?0xb32c30:i%4===2?0xd8cdb4:0xf1efe8
  s.put(0,(top+low)/2,z,w-.3,top-low,counter.depth,linen)
  if(i%2)for(const y of [.2,.26])s.put(0,y,z+counter.depth/2+.004,w-.3,.028,.008,linen===0xb32c30?0xf1efe8:0xb32c30)
  spread(t,stall.goods,w-.3,top,z)
  if(i%4===0)balloons(t,w/2-.1,eave-.1,d/2+.1,3)
  if(i%3===0)s.put(-w/2+.4,.2+floor(-1,-.6),-.7,.5,.4,.4,0xb8946a,undefined,undefined,r())
}

function cafe(t:Tools,{s:along,out,size,tints}:typeof cafes[number],i:number){
  const {s}=t,floor=enter(t,'river',along,out),eave=2.5,h=size/2
  for(const u of [-1,1])for(const v of [-1,1]){const g=floor(u*h,v*h);s.put(u*h,(eave+g)/2,v*h,.09,eave-g,.09,0xe4e6e4,round)}
  s.put(0,eave,0,size+.3,2.7,size+.3,tints[0],front,cloth);s.put(0,eave,0,size+.3,2.7,size+.3,tints[1],sides,cloth)
  for(const v of [-1,1]){s.put(0,eave-.17,v*(h+.15),size+.3,.36,.02,tints[1],undefined,cloth);s.put(v*(h+.15),eave-.17,0,.02,.36,size+.3,tints[0],undefined,cloth)}
  hoistFlag(s,0,eave+3.4,0,1.1,.7,i%2?stateFlag:'city',i)
  s.put(0,eave+2.9,0,.04,1.2,.04,0xd8dcdc,round)
  // Folding tables and benches of orange wood.
  for(const x of [-1.8,1.8])for(const z of [-1.3,1.3]){
    const g=floor(x,z)
    s.put(x,g+.74,z,2,.05,.62,0xc8742a)
    for(const e of [-1,1]){s.put(x,g+.45,z+e*.62,2,.045,.27,0xb8641f);s.put(x+e*.8,g+.37,z,.05,.72,.5,0x3c4a40);s.put(x+e*.8,g+.22,z,.05,.42,1.4,0x3c4a40)}
    for(let k=0;k<4;k++)s.put(x-.7+k*.45,g+.8,z+(k%2-.5)*.3,.18,.03,.18,0xf4f3ee,round)
  }
}

function grill(t:Tools,g:typeof grills[number]){
  const {s}=t
  enter(t,g.side,g.s,g.out)
  s.put(0,.78,0,1.5,.2,.42,0x33302e);s.put(0,.885,0,1.4,.02,.34,0xc2461a)
  for(const u of [-1,1])for(const v of [-1,1])s.put(u*.66,.35,v*.16,.035,.7,.035,0x2b2927)
  for(let k=0;k<9;k++){
    s.put(-.6+k*.15,.96,0,.014,.014,.8,0xb9bcbd)
    for(let q=0;q<4;q++)s.put(-.6+k*.15,.97,-.17+q*.11,.08,.075,.095,q%2?0x9c5530:0xb06a3a,ball)
  }
}

/** Painted columns of a whitewashed wall. */
function vines(t:Tools,x:number,y0:number,y1:number,z:number){
  for(let y=y0,i=0;y<y1;y+=.17,i++){
    t.s.put(x+(i%2?.06:-.06),y,z,.13,.09,.02,[0x3f8a45,0xe08a1e,0x3f8a45,0xc22f2f][i%4],ball)
  }
}
const towel=(s:Site,x:number,y:number,z:number)=>{
  s.put(x,y,z,.62,.5,.02,0xf3f0e8)
  for(const d of [-.2,-.13,.12])s.put(x,y+d,z+.012,.6,.045,.01,0xb3262e)
  for(let k=0;k<5;k++)s.put(x-.22+k*.11,y-.02,z+.012,.055,.055,.01,0xb3262e)
}
function wattle(s:Site,from:number,to:number,z:number,h:number){
  const n=Math.round((to-from)/.45)
  for(let i=0;i<=n;i++)s.put(from+(to-from)*i/n,h/2,z,.05,h+.12,.05,0x6d543c,round)
  for(let y=.06,k=0;y<h;y+=.075,k++)s.put((from+to)/2,y,z+(k%2?.025:-.025),to-from,.06,.05,k%3?0x7a6048:0x8c7054)
}
function stand(t:Tools,it:Stand){
  const {s,r}=t,floor=enter(t,'river',it.s,it.out),low=Math.min(floor(-it.half,-it.depth),floor(it.half,it.depth),0)-.1
  if(it.kind==='hut'){
    // Whitewashed hut with two serving windows under a thatched roof.
    const W=it.half*2,D=it.depth*2,h=2.3,z=D/2
    s.put(0,(h+low)/2,-D/2,W,h-low,.12,0xe9e6dc)
    for(const u of [-1,0,1])s.put(u*(W/2-.25),h/2,z-.06,u?.5:.75,h,.12,0xf1eee4)
    for(const u of [-1,1]){
      s.put(u*(W/2-.06),(h+low)/2,0,.12,h-low,D,0xe9e6dc)
      s.put(u*W/4,.45,z-.06,W/2,.9,.12,0xf1eee4);s.put(u*W/4,2.17,z-.06,W/2,.26,.12,0xf1eee4)
      const x=u*(W/4-.03)
      for(const y of [.95,2.05])s.put(x,y,z+.03,2.25,.08,.1,0x7a4426)
      for(const e of [-1,1]){s.put(x+e*1.1,1.5,z+.03,.08,1.15,.1,0x7a4426);towel(s,x+e*.65,.72,z+.08)}
      // Rings of dry bread over the counter, loaves on it.
      for(let k=0;k<9;k++)s.put(x-.9+k*.225,1.88-.05*Math.sin(k/8*Math.PI),z-.12,.2,.2,.18,0xb0702c,ring)
      for(let k=0;k<5;k++)s.put(x-.8+k*.4,1.08,z-.2,.34,.2,.26,0xb9762f,ball)
      vines(t,u*(W/2-.25),.35,2.1,z+.01)
      balloons(t,u*1.5,2.55,z+.35,2,[0xf6f4ee])
    }
    vines(t,0,.7,1.9,z+.01)
    s.put(0,1.2,0,W-.2,2.2,.04,0x2b211b)
    for(const v of [-1,1]){
      const q=new T.Quaternion().setFromEuler(new T.Euler(v*.62,0,0))
      for(let k=0;k<4;k++)s.put(0,2.42+k*.29,v*(z+.28-k*.41),W+.7-k*.05,.17,.62,[0xdcc7a0,0xe8d5b0,0xd2bc93,0xeedcb8][k],undefined,straw(),0,q)
    }
    s.put(0,3.5,0,W+.4,.2,.36,0xd0ba92,undefined,straw())
    // Loose ends hang over the eaves.
    for(let k=0;k<90;k++)s.put(-W/2-.3+(W+.6)*k/89,2.27-r()*.07,z+.55+r()*.05,.05,.16+.1*r(),.03,[0xd0b98f,0xb79e74,0xe2cda4][k%3],undefined,straw(),0,new T.Quaternion().setFromEuler(new T.Euler(.3,0,(r()-.5)*.4)))
    for(const x of [-W/2,0,W/2])sunflower(t,x,2.55,z+.62)
    wattle(s,-W/2,W/2,z+.2,.5)
    // Stork's nest on a pole beside the roof.
    s.put(W/2+.5,1.7,z-.4,.08,3.4,.08,0x9b3326,round);s.put(W/2+.5,3.5,z-.4,.9,.35,.9,0x8a6a3c,round)
    s.put(W/2+.5,4.05,z-.4,.6,.34,.3,0xf2f0ea,ball);s.put(W/2+.25,4.4,z-.4,.09,.5,.09,0xf2f0ea,round);s.put(W/2+.08,4.62,z-.4,.36,.05,.05,0xc8431f)
  }else if(it.kind==='round'){
    s.put(0,(1.9+low)/2,0,3.4,1.9-low,3.4,0xf0eee6,round);s.put(0,.15,0,3.46,.45,3.46,0x8d8880,round)
    s.put(0,2.75,0,4.7,1.9,4.7,0xffe0a0,thatch,straw());s.put(0,3.72,0,.3,.3,.3,0xa87b33,ball)
    s.put(-.55,1.2,1.62,.95,1,.12,0x2f62b8);s.put(-.55,1.22,1.69,.6,.68,.04,0xf6f5ef)
    s.put(.75,.95,1.52,.8,1.7,.1,0xeae6da,undefined,undefined,.5)
    vines(t,.18,.3,1.85,1.72);vines(t,-1.25,.4,1.8,1.2)
    s.put(-3.3,1.25,-1.2,2.8,1.05,.02,0xf0cd2e,undefined,cloth);s.put(-3.3,2.3,-1.2,2.8,1.05,.02,0x2f8fd0,undefined,cloth)
    wattle(s,-2.6,2.6,2.5,.7)
    for(const x of [-1.8,-.4,1.5])sunflower(t,x,.95+.2*r(),2.6,.5)
  }else if(it.kind==='harvest'){
    // Steps of pumpkins, melons and apples under the board of the district.
    const D=it.depth
    for(let k=0;k<4;k++){
      const y=.35+k*.38,z=.9-k*.5
      s.put(0,(y+low)/2,z,5.4,y-low,.5,0xeeece4)
      for(let i=0;i<13;i++){
        const x=-2.5+i*.415+(r()-.5)*.08,size=.2+.2*r()
        s.put(x,y+size*.36,z,size*1.2,size*.8,size*1.2,[0xd9812b,0x9fae9c,0x35602f,0xc8442c,0xe0b04a,0xb7763c][Math.floor(r()*6)],ball)
      }
    }
    for(let i=0;i<16;i++){const size=.36+.28*r();s.put(-2.8+i*.37,size*.36+floor(-2.8+i*.37,1.65),1.65+.3*(r()-.5),size,size*.76,size,[0xb8c0a8,0xd98b35,0xc9b184,0x8fa089][i%4],ball)}
    for(const [u,c] of [[-1,0xe9b92a],[1,0x8cc3dc]] as const){
      s.put(u*3.3,1.55,-D+.3,1.9,3.1,.08,c)
      s.put(u*3.3,.6,-D+.36,1.8,.9,.02,0x4d8f3a);s.put(u*3.3,1.3,-D+.36,.9,.7,.03,0xf4f1e6);s.put(u*3.3,1.95,-D+.36,1.2,.6,.03,0xb08433,whole)
      sunflower(t,u*3.8,1.1,-D+.4,.4)
      balloons(t,u*2.4,3.35,-D+.4,5,[0xf3cc22,0x2f7fd0])
    }
    s.put(0,2.75,-D+.35,4.7,1.15,1,0xffffff,panels[3],lettering())
    s.put(0,2.75,-D+.3,4.8,1.25,.06,0x2f62a8);for(const u of [-1,1])s.put(u*2.1,1.1,-D+.28,.08,2.3,.08,0x74604d)
  }else{
    // Open stage of Polohy with photographs on a painted wall.
    const D=it.depth,W=it.half*2
    s.put(0,(.45+low)/2,0,W,.45-low,D*2,0x4a4f55);s.put(0,.47,0,W-.1,.04,D*2-.1,0x7d6a55)
    s.put(0,2.2,-D+.25,W-.6,3.4,.08,0x3f7a4a)
    s.put(0,4.35,-D+.4,W+.2,1,1,0xffffff,panels[5],lettering());s.put(0,4.35,-D+.32,W+.3,1.1,.08,0xcfdbe4)
    for(const u of [-1,1])s.put(u*(W/2-.1),2.2,-D+.35,.14,4.2,.14,0xe3e6e6)
    for(let i=0;i<34;i++)sunflower(t,-W/2+.6+(i*.618%1)*(W-1.2),.8+(i*.37%1)*2.9,-D+.31,.34)
    const photo=[0x8fb6cf,0x5a6b52,0xc9b48a,0xa85a45,0x7d98a8,0xd6c9b0]
    for(let i=0;i<8;i++){
      const x=(i%4-1.5)*2.15,y=i<4?3.1:1.6
      s.put(x,y,-D+.36,1.75,1.15,.03,0xf3f2ee);s.put(x,y+.18,-D+.385,1.6,.62,.02,photo[i%6]);s.put(x,y-.3,-D+.385,1.6,.36,.02,photo[(i+3)%6])
    }
    s.put(0,2.45,-D+.42,2,.45,.02,0x2f7d3f,undefined,cloth);s.put(0,2,-D+.42,2,.45,.02,0xf2efe4,undefined,cloth);s.put(0,1.55,-D+.42,2,.45,.02,0xe58a22,undefined,cloth)
    for(const u of [-1,1]){s.put(u*(W/2-.7),1.2,D-.5,.75,1.5,.6,0x17181b);for(const y of [.85,1.45])s.put(u*(W/2-.7),y,D-.19,.5,.5,.04,0x2f3236,round,undefined,0,flat)}
    s.put(.6,1.2,D-.7,.03,1.5,.03,0x26282b,round)
  }
}

const sideways=new T.Quaternion().setFromEuler(new T.Euler(0,0,Math.PI/2)),downhill=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2+.5,0,0))
function castle(t:Tools){
  const {s}=t,{side,s:along,out,half}=slide
  enter(t,side,along,out)
  const yellow=0xf0c21d,red=0xc62e33,green=0x1f8f86,blue=0x2857a8
  const tube=(x:number,y:number,z:number,d:number,h:number,c:number)=>s.put(x,y,z,d,h,d,c,round,shiny)
  // Air-filled tubes: along the road, and down the slope of the chute.
  const beam=(x:number,y:number,z:number,d:number,l:number,c:number)=>s.put(x,y,z,d,l,d,c,round,shiny,0,sideways)
  const fall=(x:number,y:number,z:number,d:number,l:number,c:number)=>s.put(x,y,z,d,l,d,c,round,shiny,0,downhill)
  s.put(0,.25,0,half*2-.5,.45,5.6,blue,undefined,shiny)
  for(const v of [-1,1]){beam(0,.3,v*2.8,.62,half*2,blue);s.put(v*(half-.3),.3,0,.62,5.6,.62,blue,round,shiny,0,flat);for(const u of [-1,1])s.put(u*(half-.3),.3,v*2.8,.66,.62,.66,blue,ball,shiny)}
  for(let i=0;i<5;i++)fall(-.8+i*.7,1.42,.45,.74,5,green)
  for(const x of [-1.55,2.75])for(let i=0;i<3;i++){
    fall(x,1.65+i*.62,.4-i*.2,.72,4.9-i*.5,i%2?yellow:red)
    const e=2.45-i*.25;s.put(x,1.65+i*.62-e*Math.sin(.5),.4-i*.2+e*Math.cos(.5),.74,.74,.74,i%2?yellow:red,ball,shiny)
  }
  for(let i=0;i<5;i++)beam(-2.6,.75+.5*i,1.7-i*.8,.72,1.25,i%2?yellow:blue)
  for(let i=0;i<5;i++)beam(.6,1.2+i*.68,-2.5,.8,5.1,i%2?red:yellow)
  for(const u of [-1,1]){tube(.6+u*2.7,2.6,-2.4,.95,5,u>0?red:yellow);s.put(.6+u*2.7,5.4,-2.4,1.15,.9,1.15,blue,ball,shiny)}
  s.put(.6,4.7,-2.5,1.9,1.7,.8,yellow,ball,shiny)
  for(const u of [-1,1])s.put(.6+u*.34,4.85,-2.12,.24,.32,.12,0x1c1d20,ball,shiny)
  s.put(.6,4.42,-2.12,.62,.1,.1,0xb8242a,ball,shiny)
}

const ropeEnds=(w:World,side:Side,s:number,half:number)=>[-half,half].map(out=>{const p=spot(side,s,out);return {x:p.x,z:p.z,y:w.ground(p.x,p.z)}})
function across(t:Tools){
  const {w,s,r}=t
  for(const b of banners){
    const [a,c]=ropeEnds(w,b.side,b.s,b.wide/2),p=spot(b.side,b.s,0),base=Math.max(a.y,c.y)
    s.at(0,0,0)
    for(const q of [a,c]){s.bar(q.x,q.y,q.z,q.x,base+b.y+1.3,q.z,.11,0xb9bec0);s.put(q.x,q.y+.12,q.z,.6,.24,.6,0x8f8e89)}
    // Two sheets back to back read from both ends of the road.
    for(const turn of [0,Math.PI]){
      const yaw=Math.atan2(p.u,p.v)+turn
      s.at(p.x+Math.sin(yaw)*.02,base+b.y+.55,p.z+Math.cos(yaw)*.02,yaw)
      s.put(0,0,0,b.wide-.3,1.15,1,0xffffff,panels[b.text],lettering())
    }
  }
  for(const [n,along] of pennants.entries())for(const side of ['river','park'] as const){
    if(n%3===(side==='river'?1:2))continue
    const [a,c]=ropeEnds(w,side,along,5.4),top=Math.max(a.y,c.y)+4.6,steps=26,yaw=-Math.atan2(c.z-a.z,c.x-a.x)
    s.at(0,0,0)
    for(const q of [a,c])s.bar(q.x,q.y,q.z,q.x,top,q.z,.06,0x9aa0a2)
    for(let i=0;i<steps;i++){
      const at=(k:number)=>{const f=k/steps;return [a.x+(c.x-a.x)*f,top-2.6*f*(1-f),a.z+(c.z-a.z)*f] as const}
      const p=at(i),q=at(i+1)
      s.bar(...p,...q,.012,0xe8e6de)
      s.put((p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,.3,.36,1,bright[(i+n)%6],pennant,cloth,yaw+(r()-.5)*.5)
    }
  }
}

function gate({w,s}:Tools,g:typeof gates[number]){
  const p=spot(g.side,g.s,g.out)
  s.at(p.x,w.ground(p.x,p.z),p.z,Math.atan2(p.u,p.v))
  for(const y of [.18,1.05])s.put(0,y,0,1.6,.04,.04,0xb9bfc2)
  for(let i=0;i<=8;i++)s.put(-.8+i*.2,.6,0,.025,.9,.025,0xb9bfc2,round)
  for(const u of [-1,1])s.put(u*.6,.04,0,.05,.05,.6,0x9aa0a2)
  for(let i=0;i<6;i++)s.put(-.62+i*.25,.86,.03,.25,.16,.01,i%2?0xf2f1ec:0xc42a2a)
}

export function fair(w:World,s:Site,out:T.Group,side:Side){
  const t:Tools={w,s,r:random(side==='river'?2015:2016)}
  for(const [i,stall] of stalls.entries())if(stall.side===side)tent(t,stall,i)
  for(const g of gates)if(g.side===side)gate(t,g)
  for(const g of grills)if(g.side===side)grill(t,g)
  if(side==='park'){castle(t);across(t);return}
  for(const [i,c] of cafes.entries())cafe(t,c,i)
  for(const it of stands)stand(t,it)
  for(const b of boards){
    const floor=enter(t,b.side,b.s,b.out)
    s.put(0,2.55,0,3.1,1.05,.06,0x3a3c40);s.put(0,2.55,.04,3,.95,1,0xffffff,panels[b.text],lettering())
    for(const u of [-1,1])s.put(u*1.4,1.2,0,.07,2.6-floor(u*1.4,0),.07,0x3a3c40,round)
  }
  s.at(0,0,0)
  out.add(smoke(grills.map(g=>{const p=spot(g.side,g.s,g.out);return [p.x,w.ground(p.x,p.z)+1,p.z]})))
}
