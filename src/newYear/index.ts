import {market,marketSites} from './market.ts'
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
import {celebrationYear,festivalTree,launchStand} from './showPlan.ts'
import {girth,spruce,type Tree} from './spruce.ts'

// The city between the 19th of December 2015 and the old New Year.
// Sources and what is invented: docs/winter.md.

type Solid={x:number;z:number;r:number}
type Site={group:T.Group;x:number;z:number}

export function newYear(world:World,full:boolean){
  const group=new T.Group(),sites:Site[]=[],solids:Solid[]=[]
  group.name='New Year'
  let marketDetail:T.Group|undefined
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
    wind(bulbs,t,base,[{colour:[festive.blue,festive.ice],turns:11,from:0,wide:.43},{colour:[festive.white],turns:9,from:2.1,wide:.38},{colour:[festive.blue],turns:10,from:4.2,wide:.4}],.42)
    // White snowflakes as in the photograph of that December.
    const flakes=new T.InstancedMesh(flake(.53,.034),new T.MeshBasicMaterial({color:new T.Color(1.15,1.5,2.1),side:T.DoubleSide}),46)
    const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3()
    for(let i=0;i<46;i++){
      const h=.07+.86*(i/46)**1.15,a=i*2.39996,[x,v,z]=spot(t,h,a,1.07),k=(1.15-.55*h)*(.95+.14*Math.sin(i*13))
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
      const ground=y(c,d)
      kit.box(.105,1.08,.105,0xdfe6ee,c,ground+.52,d,yaw)
      kit.box(.15,.05,.15,0x1d4d70,c,ground+1.065,d,yaw)
      kit.rod(.024,.095,.086,0xdfe6ee,c,ground+1.125,d,yaw,0,0,4)
      for(const v of [.35,.85])kit.box(l,.12,.04,0x2f6fae,(c+e)/2,h+v,(d+f)/2,yaw)
      bulbs.swag([c,y(c,d)+1.08,d],[e,y(e,f)+1.08,f],.16,.24,[festive.ice,festive.blue],.3)
    }
    const ornaments=Array.from({length:84},(_,i)=>{
      const a=i*2.39996+.13*Math.cos(i*7),level=.065+.76*(i+.46*Math.sin(i*3))/84
      const [x,v,z]=spot(t,level,a,1.025)
      return {at:[x,base+v,z],r:(.17+.08*(1-i/84))*(1+.15*Math.sin(i*13)),colour:[0xd61521,0xffbd32,0xdbeeff][i%3]}
    })
    g.add(baubles(ornaments))
    // The caps hang from short wires, smaller warm pin lights nestle in
    // the gaps between the cool spiral strings.
    const scatter=random(177)
    for(const {at:[x,y,z],r} of ornaments){
      kit.rod(.004,.004,.22,0x595339,x,y+r*1.22+.11,z,0,0,0,4)
    }
    for(let i=0;i<360;i++){
      const [x,v,z]=spot(t,.07+.9*scatter()**1.5,scatter()*2*Math.PI,.94+scatter()*.09)
      bulbs.add(x,base+v,z,i%3?festive.gold:festive.white,.19+.14*scatter(),scatter(),.25)
    }
    // Hang scalloped lights from the fence posts, clear of the approach.
    for(let i=0;i<7;i++){
      const post=(j:number)=>{
        const a=j*Math.PI*2/7,c=Math.cos(a)*ring,d=Math.sin(a)*ring
        return [c,y(c,d)+3.4,d] as const
      }
      const [a,h,b]=post(i)
      kit.box(.085,3.4,.085,0x244778,a,h-1.7,b)
      const [u,v,w]=post(i+1)
      const wire=Array.from({length:11},(_,j)=>{
        const f=j/10
        return new T.Vector3(a+(u-a)*f,h+(v-h)*f-3.28*f*(1-f)+.035,b+(w-b)*f)
      })
      kit.put(new T.TubeGeometry(new T.CatmullRomCurve3(wire),20,.012,4),0x203035,0,0,0)
      kit.rod(.055,.066,.13,0xc6974d,a,h,b)
      bulbs.swag([a,h,b],[u,v,w],.82,.15,[festive.gold,festive.white,festive.red],.26)
    }
    solid(X,Z,ring+.1)
    if(!full){
      g.add(kit.mesh('Festival square'),bulbs.points('Festival garlands'))
      return
    }
    // The stage stood beside the tree. Its size and place here are estimates.
    const sx=13.5,sz=11,yaw=Math.PI-.686,c=Math.cos(yaw),n2=Math.sin(yaw),floor=Math.max(y(sx,sz),y(sx+4,sz),y(sx-4,sz))
    const place=(u:number,v:number)=>[sx+c*u+n2*v,sz-n2*u+c*v] as const
    const put=(w:number,h:number,d:number,colour:number,u:number,v:number,e:number,roll=0)=>{const [a,b]=place(u,e);kit.box(w,h,d,colour,a,floor+v,b,yaw,0,roll)}
    put(10,1.4,6,0x2a3442,0,.35,0);put(10.2,.1,6.2,0x6b5a49,0,1.08,0)
    // Aluminium box truss, with cross bracing and a shallow weather canopy.
    const alloy=0xabb6c2
    for(const side of [-1,1]){
      const u=side*5
      for(const edge of [-1,1]){
        const v=edge*2.9
        for(const dx of [-.14,.14])for(const dz of [-.14,.14])put(.055,5.92,.055,alloy,u+dx,4.06,v+dz)
        for(let i=0;i<14;i++)put(.035,.5,.035,alloy,u,1.32+i*.405,v+edge*.14,i%2?.6:-.6)
        put(.46,.16,.46,0x343f49,u,1.19,v)
        put(.41,.4,.41,alloy,u,6.91,v)
      }
      for(const v of [6.72,7.05]){
        put(10,.055,.055,alloy,0,v,side*2.9)
        put(.055,.055,5.8,alloy,u,v,0)
      }
      for(let i=0;i<24;i++)put(.035,.53,.035,alloy,-4.79+i*10/24,6.885,side*2.9,i%2?.91:-.91)
      // Flown speaker array and front wash lights.
      for(let i=0;i<4;i++){
        put(.68,.34,.53,0x10161b,side*4.39,6.49-.35*i,2.53)
        put(.61,.278,.02,0x36404a,side*4.39,6.49-.35*i,2.81)
      }
      for(let i=1;i<=3;i++){
        const x=side*(i*1.22-.56),[u,w]=place(x,2.8)
        put(.065,.28,.065,alloy,x,6.63,2.78)
        put(.27,.25,.34,0x232732,x,6.46,2.78)
        bulbs.add(u+n2*.19,floor+6.46,w+c*.19,i===2?festive.ice:festive.gold,.79)
      }
      for(let i=0;i<3;i++)put(1.03,.18,.65,0x323640,side*3.44,1.21+i*.18,2.55-i*.08)
    }
    put(10.63,.12,6.36,0x303747,0,7.14,0)
    for(let i=0;i<20;i++)put(.485,1.05,.045,i%2?0x273447:0x212a39,-4.75+.5*i,.54,3.012)
    for(let i=0;i<8;i++)put(.12,4.98,.08,0x46515b,-4.55+1.3*i,3.91,-2.96)
    put(10,5.2,.14,0x1b2430,0,3.9,-2.85)
    const screen=new T.Mesh(new T.PlaneGeometry(9.6,4.8),new T.MeshBasicMaterial({map:board(['З Новим роком,','Запоріжжя!',String(celebrationYear)],'#ffffff','#12316e'),color:new T.Color(1.25,1.25,1.25)}))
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
      const huts=marketSites(world,X,Z)
      marketDetail=market(g,kit,bulbs,huts,y)
      for(const {x,z} of huts)solid(X+x,Z+z,1.75)
      // Saint Nicholas faces the market stalls.
      {
        const a=-.95,x=Math.cos(a)*13.4,z=Math.sin(a)*13.4,yaw=Math.PI/2-a
        figure(kit,x,y(x,z),z,yaw)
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

  let dressHost:ReturnType<typeof photoSpot>|undefined
  site({name:'Новорічна фотозона',at:[...atSleigh(0,0)]},(g,_,y)=>{dressHost=photoSpot(g,y(0,0),solid)})
  site({name:'Пульт салюту',at:[...launchStand]},(g,kit,y)=>{
    const base=y(0,0)
    const stand=new T.Group()
    stand.position.y=base
    stand.rotation.y=Math.atan2(launchStand[0]-festivalTree.at[0],launchStand[1]-festivalTree.at[1])
    const steel=0x667586,navy=0x10304a,brass=0xe3aa4b
    kit.box(.7,.12,.55,steel,0,.06,0)
    kit.box(.36,.14,.32,navy,0,.17,0)
    kit.box(.2,1.05,.18,steel,0,.65,0)
    kit.box(.15,.95,.02,navy,0,.63,.095)
    kit.box(.78,.32,.48,navy,0,1.12,0)
    kit.box(.81,.055,.51,steel,0,1.28,0)
    kit.box(.07,.42,.06,steel,0,1.45,-.18)
    kit.box(.75,.4,.045,brass,0,1.64,-.125)
    kit.box(.725,.375,.045,navy,0,1.64,-.117)
    kit.rod(.14,.15,.042,brass,0,1.324,.04,0,0,0,28)
    kit.rod(.116,.128,.025,0x242a32,0,1.353,.04,0,0,0,28)
    kit.box(.69,.225,.022,steel,0,1.12,.245)
    kit.box(.65,.192,.02,0x162331,0,1.12,.26)
    for(const side of [-1,1]){
      for(const y of [1.05,1.19])kit.rod(.012,.012,.024,brass,side*.3,y,.275,0,Math.PI/2,0,6)
      for(let i=0;i<6;i++)kit.box(.012,.115,.014,steel,side*(.17+.019*i),1.12,.27)
      for(const z of [-.14,.17])kit.rod(.016,.016,.012,brass,side*.35,1.309,z,0,0,0,6)
    }
    const indicators=new Bulbs()
    for(let i=0;i<5;i++){
      kit.box(.035,.054,.016,steel,(i-2)*.052,1.12,.273)
      indicators.add((i-2)*.052,1.12,.287,i===4?festive.gold:festive.green,.087)
    }
    stand.add(indicators.points('Console indicators'))
    const panel=new T.Mesh(new T.PlaneGeometry(.69,.34),new T.MeshBasicMaterial({map:board(['САЛЮТ'],'#fff6d6','#162e4d')}))
    panel.position.set(0,1.64,-.09)
    stand.add(panel,kit.mesh('Пульт салюту'))
    const button=new T.Mesh(new T.CylinderGeometry(.091,.108,.06,28),new T.MeshStandardMaterial({
      color:0xf5b54a,emissive:0xea730d,emissiveIntensity:1.5,roughness:.36
    }))
    button.position.set(0,1.39,.04)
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
      if(Math.hypot(eye.x-booth[0].x,eye.z-booth[0].z)<85)dressHost?.(seconds)
      if(marketDetail)marketDetail.visible=Math.hypot(eye.x-places[1].at[0],eye.z-places[1].at[1])<105
      tickBulbs(seconds)
      for(const s of sites)s.group.visible=Math.hypot(s.x-eye.x,s.z-eye.z)<620
      lights?.frame(heads,eye)
    }}
}
