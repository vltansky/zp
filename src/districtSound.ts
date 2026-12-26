import {bazaars,bazaarAt} from './bazaarGrounds.ts'
import {forebayWay,lockWay,spillwayWay} from './dniproHesPlan.ts'
import {inArea,nearest,type World} from './geography.ts'
import {key,size} from './grid.ts'
import {colour,filter,mode,shot,shotStride} from './soundField.ts'
import {rows,tone,streetClip,type Row,type Voice} from './soundScene.ts'
import {chatter,children,districtClips,vehicleClips,vendors} from './streetClips.ts'
import type {Point} from './types.ts'

type Random=()=>number
type Listener={x:number;z:number}
type Item={type:string;p:readonly [number,number]}
type Shore={x:number;z:number;d:number}
// Ponds and fountains stay out: only the Dnipro's own polygons are this big.
const riverArea=1e6,bankStep=10
// Nearest point of the Dnipro bank within about 90 m, from a one-time index.
function riverBank(world:World){
  const bins=new Map<number,number[]>(),reachBins=96
  for(const a of world.city.areas){
    if(a.type!=='water')continue
    let area=0
    for(let k=0;k<a.p.length;k++){const [x0,z0]=a.p[k],[x1,z1]=a.p[(k+1)%a.p.length];area+=x0*z1-x1*z0}
    if(Math.abs(area)/2<riverArea)continue
    for(const ring of [a.p,...a.holes??[]])for(let k=0;k<ring.length;k++){
      const [x0,z0]=ring[k],[x1,z1]=ring[(k+1)%ring.length],n=Math.ceil(Math.hypot(x1-x0,z1-z0)/bankStep)
      for(let i=0;i<n;i++){
        const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n,at=key(Math.floor(x/reachBins),Math.floor(z/reachBins))
        const bin=bins.get(at)
        if(bin)bin.push(x,z);else bins.set(at,[x,z])
      }
    }
  }
  const best={x:0,z:0,d:0}
  return (x:number,z:number):Shore|undefined=>{
    best.d=90
    const i=Math.floor(x/reachBins),j=Math.floor(z/reachBins)
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const bin=bins.get(key(a,b))
      if(bin)for(let k=0;k<bin.length;k+=2){
        const d=Math.hypot(bin[k]-x,bin[k+1]-z)
        if(d<best.d){best.d=d;best.x=bin[k];best.z=bin[k+1]}
      }
    }
    return best.d<90?best:undefined
  }
}

type Site='dam'|'mill'|'rail'|'shop'|'market'|'avenue'|'flat'|'yard'|'play'|'wood'|'grass'
type Source={p:Point;d:number}
const reach:Record<Site,number>={dam:125,mill:85,rail:125,shop:21,market:50,avenue:26,flat:25,yard:28,play:37,wood:39,grass:15}
const marketName=/ринок|рынок/i

