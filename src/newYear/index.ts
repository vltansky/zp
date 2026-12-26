import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random,type World} from '../geography.ts'
import {lightBlend,nightPower} from '../lampGlow.ts'
import {avenueLights} from './avenue.ts'
import {Bulbs,festive,tickBulbs} from './bulbs.ts'
import {baubles,flake,Kit,pool,star} from './kit.ts'
import {sites as places,type Site as Place} from './plan.ts'
import {girth,spruce,type Tree} from './spruce.ts'

// The city between the 19th of December 2015 and the old New Year.
// Sources and what is invented: docs/winter.md.

type Solid={x:number;z:number;r:number}
type Site={group:T.Group;x:number;z:number}

const board=(lines:string[],ink:string,ground:string)=>{
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1024)
  c.width=1024*scale;c.height=512*scale
  const g=c.getContext('2d')!
  g.scale(scale,scale)
  g.fillStyle=ground;g.fillRect(0,0,1024,512)
  const r=random(31)
  for(let i=0;i<150;i++){
    g.globalAlpha=.25+.6*r()
    g.fillStyle='#fff';g.beginPath();g.arc(r()*1024,r()*512,1+r()*4.5,0,7);g.fill()
  }
  g.globalAlpha=1
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=ink
  g.shadowColor='#6fb6ff';g.shadowBlur=26
  for(const [i,line] of lines.entries()){
    g.font=`bold ${i===lines.length-1?170:112}px Georgia,"Times New Roman",serif`
    g.fillText(line,512,512*(i+1)/(lines.length+1)+(i?10:-6),960)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

const shine=(tint:readonly [number,number,number],speck:readonly [number,number,number])=>new T.ShaderMaterial({
  transparent:true,depthWrite:false,...lightBlend,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  uniforms:{nightPower,tint:{value:new T.Vector3(...tint)},speck:{value:new T.Vector3(...speck)}},
  vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float nightPower;uniform vec3 tint,speck;varying vec2 st;
    void main(){
      float r=length(st);
      if(r>1.)discard;
      float a=atan(st.y,st.x),mixed=.5+.5*sin(a*7.+3.*sin(r*9.));
      gl_FragColor=vec4(mix(tint,speck,mixed*.6)*pow(1.-r,2.2)*nightPower*.55,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})

export function newYear(world:World){
  const group=new T.Group(),sites:Site[]=[],solids:Solid[]=[]
  group.name='New Year'
  const site=(place:Place,build:(g:T.Group,kit:Kit,y:(dx:number,dz:number)=>number)=>void)=>{
    const {name,at:[x,z]}=place,g=new T.Group(),kit=new Kit()
    g.name=name
    g.position.set(x,0,z)
    build(g,kit,(dx,dz)=>world.height(x+dx,z+dz))
    group.add(g);sites.push({group:g,x,z})
  }
  const solid=(x:number,z:number,r:number)=>solids.push({x,z,r})
  // Garlands wind down the crown; bulbs sit just outside the needles.
  const wind=(bulbs:Bulbs,t:Tree,y:number,strands:{colour:T.Color[];turns:number;from:number;wide:number}[],gap:number)=>{
    for(const [k,{colour,turns,from,wide}] of strands.entries()){
      let a=from,s=.98,i=0
      while(s>.05){
        const r=girth(t,s)*1.0+.08
        bulbs.add(Math.cos(a)*r,y+t.h*s-.12*r,Math.sin(a)*r,colour[i%colour.length],wide,(i*.21+k*.3)%1,.45)
        const da=gap/Math.max(r,.35)
        a+=da;s-=da/(2*Math.PI*turns);i++
      }
    }
  }
  const spot=(t:Tree,s:number,a:number,out=1.02)=>{const r=girth(t,s)*out;return [Math.cos(a)*r,t.h*s-.1*r,Math.sin(a)*r] as const}

  // Площа Фестивальна: a live 24 m spruce from Berehomet, lit from 19 December.
  site(places[0],(g,kit,y)=>{
    const t:Tree={...places[0],glow:new T.Color(.28,.5,1)},base=y(0,0)
    const crown=spruce(t)
    crown.position.y=base
    g.add(crown)
    const bulbs=new Bulbs()
    wind(bulbs,t,base,[{colour:[festive.blue,festive.ice],turns:11,from:0,wide:.62},{colour:[festive.white],turns:9,from:2.1,wide:.58},{colour:[festive.blue],turns:10,from:4.2,wide:.6}],.42)
    // White snowflakes as in the photograph of that December.
    const flakes=new T.InstancedMesh(flake(.62,.07),new T.MeshBasicMaterial({color:new T.Color(1.9,2.3,3),side:T.DoubleSide}),46)
    const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3()
    for(let i=0;i<46;i++){
      const h=.07+.86*(i/46)**1.15,a=i*2.39996,[x,v,z]=spot(t,h,a,1.07),k=1.25-.65*h
      flakes.setMatrixAt(i,m.compose(p.set(x,base+v,z),q.setFromAxisAngle(up,Math.PI/2-a),s.set(k,k,k)))
    }
    flakes.computeBoundingSphere();flakes.name='Snowflakes'
    g.add(flakes)
    for(const a of [0,Math.PI/2]){
      const top=new T.Mesh(flake(1.25,.12),flakes.material)
      top.position.y=base+t.h+.7;top.rotation.y=a+.6
      g.add(top)
    }
    // A low board fence with garlands keeps the crowd off the boughs.
    const ring=7.6,n=28
    for(let i=0;i<n;i++){
      const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,c=Math.cos(a)*ring,d=Math.sin(a)*ring,e=Math.cos(b)*ring,f=Math.sin(b)*ring
      const l=Math.hypot(e-c,f-d),yaw=-Math.atan2(f-d,e-c),h=y((c+e)/2,(d+f)/2)
      kit.box(.09,1.05,.09,0xdfe6ee,c,y(c,d)+.5,d)
      for(const v of [.35,.85])kit.box(l,.12,.04,0x2f6fae,(c+e)/2,h+v,(d+f)/2,yaw)
      bulbs.swag([c,y(c,d)+1.08,d],[e,y(e,f)+1.08,f],.16,.24,[festive.ice,festive.blue],.3)
    }
    solid(2243,1229,ring+.1)
    // The stage stood beside the tree. Its size and place here are estimates.
    const sx=-15,sz=-5,yaw=.89+Math.PI,c=Math.cos(yaw),n2=Math.sin(yaw),floor=Math.max(y(sx,sz),y(sx+4,sz),y(sx-4,sz))
    const place=(u:number,v:number)=>[sx+c*u+n2*v,sz-n2*u+c*v] as const
    const put=(w:number,h:number,d:number,colour:number,u:number,v:number,e:number)=>{const [a,b]=place(u,e);kit.box(w,h,d,colour,a,floor+v,b,yaw)}
    put(10,1.4,6,0x2a3442,0,.35,0);put(10.2,.1,6.2,0x6b5a49,0,1.08,0)
    for(const u of [-5,5])for(const e of [-2.9,2.9])put(.28,6,.28,0x9aa3ad,u,4,e)
    put(10.4,.3,.3,0x9aa3ad,0,6.9,2.9);put(10.4,.3,.3,0x9aa3ad,0,6.9,-2.9)
    for(const u of [-5,5])put(.3,.3,6,0x9aa3ad,u,6.9,0)
    put(10,5.2,.14,0x1b2430,0,3.9,-2.85)
    const screen=new T.Mesh(new T.PlaneGeometry(9.6,4.8),new T.MeshBasicMaterial({map:board(['З Новим роком,','Запоріжжя!','2016'],'#ffffff','#12316e'),color:new T.Color(1.25,1.25,1.25)}))
    const [bx,bz]=place(0,-2.72)
    screen.position.set(bx,floor+3.9,bz);screen.rotation.y=yaw
    screen.name='Stage screen'
    g.add(screen)
    for(const e of [-2.9,2.9]){
      const a=place(-5,e),b=place(5,e)
      bulbs.swag([a[0],floor+6.7,a[1]],[b[0],floor+6.7,b[1]],.5,.25,[festive.white,festive.red,festive.white,festive.blue],.4)
    }
    for(const u of [-3.4,0,3.4]){const [a,b]=place(u,0);solid(2243+a,1229+b,3.1)}
    g.add(kit.mesh('Festival square'),bulbs.points('Festival garlands'),
      pool(world,2243,1229,17,shine([.16,.3,.95],[.7,.6,.42])))
  })

  // Площа Маяковського: the city's own tree stood here for the first time.
  site(places[1],(g,kit,y)=>{
    const t:Tree={...places[1],glow:new T.Color(1,.62,.22)},base=y(0,0)
    const crown=spruce(t)
    crown.position.y=base
    g.add(crown)
    const bulbs=new Bulbs(),r=random(415)
    wind(bulbs,t,base,[{colour:[festive.white,festive.gold],turns:12,from:0,wide:.5},{colour:[festive.red,festive.green,festive.blue,festive.gold],turns:9,from:3,wide:.5}],.36)
    const balls=Array.from({length:230},(_,i)=>{
      const h=.03+.9*(i/230)**1.25,[x,v,z]=spot(t,h,i*2.39996,1.0)
      return {at:[x,base+v,z],r:(.13+.1*r())*(1.15-.5*h),colour:[0xb3121d,0x1c4fb8,0xd9a21b][i%3]}
    })
    g.add(baubles(balls))
    const gold=new T.MeshBasicMaterial({color:new T.Color(2.4,1.5,.45),side:T.DoubleSide})
    const stars=new T.InstancedMesh(star(.36,.08),gold,34),m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),p=new T.Vector3(),one=new T.Vector3(1,1,1)
    for(let i=0;i<34;i++){
      const a=i*2.39996+1,[x,v,z]=spot(t,.05+.8*i/34,a,1.07)
      stars.setMatrixAt(i,m.compose(p.set(x,base+v,z),q.setFromAxisAngle(up,Math.PI/2-a),one))
    }
    stars.computeBoundingSphere();stars.name='Stars'
    g.add(stars)
    for(const a of [0,Math.PI/2]){
      const top=new T.Mesh(star(.85,.16),new T.MeshBasicMaterial({color:new T.Color(3.4,.5,.3),side:T.DoubleSide}))
      top.position.y=base+t.h+.55;top.rotation.y=a
      g.add(top)
    }
    // The low mesh fence of the photographs.
    const ring=5.6,n=26
    for(let i=0;i<n;i++){
      const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,c=Math.cos(a)*ring,d=Math.sin(a)*ring,e=Math.cos(b)*ring,f=Math.sin(b)*ring
      const l=Math.hypot(e-c,f-d),yaw=-Math.atan2(f-d,e-c),h=y((c+e)/2,(d+f)/2)
      kit.box(.05,.95,.05,0xe8ebee,c,y(c,d)+.47,d)
      for(const v of [.2,.4,.6,.8])kit.box(l,.022,.022,0xe8ebee,(c+e)/2,h+v,(d+f)/2,yaw)
      for(let k=1;k<6;k++)kit.box(.018,.7,.018,0xe8ebee,c+(e-c)*k/6,h+.5,d+(f-d)*k/6)
    }
    solid(1443,447,ring+.1)
    // Eight timber huts of the fair. Their row and sizes are estimates.
    const wood=[0x7d6650,0x6f5a48,0x8a7259]
    const lit=new T.MeshBasicMaterial({color:new T.Color(1.5,.92,.42)})
    for(let i=0;i<8;i++){
      const a=.69+(i-3.5)*.44+(i>3?.35:-.35),R=16.5,x=Math.cos(a)*R,z=Math.sin(a)*R,yaw=Math.PI/2-a+Math.PI,c=Math.cos(yaw),s=Math.sin(yaw),h=y(x,z)
      if(world.wall(1443+x,447+z,2)||world.wet(1443+x,447+z))continue
      const put=(w:number,v:number,d:number,colour:number,u:number,e:number,f:number,roll=0)=>kit.box(w,v,d,colour,x+c*u+s*f,h+e,z-s*u+c*f,yaw,0,roll)
      const tint=wood[i%3]
      put(3,.95,2.2,tint,0,.47,0);put(3,2.4,.1,tint,0,1.2,-1.05)
      for(const u of [-1.45,1.45])put(.1,2.4,2.2,tint,u,1.2,0)
      put(3,.42,.1,tint,0,2.19,1.05);put(3.3,.08,.5,0xa89274,0,1,1.2)
      for(const q of [-1,1])put(1.95,.09,2.9,0x584838,q*.84,2.83,0,-q*.52)
      // Battens over the board joints, and a band of fir along the eaves.
      for(let k=0;k<11;k++)put(.045,2.36,.03,0x54463a,-1.5+k*.3,1.2,-1.11)
      for(const u of [-1.51,1.51])for(let k=0;k<8;k++)put(.03,2.36,.045,0x54463a,u,1.2,-1.05+k*.3)
      put(3.36,.2,.16,0x24402c,0,2.36,1.3);put(3.36,.16,.12,0x24402c,0,2.36,-1.3)
      const inside=new T.Mesh(new T.PlaneGeometry(2.8,1.24),lit)
      inside.position.set(x-s*.96,h+1.58,z-c*.96);inside.rotation.y=yaw;inside.name='Hut lamp'
      g.add(inside)
      // Things to buy: knitted, painted, poured.
      for(let k=0;k<9;k++)put(.2,.16+.16*r(),.18,[0xb3121d,0xf0e6d4,0x2f5a3c,0x1c4fb8,0xd9a21b][Math.floor(r()*5)],-1.2+k*.3,1.14,1.02)
      const left=[x-c*1.62+s*1.35,h+2.45,z+s*1.62+c*1.35],right=[x+c*1.62+s*1.35,h+2.45,z-s*1.62+c*1.35],peak=[x+s*1.45,h+3.3,z+c*1.45]
      bulbs.swag(left,peak,.02,.22,[festive.gold,festive.red],.32);bulbs.swag(peak,right,.02,.22,[festive.gold,festive.green],.32)
      bulbs.swag([x-c*1.62-s*1.38,h+2.4,z+s*1.62-c*1.38],[x+c*1.62-s*1.38,h+2.4,z-s*1.62-c*1.38],.1,.22,[festive.gold,festive.white],.3)
      bulbs.add(x-s*.2,h+2.1,z-c*.2,festive.white,2.6)
      solid(1443+x,447+z,1.75)
    }
    // Дід Мороз and Снігуронька wait by the tree, facing the walk.
    figure(kit,6.6,y(6.6,2.6),2.6,1.35,0x9c1a22,true)
    figure(kit,7.2,y(7.2,1.1),1.1,1.35,0x3d7fc4,false)
    const staff=1.35
    bulbs.add(6.6+Math.cos(staff)*.47+Math.sin(staff)*.22,y(6.6,2.6)+2,2.6-Math.sin(staff)*.47+Math.cos(staff)*.22,festive.ice,.6)
    solid(1449.6,449.6,.5);solid(1450.2,448.1,.45)
    g.add(kit.mesh('Mayakovskoho square'),bulbs.points('Fair garlands'),pool(world,1443,447,15,shine([1,.5,.14],[.95,.2,.12])))
  })

  // Neighbourhood trees, snowmen and presents. Invented, one per lively spot.
  for(const place of places.slice(2))site(place,(g,kit,y)=>{
    const {name,at:[x,z],h,seed}=place
    const t:Tree={...place,glow:new T.Color(.95,.55,.24)},base=y(0,0),r=random(seed)
    const crown=spruce(t)
    crown.position.y=base
    g.add(crown)
    const bulbs=new Bulbs()
    wind(bulbs,t,base,[{colour:[festive.white],turns:9,from:0,wide:.44},{colour:[festive.red,festive.gold,festive.green,festive.blue],turns:8,from:3,wide:.46}],.3)
    g.add(baubles(Array.from({length:70},(_,i)=>{
      const s=.09+.82*(i/70)**1.2,[bx,v,bz]=spot(t,s,i*2.39996,.98)
      return {at:[bx,base+v,bz],r:(.08+.05*r())*(1.2-.5*s),colour:[0xb3121d,0xd9a21b,0xd8dde4][i%3]}
    })))
    for(const a of [0,Math.PI/2]){
      const top=new T.Mesh(star(h*.05,h*.011),new T.MeshBasicMaterial({color:new T.Color(3,1.7,.5),side:T.DoubleSide}))
      top.position.y=base+h+h*.03;top.rotation.y=a+seed
      g.add(top)
    }
    for(let i=0;i<9;i++){
      const a=i*2.39996,d=t.r*(.55+.45*r()),s=.26+.3*r(),px=Math.cos(a)*d,pz=Math.sin(a)*d,v=y(px,pz)
      const c=[0xa3131c,0x1c4fb8,0x2c7a45,0xd9a21b,0xe9edf2][i%5],yaw=r()*3
      kit.box(s,s*.8,s,c,px,v+s*.4,pz,yaw);kit.box(s*1.02,s*.82,s*.16,0xf4e4b0,px,v+s*.4,pz,yaw);kit.box(s*.16,s*.82,s*1.02,0xf4e4b0,px,v+s*.4,pz,yaw)
    }
    const a=seed*1.3,mx=Math.cos(a)*(t.r+1.7),mz=Math.sin(a)*(t.r+1.7)
    snowman(kit,mx,y(mx,mz),mz,Math.PI/2-a,seed)
    solid(x,z,t.r*.8);solid(x+mx,z+mz,.45)
    g.add(kit.mesh(name),bulbs.points('Garland'),pool(world,x,z,t.r*3.2,shine([1,.55,.2],[.9,.25,.14])))
  })

  const lights=avenueLights(world)
  group.add(lights.group)
  group.updateMatrixWorld(true)
  for(const {group:g} of sites){
    g.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
  }
  return {group,
    solid:(x:number,z:number,r:number)=>solids.some(s=>Math.abs(s.x-x)<s.r+r&&Math.abs(s.z-z)<s.r+r&&Math.hypot(s.x-x,s.z-z)<s.r+r),
    frame(seconds:number,eye:{x:number;z:number},heads:readonly number[]){
      tickBulbs(seconds)
      for(const s of sites)s.group.visible=Math.hypot(s.x-eye.x,s.z-eye.z)<620
      lights.frame(heads,eye)
    }}
}

function snowman(kit:Kit,x:number,y:number,z:number,yaw:number,seed:number){
  const s=Math.sin(yaw),c=Math.cos(yaw),white=0xf2f5fa,r=random(seed+90)
  kit.ball(.42,white,x,y+.34,z,.92).ball(.31,white,x,y+.9,z,.94).ball(.21,white,x,y+1.32,z)
  kit.put(new T.ConeGeometry(.035,.26,8),0xe0701c,x+s*.31,y+1.31,z+c*.31,yaw,Math.PI/2)
  for(const q of [-1,1]){
    kit.ball(.024,0x15161a,x+s*.18+c*q*.075,y+1.39,z+c*.18-s*q*.075)
    kit.rod(.012,.02,.6,0x4a3626,x+c*q*.5,y+1.05,z-s*q*.5,yaw,0,-q*1.05,5)
  }
  for(let i=0;i<3;i++)kit.ball(.026,0x15161a,x+s*(.29-.02*i),y+.76+i*.12,z+c*(.29-.02*i))
  const scarf=[0xa3131c,0x1c4fb8,0xd9a21b][Math.floor(r()*3)]
  kit.put(new T.TorusGeometry(.2,.045,8,20),scarf,x,y+1.14,z,0,Math.PI/2)
  kit.box(.09,.32,.05,scarf,x+s*.28+c*.08,y+1,z+c*.28-s*.08,yaw,-.15)
  // A bucket for a hat, as in every yard.
  kit.rod(.13,.17,.24,0x5d7f96,x,y+1.57,z,yaw,.12,.08,14)
}

/** Дід Мороз in a long red coat with a staff, or Снігуронька in blue with a plait. */
function figure(kit:Kit,x:number,y:number,z:number,yaw:number,robe:number,old:boolean){
  const s=Math.sin(yaw),c=Math.cos(yaw),k=old?1:.9,fur=0xf3f5f8,skin=0xe2b295
  // u to the figure's left, v up, w forward.
  const at=(u:number,v:number,w:number)=>[x+(c*u+s*w)*k,y+v*k,z+(c*w-s*u)*k] as const
  const rod=(a:number,b:number,h:number,colour:number,u:number,v:number,w:number,pitch=0,roll=0)=>kit.rod(a*k,b*k,h*k,colour,...at(u,v,w),yaw,pitch,roll,16)
  const ball=(r:number,colour:number,u:number,v:number,w:number,flat=1)=>kit.ball(r*k,colour,...at(u,v,w),flat)
  rod(.27,.43,.86,robe,0,.45,0);rod(.24,.27,.46,robe,0,1.1,0);ball(.245,robe,0,1.33,0,.62)
  rod(.445,.445,.13,fur,0,.07,0);rod(.275,.285,.07,old?0xd9b04a:fur,0,.9,0);rod(.15,.2,.09,fur,0,1.46,0)
  for(const v of [.25,.5,.75])kit.box(.075*k,.27*k,.05*k,fur,...at(0,v,.42-.17*v),yaw,-.19)
  ball(.135,skin,0,1.62,.01,1.12);ball(.03,0xd68a72,0,1.61,.145)
  for(const q of [-1,1]){
    ball(.017,0x20242c,q*.05,1.655,.125);ball(.034,0xd98f7c,q*.075,1.59,.105,.7)
    rod(.065,.095,.5,robe,q*.33,1.16,.07,-.3,q*.42)
    rod(.09,.09,.08,fur,q*.43,.95,.14,-.3,q*.42);ball(.07,old?0xf6f8fb:0xe9edf2,q*.46,.88,.17)
  }
  // Hat with a fur band.
  rod(.09,.155,.2,robe,0,1.83,0);ball(.095,robe,0,1.93,0,.6);rod(.17,.17,.09,fur,0,1.745,0);ball(.05,fur,0,2.0,0)
  if(old){
    ball(.13,0xf6f8fb,0,1.5,.085,.8);ball(.11,0xf6f8fb,0,1.37,.12,1.1);ball(.075,0xf6f8fb,0,1.23,.15,1.4)
    for(const q of [-1,1])ball(.045,0xf6f8fb,q*.04,1.565,.14,.55)
    rod(.02,.02,2,0xd9b04a,.47,1,.22)
  }else for(let i=0;i<6;i++)ball(.045-.004*i,0xc9a45e,.13,1.5-i*.075,.13+.018*i)
}
