import {localLamp} from '../lampGlow.ts'
import {festival} from './festival.ts'
import {atSleigh} from './gifts.ts'
import {photoSpot} from './photoSpot.ts'
import * as T from 'three'
import {random,type World} from '../geography.ts'
import {avenueLights} from './avenue.ts'
import {Bulbs,festive,tickBulbs} from './bulbs.ts'
import {district,fence,spot,wind} from './district.ts'
import {figure,snowman} from './figures.ts'
import {baubles,flake,Kit,pool,star} from './kit.ts'
import {sites as places,snowmen,type Site as Place} from './plan.ts'
import {board,shine} from './signs.ts'
import {spectators} from './spectators.ts'
import {festivalTree,launchStand} from './showPlan.ts'
import {girth,spruce,type Tree} from './spruce.ts'

// The city between the 19th of December 2015 and the old New Year.
// Sources and what is invented: docs/winter.md.

type Solid={x:number;z:number;r:number}
type Site={group:T.Group;x:number;z:number}

export function newYear(world:World,full:boolean){
  const group=new T.Group(),sites:Site[]=[],solids:Solid[]=[]
  group.name='New Year'
  const site=(place:Pick<Place,'name'|'at'>,build:(g:T.Group,kit:Kit,y:(dx:number,dz:number)=>number)=>void)=>{
    const {name,at:[x,z]}=place,g=new T.Group(),kit=new Kit()
    g.name=name
    g.position.set(x,0,z)
    build(g,kit,(dx,dz)=>world.height(x+dx,z+dz))
    group.add(g);sites.push({group:g,x,z})
  }
  const solid=(x:number,z:number,r:number)=>solids.push({x,z,r})
  // Площа Фестивальна: a live 24 m spruce from Berehomet, lit from 19 December.
  // It stood in the paving between the prospect and the fountain.
  site(festivalTree,(g,kit,y)=>{
    const [X,Z]=festivalTree.at,t:Tree={...festivalTree,glow:new T.Color(.28,.5,1)},base=y(0,0)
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
    const ring=festivalTree.out!,n=28
    for(let i=0;i<n;i++){
      const a=i/n*2*Math.PI,b=(i+1)/n*2*Math.PI,c=Math.cos(a)*ring,d=Math.sin(a)*ring,e=Math.cos(b)*ring,f=Math.sin(b)*ring
      const l=Math.hypot(e-c,f-d),yaw=-Math.atan2(f-d,e-c),h=y((c+e)/2,(d+f)/2)
      kit.box(.09,1.05,.09,0xdfe6ee,c,y(c,d)+.5,d)
      for(const v of [.35,.85])kit.box(l,.12,.04,0x2f6fae,(c+e)/2,h+v,(d+f)/2,yaw)
      bulbs.swag([c,y(c,d)+1.08,d],[e,y(e,f)+1.08,f],.16,.24,[festive.ice,festive.blue],.3)
    }
    const ornaments=Array.from({length:84},(_,i)=>{
      const [x,v,z]=spot(t,.06+.76*i/84,i*2.39996,1.01)
      return {at:[x,base+v,z],r:.19+.09*(1-i/84),colour:[0xd61521,0xffbd32,0xdbeeff][i%3]}
    })
    g.add(baubles(ornaments))
    // Hang scalloped lights from the fence posts, clear of the approach.
    for(let i=0;i<7;i++){
      const post=(j:number)=>{
        const a=j*Math.PI*2/7,c=Math.cos(a)*ring,d=Math.sin(a)*ring
        return [c,y(c,d)+3.4,d] as const
      }
      const [a,h,b]=post(i)
      kit.box(.085,3.4,.085,0x244778,a,h-1.7,b)
      const [u,v,w]=post(i+1)
      bulbs.swag([a,h,b],[u,v,w],.82,.15,[festive.gold,festive.white,festive.red],.42)
    }
    solid(X,Z,ring+.1)
    if(!full){
      g.add(kit.mesh('Festival square'),bulbs.points('Festival garlands'))
      return
    }
    // The stage stood beside the tree. Its size and place here are estimates.
    const sx=13.5,sz=11,yaw=Math.PI-.686,c=Math.cos(yaw),n2=Math.sin(yaw),floor=Math.max(y(sx,sz),y(sx+4,sz),y(sx-4,sz))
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
    for(const u of [-3.4,0,3.4]){const [a,b]=place(u,0);solid(X+a,Z+b,3.1)}
    g.add(kit.mesh('Festival square'),bulbs.points('Festival garlands'),
      pool(world,X,Z,17,shine([.16,.3,.95],[.7,.6,.42])))
  })

  if(full){
    // Площа Маяковського: a factory cone, put on top of the drained fountain.
    site(places[1],(g,kit,y)=>{
      const [X,Z]=places[1].at,t:Tree={...places[1],glow:new T.Color(.55,.5,.62)},base=y(0,0)+.35
      const crown=spruce(t)
      crown.position.y=base
      g.add(crown)
      // Strings hang straight down, in bands: white, red, green with gold, violet.
      const bulbs=new Bulbs(),r=random(415),violet=new T.Color(.42,.16,1)
      for(let s=.985;s>.02;s-=.24/t.h){
        const w=girth(t,s)+.1,n=Math.max(4,Math.round(2*Math.PI*w/.62)),white=Math.max(4,Math.round(n/9))
        for(let i=0;i<n;i++){
          const a=i/n*2*Math.PI,patch=.5+.5*Math.sin(a*5+s*31)
          const c=i%Math.round(n/white)===0?festive.white:s>.78?festive.white:s>.6?festive.red:s>.36?patch>.72?festive.gold:festive.green:violet
          bulbs.add(Math.cos(a)*w,base+t.h*s-.1*w,Math.sin(a)*w,c,.52,r(),.3)
        }
      }
      // Red and gold toys hang in level rows, as on the photographs by day.
      const balls=[]
      for(let k=0;k<17;k++){
        const s=.04+.9*k/17,n=Math.max(4,Math.round(2*Math.PI*girth(t,s)/1.35))
        for(let i=0;i<n;i++){const [x,v,z]=spot(t,s,(i+k%2/2)/n*2*Math.PI,1.01);balls.push({at:[x,base+v,z],r:.13,colour:(i+k)%2?0xb3121d:0xd9a21b})}
      }
      g.add(baubles(balls))
      for(const a of [0,Math.PI/2]){
        const top=new T.Mesh(star(.85,.16),new T.MeshBasicMaterial({color:new T.Color(2.6,2.6,3.1),side:T.DoubleSide}))
        top.position.y=base+t.h+.55;top.rotation.y=a
        g.add(top)
      }
      // A crowd barrier outside the boulders of the fountain.
      const ring=places[1].out!
      fence(kit,y,ring,36,{colour:0xaeb6bd,h:1.05,rails:[.2,1.02],pales:7,thin:.02})
      solid(X,Z,ring+.1)
      // Eight timber huts of the fair, beyond the round walk. Their row and
      // sizes are estimates.
      const wood=[0x7d6650,0x6f5a48,0x8a7259]
      const lit=new T.MeshBasicMaterial({color:new T.Color(1.5,.92,.42)})
      for(let i=0,j=0;i<8&&j<28;j++){
        const a=-.9+(j%2?1:-1)*Math.ceil(j/2)*.2,R=25.5,x=Math.cos(a)*R,z=Math.sin(a)*R,yaw=Math.PI/2-a+Math.PI,c=Math.cos(yaw),s=Math.sin(yaw),h=y(x,z)
        if(world.wall(X+x,Z+z,2)||world.wet(X+x,Z+z)||world.street(X+x,Z+z).d<3.4)continue
        i++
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
        solid(X+x,Z+z,1.75)
      }
      // Дід Мороз and Снігуронька wait by the barrier, facing the huts.
      for(const [a,robe,old] of [[-.95,0x9c1a22,true],[-.83,0x3d7fc4,false]] as const){
        const x=Math.cos(a)*13.4,z=Math.sin(a)*13.4,yaw=Math.PI/2-a
        figure(kit,x,y(x,z),z,yaw,robe,old)
        if(old)bulbs.add(x+Math.cos(yaw)*.47+Math.sin(yaw)*.22,y(x,z)+2,z-Math.sin(yaw)*.47+Math.cos(yaw)*.22,festive.ice,.6)
        solid(X+x,Z+z,.5)
      }
      g.add(kit.mesh('Mayakovskoho square'),bulbs.points('Fair garlands'),pool(world,X,Z,21,shine([.5,.25,1],[.9,.5,.35])))
    })

    for(const place of places.slice(2))site(place,(g,kit,y)=>{
      for(const [x,z,r] of district(place,g,kit,y,world))solid(place.at[0]+x,place.at[1]+z,r)
    })

    for(const {seed,yaw,...place} of snowmen)site(place,(g,kit,y)=>{
      snowman(kit,0,y(0,0),0,yaw,seed)
      solid(...place.at,.45)
      g.add(kit.mesh(place.name))
    })

  }

  let dressHosts:ReturnType<typeof photoSpot>|undefined
  site({name:'Новорічна фотозона',at:[...atSleigh(0,0)]},(g,_,y)=>{dressHosts=photoSpot(g,y(0,0),solid)})
  site({name:'Пульт салюту',at:[...launchStand]},(g,kit,y)=>{
    const base=y(0,0)
    const stand=new T.Group()
    stand.position.y=base
    stand.rotation.y=Math.atan2(launchStand[0]-festivalTree.at[0],launchStand[1]-festivalTree.at[1])
    kit.box(.7,.12,.55,0x273448,0,.06,0)
    kit.box(.14,1.15,.14,0x26374d,0,.64,0)
    kit.box(.78,.37,.29,0x305071,0,1.15,0,0,-.3)
    kit.box(.07,.4,.06,0x26374d,0,1.46,-.035)
    const panel=new T.Mesh(new T.PlaneGeometry(.69,.34),new T.MeshBasicMaterial({map:board(['САЛЮТ'],'#fff6d6','#162e4d')}))
    panel.position.set(0,1.62,.02)
    stand.add(panel,kit.mesh('Пульт салюту'))
    const button=new T.Mesh(new T.CylinderGeometry(.115,.14,.065,24),new T.MeshStandardMaterial({
      color:0xf5b54a,emissive:0xea730d,emissiveIntensity:.8,roughness:.36
    }))
    button.position.set(0,1.35,.03)
    stand.add(button)
    g.add(stand)
    solid(...launchStand,.4)
  })

  const booth=[-3.5,3.5].map(u=>{
    const [x,z]=atSleigh(u,2.8)
    return localLamp(x,world.height(x,z)+3.2,z)
  })
  const lit:T.Vector3[]=[]
  const lights=full?avenueLights(world):undefined
  if(lights)group.add(lights.group)
  group.updateMatrixWorld(true)
  for(const {group:g} of sites){
    g.traverse(o=>{o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false})
  }
  return {group,spectators,festival,
    lamps(street:T.Vector3[],eye:T.Vector3){
      if(eye.distanceToSquared(booth[0])>48**2)return street
      lit.length=0
      for(const lamp of street)lit.push(lamp)
      lit.push(...booth)
      return lit
    },
    solid:(x:number,z:number,r:number)=>solids.some(s=>Math.abs(s.x-x)<s.r+r&&Math.abs(s.z-z)<s.r+r&&Math.hypot(s.x-x,s.z-z)<s.r+r),
    frame(seconds:number,eye:{x:number;z:number},heads:readonly number[]){
      if(Math.hypot(eye.x-booth[0].x,eye.z-booth[0].z)<85)dressHosts?.(seconds)
      tickBulbs(seconds)
      for(const s of sites)s.group.visible=Math.hypot(s.x-eye.x,s.z-eye.z)<620
      lights?.frame(heads,eye)
    }}
}