// Only the nearest of each kind may contribute. Read neighbouring map
// cells as well as the listener's, including long walls and road segments.
function neighbourhood(world:World,{x,z}:Listener,items:readonly Item[]){
  const sites:Partial<Record<Site,Source>>={}
  const add=(site:Site,p:readonly [number,number])=>{
    const d=Math.hypot(x-p[0],z-p[1])
    if(d<(sites[site]?.d??reach[site]))sites[site]={p:[...p],d}
  }
  for(const b of bazaars)if(b.gate)add('market',b.gate.at)
  // The biggest market aisles stretch well beyond earshot of their gates.
  for(const [dx,dz] of [[6,4],[-4,-6],[0,0]])if(bazaarAt(x+dx,z+dz)){
    add('market',[x+dx,z+dz]);break
  }
  for(const o of items)if(o.type==='yard'||o.type==='flat')add(o.type,o.p)
  const i=Math.floor(x/size),j=Math.floor(z/size)
  for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
    const cell=world.cells.get(key(u,v))
    if(!cell)continue
    for(const {r,a,b} of cell.edges){
      if(r.id===spillwayWay||r.id===forebayWay||r.id===lockWay)add('dam',nearest(x,z,a,b))
      else if(r.type==='rail')add('rail',nearest(x,z,a,b))
      else if(r.name==='Соборний проспект')add('avenue',nearest(x,z,a,b))
    }
    for(const b of cell.walls){
      if(b.abandoned)continue
      const type=b.type==='industrial'||b.type==='manufacture'?'mill':
        b.type==='market'||marketName.test(b.name??'')?'market':b.shop||b.type==='retail'?'shop':undefined
      if(type)for(let k=0;k<b.p.length;k++)add(type,nearest(x,z,b.p[k],b.p[(k+1)%b.p.length]))
    }
    for(const o of cell.items)if(o.type==='shop')add(marketName.test(o.name??'')?'market':'shop',o.p)
    for(const o of cell.details)if(o.kind==='playground'||o.kind==='pitch')add('play',o.court?.point??o.p[0])
    for(const a of cell.areas){
      if(a.type==='pitch')add('play',a.p[0])
      if(a.type!=='wood'&&a.type!=='grass')continue
      // Probe the actual polygon, including its holes, so a forest extends
      // into the middle of Khortytsia, away from mapped individual trees.
      if(i!==u||j!==v)continue
      for(const [dx,dz] of [[8,4],[-5,-8],[0,0]]){
        if(!inArea(x+dx,z+dz,a))continue
        add(a.type,[x+dx,z+dz]);break
      }
    }
  }
  return sites
}

function strike([x,z]:Point,delay:number,level:number,f0:number,f1:number,length:number,attack=.008,tone=false){
  const a=new Float32Array(shotStride)
  a[shot.x]=x;a[shot.z]=z;a[shot.mode]=mode.world;a[shot.street]=1
  a[shot.kind]=tone?1:2;a[shot.delay]=delay;a[shot.level]=level
  a[shot.f0]=f0;a[shot.f1]=f1;a[shot.f2]=tone?f1*.985:f1
  a[shot.bend]=tone?attack*.6:length;a[shot.length]=length;a[shot.attack]=attack;a[shot.q]=tone?.5:.9
  return a
}

function shipHorn({p,d}:Source,ear:Listener,random:Random){
  const k=220/Math.max(.001,d)
  const far:Point=d<1?[p[0]+220,p[1]]:[p[0]+(p[0]-ear.x)*k,p[1]+(p[1]-ear.z)*k]
  const base=118+26*random(),length=3+random()
  return [[1,1],[1.5,.6],[2.01,.35]].map(([ratio,gain])=>strike(far,0,1.15*gain,base*ratio*.97,base*ratio,length,.9,true))
}

// Match what the market actually trades. At an untagged stall a shopper
// can ask a price, but will never be offered vegetables at a parts counter.
function marketCalls([x,z]:Point){
  const market=bazaarAt(x,z)??bazaars.find(b=>b.gate?.at[0]===x&&b.gate.at[1]===z)
  const trades=market?.trades
  if(trades?.some(([type])=>type==='produce'))return vendors.produce
  if(trades?.some(([type])=>type==='clothes'||type==='secondhand'))return vendors.clothes
  return vendors.all
}

// One struck bell. The hum outlasts the bright, slightly inharmonic attack.
// The 2015 clock also played a film song. Only the strike is represented here.
function hourBell([x,z]:Point,d:number){
  const level=.064*Math.min(1,(85-d)/30)
  const modes=[[216,.26,4.8],[431,1,3.9],[516,.35,2.6],[868,.29,1.8],[1320,.14,.68]] as const
  return rows(modes.map(([hz,amount,decay])=>
    tone(d/343,x,z,level*amount,hz,hz,hz,.01,decay,0,hz>800?.006:.016)))
}

// Timings are estimates of a summer weekday. Each layer has an independent
// clock. Leaving earshot cancels the pending turn, including when teleporting.
export function districtSound(world:World,random:Random){
  const clock=world.city.items.find(o=>o.type==='clock'&&o.name==='Годинник закоханих')?.p
  let lastMinute=-1
  const bank=riverBank(world),due=new Map<string,number>()
  let sites:ReturnType<typeof neighbourhood>={},cx=Infinity,cz=Infinity,quiet=0
  let freight:{p:Point;start:number;length:number}|undefined
  let callAt=0,lastLine:readonly number[]|undefined
  const previous=new Map<readonly number[],number>()
  function pick(clips:readonly number[]){
    const choices=clips.filter(i=>i!==previous.get(clips))
    const clip=choices.length?choices[Math.floor(random()*choices.length)]:clips[0]
    previous.set(clips,clip)
    return clip
  }
  function reset(){lastMinute=-1;cx=Infinity;quiet=0;freight=undefined;due.clear()}
  function tick(t:number,ear:Listener,items:readonly Item[],hour:number,rain:boolean,gust=.5){
    const {x,z}=ear,delta=Math.hypot(x-cx,z-cz)
    if(delta>125)reset()
    if(delta>=3){sites=neighbourhood(world,ear,items);cx=x;cz=z}
    const voices:Voice[]=[],events:Float32Array[]=[]
    // Follow the same minute grid as the hands. Never replay a missed hour
    // after a teleport, menu pause, or manual jump to a different time.
    const minute=Math.floor(hour*60+1e-8)%1440
    if(clock&&minute%60===0&&lastMinute===(minute+1439)%1440){
      const d=Math.hypot(clock[0]-x,clock[1]-z)
      if(d<85){events.push(hourBell(clock,d));quiet=t+2.4}
    }
    lastMinute=minute
    const busy=hour>=7&&hour<9||hour>=17&&hour<20,day=hour>=7&&hour<21
    function bed(layer:string,s:Source,level:number,row:Row){
      const [x,z]=s.p
      voices.push({key:'district:'+layer,layer,priority:level*Math.min(1,3/Math.max(1,s.d)),
        row:{x,z,mode:mode.world,level,colour:colour.pink,filter:filter.band,q:.65,noise:1,...row}})
    }
    function ready(id:string,s:Source|undefined,wait:number,spread:number,initial=wait*.45){
      if(!s){due.delete(id);return false}
      const at=due.get(id)
      if(at===undefined){due.set(id,t+initial+random()**2*spread*.6);return false}
      if(t<at||t<quiet)return false
      due.set(id,t+wait+spread*random()**2)
      quiet=t+.5+random()
      return true
    }
    const shore=bank(x,z),water:Source|undefined=shore&&{p:[shore.x,shore.z],d:shore.d}
    if(water){
      const fade=Math.min(1,(90-water.d)/30)
      // Let the deeper wash lead the breaking wave. Two periods keep the
      // crests uneven without consuming the random stream for distant calls.
      const swell=(lag:number)=>.5+.32*Math.sin((t-lag)*1.31)+.18*Math.sin((t-lag)*2.07)
      const crest=swell(.55)
      bed('river',water,.14*(.6+.6*gust)*fade*(.61+.56*crest),{freq:320+160*gust+260*crest})
      bed('reach',water,.022*Math.max(1,water.d/6)*fade*(.5+gust)*(.75+.4*swell(0)),{colour:colour.brown,filter:filter.low,freq:330})
    }
    if(ready('lap',water&&water.d<45?water:undefined,3.4,5,.4)&&water){
      const f=520+520*random()
      events.push(streetClip(water.p,pick(districtClips.wave),.83+.28*random(),.19+.13*gust),
        strike(water.p,.16,.1,f,f*.6,.6,.09))
    }
    if(ready('boat',water,100,200,95)&&water)events.push(...shipHorn(water,ear,random))
    const {dam,mill,wood,grass,rail,market,shop,flat,yard,play,avenue}=sites
    const leaves=grass??wood,entry=shop??flat
    if(dam){
      const level=.27*Math.max(1,dam.d/12)*(1-dam.d/125)
      bed('spillway',dam,level,{freq:240+gust*120,noise:1.4,tone:50,toneLevel:.13,harmonics:.4})
      // Spray blows in gusts above the steady low machinery at DniproHES.
      const spray=.82+.18*gust+.1*Math.sin(t*.77)+.06*Math.sin(t*1.94)
      bed('spray',dam,level*.45*spray,{freq:1400+gust*700,crackle:470*spray})
    }
    if(mill)bed('ventilation',mill,.15*Math.max(1,mill.d/12)*(1-mill.d/85),
      {freq:210+18*Math.sin(t*.29),tone:99.7,toneLevel:.18,harmonics:.33})
    if(ready('metal',hour>=6&&hour<22?mill:undefined,12,36)&&mill){
      const f=470+310*random()
      events.push(streetClip(mill.p,pick(districtClips.gate),.69,.38),strike(mill.p,.24,.054,f,f,1.1,.01,true))
    }
    // An unseen freight movement on mapped rail, with a long, distant swell.
    if(ready('freight',rail,100,165,18)&&rail)freight={p:rail.p,start:t,length:12+random()*14}
    if(freight){
      const u=(t-freight.start)/freight.length,p=freight.p,d=Math.hypot(p[0]-x,p[1]-z)
      if(u>=1||d>=125)freight=undefined
      else bed('freight',{p,d},.15*Math.sin(Math.PI*u)**2*Math.max(1,d/9)*(1-d/125),
        {freq:160,colour:colour.brown,clip:vehicleClips.tram,playback:.67-.09*u,motor:.72})
    }
    if(leaves)bed('rustle',leaves,gust*.09,{freq:1900+gust*1600,crackle:65})
    if(wood&&!rain&&hour>=10&&hour<20)bed('insects',wood,.028,{freq:5200,q:5,pulse:1.3,trill:37})
    if(ready('drum',!rain&&hour>=5&&hour<18?wood:undefined,18,46,2)&&wood){
      events.push(streetClip(wood.p,pick(districtClips.peck),.95+.12*random(),.25))
      if(random()<.42)events.push(streetClip(wood.p,pick(districtClips.peck),1,.2,1.6+random()))
    }
    if(ready('market',hour>=6&&hour<18?market:undefined,4,10,.6)&&market){
      events.push(streetClip(market.p,pick(chatter),.94+random()*.13,.21))
      if(t>=callAt){
        const lines=lastLine&&lastLine!==vendors.all?vendors.all:marketCalls(market.p)
        lastLine=lines
        events.push(streetClip(market.p,pick(lines),.97+.06*random(),.23,.28+random()*.67))
        callAt=t+14+random()**2*40
      }
      if(random()<.53)for(let i=0;i<3;i++)events.push(strike(market.p,i*.16,.06,4900,2400,.29,.055))
    }
    if(ready('entry',day?entry:undefined,busy?5:12,26)&&entry){
      const p=entry.p
      events.push(streetClip(p,pick(districtClips.door),.85+random()*.3,.37))
      if(busy||random()<.35)events.push(streetClip(p,pick(chatter),.98,.13,.42))
    }
    if(ready('gate',day?yard:undefined,18,49)&&yard){
      events.push(streetClip(yard.p,pick(districtClips.gate),.81+random()*.34,.22))
      if(!rain&&!busy&&random()<.4)for(let i=0;i<4;i++)events.push(strike(yard.p,1.9+i*.59,.14,3700,900,.27,.04))
    }
    const playing=!rain&&hour>=9&&hour<20?play:undefined
    if(ready('children',playing,6,16,1.3)&&playing)
      events.push(streetClip(playing.p,pick(children),.95+random()*.1,.15+random()*.06))
    if(ready('play',playing,9,24)&&playing){
      // A dribble runs down between catches. The final bounces arrive faster.
      let delay=0
      for(let i=0;i<4;i++){
        events.push(strike(playing.p,delay,.16*.8**i,330,130,.23),strike(playing.p,delay,.06*.8**i,164,98,.21,.01,true))
        delay+=(.46+random()*.1)*.8**i
      }
    }
    if(ready('walk',day&&!rain?avenue:undefined,busy?4:9,14)&&avenue){
      const pace=.33+random()*.17
      for(let i=0;i<5;i++)events.push(strike([avenue.p[0]+i*.5,avenue.p[1]+i*.4],pace*i,.1+.04*random(),820,275,.21))
    }
    return {voices,shots:events.length?new Float32Array(events.flatMap(a=>Array.from(a))):undefined}
  }
  return {tick,reset}
}
