import {GaragePins} from './garagePins.ts'
import {MapLabels,type LabelStyle} from './mapLabels.ts'
import {fireworkPlace} from './newYear/fireworkPlace.ts'
import {tr} from './i18n.ts'
import {shape} from './controlIcons.ts'
import {activities,activityList,nearbyActivities,yardActivities,type Activity} from './activities.ts'
import {MiniLayer} from './miniLayer.ts'
import {CityLayer} from './cityLayer.ts'
import {device} from './deviceProfile.ts'
import {roadBlocks} from './streetFittings.ts'
import {kioskPlans} from './kioskPlans.ts'
import {town} from './towns.ts'
import type {walkGuide} from './polyakWalk.ts'
import {MapPeople,type MapPerson,type MapSpot} from './mapPeople.ts'
import {atlasPois,destinations,drawPois} from './atlasPois.ts'
import summer from '../assets/satellite.jpg'
import type {Point,Place,City} from './types.ts'
import {isRail,isDrive,distance,clamp,type World} from './geography.ts'
import type {Player} from './motion.ts'
const TAU=Math.PI*2
// Amber and mint belong to places with a story, pale blue to stops and boats.
const doingTone='#cdb6ff'
const draw=(g:CanvasRenderingContext2D,p:Point[],closed=false)=>{
  g.moveTo(...p[0]);for(let j=1;j<p.length;j++)g.lineTo(...p[j]);if(closed)g.closePath()
}
// Every cell the picture touches, so its edges hold the same streets as its middle.
function nearbyStreets(world:World,x:number,z:number,across:number,down:number):Streets{
  const roads=new Set<City['roads'][number]>(),areas=new Set<City['areas'][number]>()
  const buildings=new Set<City['buildings'][number]>(),walks=new Set<{p:Point;to?:Point}>()
  const step=(half:number)=>{const n=Math.ceil(half/64);return Array.from({length:2*n+1},(_,i)=>(i-n)*half/n)}
  for(const dx of step(across))for(const dz of step(down)){
    const cell=world.near(x+dx,z+dz)
    for(const r of cell.roads)roads.add(r)
    for(const a of cell.areas)areas.add(a)
    for(const b of cell.walls)buildings.add(b)
    for(const w of cell.walks)walks.add(w)
  }
  return {roads,areas,buildings,walks}
}
type Streets={roads:Iterable<City['roads'][number]>;areas:Iterable<City['areas'][number]>;buildings:Iterable<City['buildings'][number]>;walks:Iterable<{p:Point;to?:Point}>}
type Size={width:number;height:number}
type MiniDraw={at:number;x:number;z:number;heading:number;goalX:number;goalZ:number;guide:Atlas['guide'];width:number;height:number}
// Someone or something on the map that is worth the trip. Without a `note` it is
// a person with a task. `reach`: metres from which it waits at the minimap's rim.
export interface Caller{who:string;p:Point;note?:string;tone?:string;reach?:number;picked?:()=>void}
export interface Sight extends Place{icon:string;seen:boolean}
const craftMark:LabelStyle={font:'bold 9px Arial',size:9,fill:'#112521'}
const miniFirework:LabelStyle={font:'bold 13px system-ui',size:13,fill:'#ffd279'}
const mapFirework:LabelStyle={font:'bold 21px system-ui',size:21,fill:'#ffd279'}
const miniCaller:LabelStyle={font:'bold 10px Arial',size:10,fill:'#112521'}
const mapCaller:LabelStyle={font:'bold 12px Arial',size:12,fill:'#112521'}
const names=(size:number)=>{
  const style=(fill:string):LabelStyle=>({font:`600 ${size}px system-ui`,size,fill,stroke:'#152321'})
  return {seen:style('#9df5cc'),fresh:style('#ffc24d'),doing:style(doingTone)}
}
const miniNames=names(10),mapNames=names(12)
export class Atlas{
  readonly garages=new GaragePins()
  private readonly streets:MiniLayer
  readonly cityGround:CityLayer
  private cone?:CanvasGradient
  private pois?:ReturnType<typeof atlasPois>
  private zoomTools:HTMLElement|null
  private miniSize?:Size
  private mapSize?:Size
  private miniDraw?:MiniDraw
  city:City
  news?: (g:CanvasRenderingContext2D,zoom:number)=>void
  map:HTMLCanvasElement
  mini:HTMLCanvasElement
  player:Player
  games?:{readonly list:readonly Place[];play:(id:string)=>void}
  private gameLayer=false
  private category?:readonly Place[]
  get destinations():readonly Place[]{return this.category??this.city.places}
  group(name:string){
    const {x,z,world}=this.player
    this.gameLayer=name==='games'
    this.category=this.gameLayer?this.games?.list:name==='main'?undefined:name==='finds'?this.sights?.()??[]:name==='activities'?activityList(world,[x,z]):
      destinations(this.pois??=atlasPois(world),name)
    this.exploring=name==='finds'
    this.doing=name==='activities'
  }
  selection:Place
  private readonly stalls:Point[][]
  private pin?:Point
  walk?:Point[]
  // Boats and helicopters the player can take.
  craft?:()=>readonly {kind:string;x:number;z:number}[]
  // People with a task for the player, and games that start at a place.
  callers?:()=>readonly Caller[]
  // What the whole city is called to right now: one marker, or a dot for each thing to collect.
  rally?:()=>{title:string;joined:boolean;mark?:Point;dots:readonly Point[];open:()=>void}|undefined
  // Everyone else in the shared city.
  people?:()=>readonly MapPerson[]
  /** Whose voice is heard now, by peer. */
  readonly talking=new Set<string>()
  /** What starts soon somewhere in the city, see discover/happening.ts. */
  events?:()=>readonly {icon:string;p:Point}[]
  // Places with a story. Every map shows them all, been there or not.
  sights?:()=>readonly Sight[]
  private exploring=false
  // Things to do: the category alone, what the last full map drew, and the minimap's pair.
  private doing=false
  private offered:readonly Activity[]=[]
  private nearby?:{x:number;z:number;list:readonly Activity[]}
  private readonly badges=new Map<string,Path2D>()
  private readonly sprites=new MapLabels()
  private marks?:MapPeople
  timed?:import('./routeClock.ts').RouteClock
  // A driving route follows the streets and is drawn as a solid line.
  guide?:ReturnType<typeof walkGuide>&{road?:true}
  get goal(){return this.pin}
  set goal(point:Point|undefined){
    // A new map pin, teleport or cancellation retires the previous itinerary.
    this.pin=point
    this.timed=undefined
    this.walk=this.guide=undefined
  }
  guideWalk(path:Point[]){
    this.goal=path.at(-1)
    this.walk=path
  }
  /** The «Люди» tab: people and busy spots, without the marks of places. */
  company=false
  spots:readonly MapSpot[]=[]
  satellite=false
  image=new Image()
  zoom=1
  cx=0;cz=0
  constructor(city:City,player:Player){
    this.stalls=[...kioskPlans(player.world.cells.values()).values()]
    this.image.src=summer
    this.city=city;this.player=player
    this.selection=city.places[0]
    this.map=document.querySelector('#atlas')!
    this.mini=document.querySelector('#mini')!
    this.zoomTools=document.querySelector('#zoom')
    this.streets=new MiniLayer(document.createElement('canvas'),(g,{world,k},{x,z,across,down})=>{
      g.fillStyle='#222d2b';g.fillRect(x-across,z-down,across*2,down*2)
      this.ground(g,x,z,k,Math.hypot(across,down),nearbyStreets(world,x,z,across,down),true)
    })
    this.cityGround=new CityLayer((g,{x,z,k},area)=>{
      const {roads,areas,buildings,bounds:[l,t,r,b]}=this.city,layer=this.cityGround
      if(this.satellite&&this.image.naturalWidth>0){
        g.drawImage(this.image,l,t,r-l,b-t);g.globalAlpha=.23
      }
      this.ground(g,x,z,k,Math.hypot(area.right-x,area.bottom-z),{roads:layer.within(roads,area),areas:layer.within(areas,area),
        buildings:k>.085?layer.within(buildings,area):[],walks:k>.4?[...player.world.walkPlans.values()].flat():[]},false)
      g.globalAlpha=1
    },()=>{if(this.map.clientWidth)this.render()})
    // Cache CSS canvas dimensions via ResizeObserver + resize so render() never forces layout reflows.
    this.refreshSize()
    if(typeof ResizeObserver==='function'){
      const observer=new ResizeObserver(entries=>{
        for(const entry of entries){
          const size={width:Math.round(entry.contentRect.width),height:Math.round(entry.contentRect.height)}
          if(entry.target===this.mini)this.miniSize=size
          else if(entry.target===this.map)this.mapSize=size
        }
      })
      observer.observe(this.mini)
      observer.observe(this.map)
    }
    if(typeof window!=='undefined')window.addEventListener('resize',()=>this.refreshSize())
    this.fit()
  }
  refreshSize(mini?:boolean){
    if(mini!==false&&this.mini)this.miniSize={width:this.mini.clientWidth,height:this.mini.clientHeight}
    if(mini!==true&&this.map)this.mapSize={width:this.map.clientWidth,height:this.map.clientHeight}
  }
  private size(mini:boolean):Size{
    const canvas=mini?this.mini:this.map
    let cached=mini?this.miniSize:this.mapSize
    if(!cached||!cached.width||!cached.height){
      cached={width:canvas.clientWidth,height:canvas.clientHeight}
      if(mini)this.miniSize=cached
      else this.mapSize=cached
    }
    return cached
  }
  fit(){
    this.refreshSize(false)
    const {width,height}=this.size(false)
    let [l,t,r,b]=this.city.bounds
    if(!this.news&&this.company)[l,t,r,b]=this.peopleBounds()
    if(!this.news&&(this.exploring||this.doing||this.gameLayer)){
      // All of them at once rather than the whole countryside.
      const all=(this.doing?activities():this.destinations).map(d=>d.p),edge=300
      if(all.length){
        l=Math.min(...all.map(p=>p[0]))-edge;r=Math.max(...all.map(p=>p[0]))+edge
        t=Math.min(...all.map(p=>p[1]))-edge;b=Math.max(...all.map(p=>p[1]))+edge
      }
    }
    this.cx=(l+r)/2;this.cz=(t+b)/2
    // Keep the crowds and the names under them clear of the buttons above and below.
    if(this.company&&!this.news){this.zoom=Math.min(width/(r-l),(height-144)/(b-t),.25);this.cz+=8/this.zoom;return}
    const compactNews=this.news&&height<400
    this.zoom=Math.min(width/(r-l),height/(b-t))*(compactNews ? .72 : .96)
    // Leave the southern clusters above the phone's zoom controls.
    if(compactNews)this.cz+=12/this.zoom
  }
  // Where most people are. A few far travellers must not shrink the city for everyone.
  private peopleBounds():[number,number,number,number]{
    const me=this.player,all=[...this.people?.()??[],me],edge=300
    const span=(list:number[],own:number)=>{
      const sorted=list.sort((a,b)=>a-b),cut=Math.floor(sorted.length*.07)
      return [Math.min(sorted[cut],own)-edge,Math.max(sorted[sorted.length-1-cut],own)+edge]
    }
    const [l,r]=span(all.map(p=>p.x),me.x),[t,b]=span(all.map(p=>p.z),me.z)
    return [l,t,r,b]
  }
  // Everything that stays in place: water, parks, houses, streets and kiosks.
  private ground(g:CanvasRenderingContext2D,cx:number,cz:number,k:number,radius:number,streets:Streets,mini:boolean){
    g.lineCap='round';g.lineJoin='round'
    for(const a of streets.areas){
      if(!['water','wood','park','grass','parking'].includes(a.type))continue
      g.beginPath();draw(g,a.p,true);a.holes?.forEach(h=>draw(g,h,true))
      g.fillStyle=a.type==='water'?'#284d5b':a.type==='parking'?'#36403f':'#2e4839';g.fill('evenodd')
    }
    if(k>.085){
      g.fillStyle=mini?'#626c67':'#47524f'
      // One outline of the whole city takes seconds to fill, small groups take milliseconds.
      let group=0
      g.beginPath()
      for(const b of streets.buildings){
        if(Math.abs(b.p[0][0]-cx)>radius+160||Math.abs(b.p[0][1]-cz)>radius+160)continue
        draw(g,b.p,true)
        if(++group%20===0){g.fill();g.beginPath()}
      }
      g.fill()
    }
    if(k>.4){
      g.beginPath()
      for(const {p,to} of streets.walks){
        if(!to||Math.abs(p[0]-cx)>radius+16||Math.abs(p[1]-cz)>radius+16)continue
        g.moveTo(...p);g.lineTo(...to)
      }
      g.lineWidth=Math.max(.45/k,1.72);g.strokeStyle='#4e6056';g.stroke()
    }
    for(const r of streets.roads){
      const car=isDrive(r)
      if(!car&&k<.13||r.w<4.4&&k<.053)continue
      g.beginPath();draw(g,r.p)
      g.strokeStyle=isRail(r)?'#927c64':!car?'#4e6056':r.w<5?'#727c75':r.w<7?'#a1a59a':'#ded9c8'
      g.lineWidth=Math.max((car?.72:.45)/k,r.w*.87);g.stroke()
    }
    if(k>.4){
      g.beginPath()
      for(const p of this.stalls){
        if(Math.abs(p[0][0]-cx)<=radius+8&&Math.abs(p[0][1]-cz)<=radius+8)draw(g,p,true)
      }
      g.fillStyle='#d6aa72';g.fill()
    }
  }
  render(mini=false){
    const canvas=mini?this.mini:this.map
    const {width,height}=this.size(mini)
    if(!width||!height)return
    const {x,z,yaw,view,world}=this.player
    // Throttle mobile minimap redraws to <=20 Hz unless movement, heading, route, or size changed.
    if(mini&&device.mobile){
      const now=performance.now(),heading=yaw+view
      const goalX=this.goal?.[0]??NaN,goalZ=this.goal?.[1]??NaN
      const prev=this.miniDraw
      if(prev&&now-prev.at<50&&prev.width===width&&prev.height===height&&
        Object.is(goalX,prev.goalX)&&Object.is(goalZ,prev.goalZ)&&this.guide===prev.guide&&
        Math.hypot(x-prev.x,z-prev.z)<=1.5&&
        Math.abs(Math.atan2(Math.sin(heading-prev.heading),Math.cos(heading-prev.heading)))<=.08)return
      this.miniDraw={at:now,x,z,heading,goalX,goalZ,guide:this.guide,width,height}
    }
    const ratio=Math.min(mini&&device.mobile?1.5:2,devicePixelRatio||1)
    // Setting the size drops the canvas memory, even to the same value.
    const wide=Math.floor(width*ratio),high=Math.floor(height*ratio)
    if(canvas.width!==wide)canvas.width=wide
    if(canvas.height!==high)canvas.height=high
    const g=canvas.getContext('2d')!
    const cx=mini?x:this.cx,cz=mini?z:this.cz,k=mini?width/228:this.zoom
    const radius=Math.hypot(width,height)*.5/k
    const blocks=mini||k>.4?roadBlocks(world):[]
    g.setTransform(1,0,0,1,0,0)
    if(mini)this.streets.draw(g,{world,x,z,width,height,k,ratio})
    else{
      // Where a stretched picture ends, the plain ground goes on.
      g.fillStyle='#222d2b';g.fillRect(0,0,wide,high)
      this.cityGround.draw(g,{x:cx,z:cz,k,width,height,ratio,look:String(this.satellite&&this.image.naturalWidth>0)})
    }
    g.scale(ratio,ratio)
    g.translate(width/2,height/2);g.scale(k,k);g.translate(-cx,-cz)
    g.lineCap='round';g.lineJoin='round'
    if(this.goal){
      g.beginPath()
      if(this.guide)draw(g,[[x,z],...this.guide.path])
      else{g.moveTo(x,z);g.lineTo(...this.goal)}
      if(this.guide?.road){
        g.lineWidth=6/k;g.strokeStyle='#162b23';g.stroke()
        g.lineWidth=3.5/k;g.strokeStyle='#f5c775';g.stroke()
      }else{g.lineWidth=2/k;g.strokeStyle='#f5c775';g.setLineDash([4/k,4/k]);g.stroke();g.setLineDash([])}
      g.fillStyle='#ffcd7e';g.beginPath();g.arc(...this.goal,5/k,0,TAU);g.fill()
    }
    if(!mini&&!this.news){
      g.fillStyle='#9cbab3';g.font='600 '+11/k+'px system-ui';g.textAlign='center'
      if(!town)for(const [name,px,pz] of [[tr('ХОРТИЦЯ'),-2380,2010],[tr('ДНІПРО'),-580,2450],[tr('ЗАПОРІЖЖЯ'),2740,-810]] as const)g.fillText(name,px,pz)
      // The expanded atlas owns these labels. Build them only on a zoomed-in
      // map so minimap frames and opening the overview do no extra indexing.
      this.offered=this.offers(width,height)
      if(!this.company&&!this.gameLayer&&k>.29){
        this.pois??=atlasPois(world)
        g.save();g.setTransform(ratio,0,0,ratio,0,0)
        const occupied=[...this.destinations.map(p=>p.p),...(this.sights?.()??[]).map(p=>p.p),...this.offered.map(p=>p.p),[x,z] as Point]
        if(this.goal)occupied.push(this.goal)
        for(const {x,z} of blocks)occupied.push([x,z])
        const overlays:[number,number,number,number][]=[]
        if(this.zoomTools){
          const {offsetLeft:l,offsetTop:t,offsetWidth:w,offsetHeight:h}=this.zoomTools
          overlays.push([l-4,t-4,l+w+4,t+h+4])
        }
        // Room for the two lines under a titled mark, which is drawn later.
        for(const {p:[u,v],titled} of this.offered)if(titled){
          const l=(u-cx)*k+width/2,t=(v-cz)*k+height/2
          overlays.push([l-55,t,l+55,t+42])
        }
        // A place with its own mark for things to do needs no second name beside it.
        const titles=new Set(this.offered.filter(a=>a.titled).map(a=>a.current))
        drawPois(g,this.pois.filter(p=>!titles.has(p.label)),width,height,[cx,cz],k,occupied,overlays)
        g.restore()
      }
      const drawPin=(p:Place,i:number,selected:boolean)=>{
        g.beginPath();g.arc(...p.p,(selected?13:10)/k,0,TAU)
        g.fillStyle=selected?'#9df5cc':'#f7f7f3';g.fill();g.strokeStyle='#152321';g.lineWidth=2/k;g.stroke()
        g.fillStyle='#112521';g.font='bold '+11/k+'px Arial';g.fillText(String(i+1),p.p[0],p.p[1]+4/k)
      }
      if(!this.company&&!this.gameLayer)this.drawSights(g,cx,cz,k,width,height,false,ratio)
      if(!this.company&&!this.exploring&&!this.doing){
        const active=this.destinations.findIndex(p=>this.selection.id===p.id)
        this.destinations.forEach((p,i)=>{if(i!==active)drawPin(p,i,false)})
        if(active>=0)drawPin(this.destinations[active],active,true)
      }
    }
    // The map of discoveries leaves out what other categories are for.
    const own=!mini&&(this.company||this.exploring||this.doing||this.gameLayer||!!this.news)
    if(!own)for(const m of this.craft?.()??[]){
      if(Math.abs(m.x-cx)>radius||Math.abs(m.z-cz)>radius)continue
      g.save();g.translate(m.x,m.z);g.scale(1/k,1/k)
      g.beginPath();g.arc(0,0,mini?6:7,0,TAU);g.fillStyle=m.kind==='heli'?'#ffd27a':'#8fd8ff';g.fill()
      g.lineWidth=1.5;g.strokeStyle='#152321';g.stroke()
      this.sprites.draw(g,m.kind==='heli'?tr('Г'):tr('Ч'),0,3.2,craftMark,ratio)
      g.restore()
    }
    if(mini)this.drawSights(g,cx,cz,k,width,height,true,ratio)
    if(mini)this.drawPeople(g,cx,cz,radius,k)
    if(mini)this.drawEvents(g,cx,cz,k,width)
    if(!own&&!document.body.classList.contains('gaming')){
      this.drawCallers(g,x,z,k,mini,width,ratio)
      this.drawRally(g,x,z,k,mini,width,ratio)
    }
    if(!town)this.garages.draw(g,k,cx,cz,width,height,mini,!own&&(mini||!this.category)&&!document.body.classList.contains('gaming'))
    // Show the physical obstruction across the lane at street scale.
    // Keep the player arrow above it and leave citywide navigation uncluttered.
    for(const b of blocks){
      if(Math.abs(b.x-cx)>radius||Math.abs(b.z-cz)>radius)continue
      g.save();g.translate(b.x,b.z);g.rotate(b.angle);g.scale(1/k,1/k)
      g.fillStyle='#162b23';g.fillRect(-8,-3,16,6)
      g.fillStyle='#ff764c';g.fillRect(-7,-2,14,4)
      g.fillStyle='#fff4d7'
      for(const side of [-1,1])g.fillRect(side*4-1,-2,2,4)
      g.restore()
    }
    if(!own&&!town){
      const [sx,sz]=fireworkPlace.target
      g.save();g.translate(sx,sz);g.scale(1/k,1/k)
      const offset=mini?0:34
      g.strokeStyle='#ffd279';g.lineWidth=2
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-offset);g.stroke()
      g.beginPath();g.arc(0,-offset,mini?7:13,0,TAU)
      g.fillStyle='#14223a';g.fill();g.stroke()
      this.sprites.draw(g,'✴',0,-offset+(mini?4:7),mini?miniFirework:mapFirework,ratio);g.restore()
    }
    g.save();g.translate(x,z);g.scale(1/k,1/k);g.rotate(yaw+view)
    if(mini){
      if(!this.cone){
        this.cone=g.createRadialGradient(0,0,0,0,0,60)
        this.cone.addColorStop(0,'#ceffe788');this.cone.addColorStop(1,'#b3ffdc00')
      }
      g.fillStyle=this.cone;g.beginPath();g.moveTo(0,0);g.arc(0,0,60,-2.24,-.9);g.fill()
    }
    g.beginPath();g.moveTo(0,-10);g.lineTo(7.4,7);g.lineTo(0,4);g.lineTo(-7.4,7);g.closePath()
    g.lineWidth=2;g.strokeStyle='#162b23';g.stroke();g.fillStyle='#6dffc1';g.fill();g.restore()
    if(!mini){this.news?.(g,k);this.drawChosen(g,k);this.showPeople()}
  }
  // A point picked by hand has no mark of its own in any category.
  private drawChosen(g:CanvasRenderingContext2D,k:number){
    const {id,p}=this.selection
    if(this.news||id!=='pin'&&id!=='water')return
    g.save();g.translate(...p);g.scale(1/k,1/k)
    g.beginPath();g.ellipse(0,0,7,3.5,0,0,TAU);g.fillStyle='#15232199';g.fill()
    g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-4,-9,-12,-14,-12,-23);g.arc(0,-23,12,Math.PI,0);g.bezierCurveTo(12,-14,4,-9,0,0);g.closePath()
    g.fillStyle='#9df5cc';g.fill();g.lineWidth=2.5;g.strokeStyle='#152321';g.stroke()
    g.beginPath();g.arc(0,-23,4.5,0,TAU);g.fillStyle='#152321';g.fill()
    g.restore()
  }
  private drawPeople(g:CanvasRenderingContext2D,cx:number,cz:number,radius:number,k:number){
    for(const {x,z,yaw,drive,peer} of this.people?.()??[]){
      if(Math.abs(x-cx)>radius||Math.abs(z-cz)>radius)continue
      g.save();g.translate(x,z);g.scale(1/k,1/k)
      if(peer&&this.talking.has(peer)){g.beginPath();g.arc(0,0,13,0,TAU);g.fillStyle='#ffc24d80';g.fill()}
      g.beginPath()
      if(drive){g.rotate(yaw);g.moveTo(0,-8);g.lineTo(6,6);g.lineTo(0,3.4);g.lineTo(-6,6);g.closePath()}
      else g.arc(0,0,4.6,0,TAU)
      g.lineWidth=2.5;g.strokeStyle='#152321';g.stroke();g.fillStyle='#ff9ad5';g.fill();g.restore()
    }
  }
  // Near ones stand in their place, far ones wait at the rim and show the way.
  private drawEvents(g:CanvasRenderingContext2D,cx:number,cz:number,k:number,width:number){
    const rim=width/2-11
    for(const {icon,p} of this.events?.()??[]){
      const x=(p[0]-cx)*k,y=(p[1]-cz)*k,t=Math.min(1,rim/(Math.hypot(x,y)||1))
      let badge=this.badges.get(icon)
      if(!badge)this.badges.set(icon,badge=new Path2D(shape(icon)))
      g.save();g.translate(cx,cz);g.scale(1/k,1/k);g.translate(x*t,y*t)
      g.beginPath();g.arc(0,0,9,0,TAU);g.fillStyle='#ffc24d';g.fill()
      g.lineWidth=1.5;g.strokeStyle='#152321';g.stroke()
      g.scale(.46,.46);g.translate(-12,-12);g.lineWidth=2.4;g.stroke(badge)
      g.restore()
    }
  }
  // Marks lie over the canvas, so they can move without redrawing the city.
  showPeople(now=performance.now()){
    // On the tab of games a hundred players would cover the pins.
    const people=this.gameLayer?[]:this.people?.()??[]
    if(!people.length){this.marks?.hide();return}
    const {width,height}=this.size(false),{cx,cz,zoom}=this
    if(!width||!height)return
    this.marks??=new MapPeople(this.map.parentElement!,(x,z)=>{this.cx=x;this.cz=z;this.render()},()=>document.querySelector('#places .close'))
    const me=this.player,spots=this.company&&zoom<.45?this.spots:undefined
    // The glow would hide the arrow on the canvas, so the player stands over it too.
    this.marks.frame(people,spots&&{name:'',x:me.x,y:me.y,z:me.z,yaw:me.yaw+me.view,drive:me.drive},[me.x,me.z],{
      width,height,turn:0,inset:[84,28,84,84],
      project:p=>[width/2+(p.x-cx)*zoom,height/2+(p.z-cz)*zoom],
      toward:p=>[p.x-cx,p.z-cz]
    },now,spots)
  }
  /** The map was closed. */
  hidePeople(){this.marks?.hide();this.cityGround.drop()}
  person(p:Point){
    if(this.gameLayer)return
    return this.people?.().map(who=>({who,d:distance(p,[who.x,who.z])*this.zoom})).filter(a=>a.d<16).sort((a,b)=>a.d-b.d)[0]?.who
  }
  // An icon for each place, amber until the player has been there. Names go where
  // they do not cover another icon or name, so zooming in brings the rest.
  private drawSights(g:CanvasRenderingContext2D,cx:number,cz:number,k:number,width:number,height:number,mini:boolean,ratio:number){
    // The whole city at once has room for the icons only.
    const small=!mini&&!this.exploring&&k<.12,size=mini?9:small?8:11,taken:[number,number,number,number][]=[]
    const near:{s:Sight|Activity;x:number;y:number;on:boolean;tone:string;lines:string[]}[]=[]
    if(!mini&&!this.exploring&&!this.doing)for(const {p} of this.destinations){
      const x=(p[0]-cx)*k,y=(p[1]-cz)*k
      taken.push([x-10,y-10,x+10,y+10])
    }
    const marks=[...this.doing&&!mini?[]:this.sights?.()??[],...mini?this.around(width/2/k):this.offered]
    for(const s of marks){
      const x=(s.p[0]-cx)*k,y=(s.p[1]-cz)*k
      if(Math.abs(x)>width/2+size||Math.abs(y)>height/2+size)continue
      const on=!mini&&s.id===this.selection.id,sight='seen' in s
      // One yard can hold a table, bars and swings. Zooming in tells them apart.
      if(!sight&&!on&&taken.some(b=>x+size>b[0]&&x-size<b[2]&&y+size>b[1]&&y-size<b[3]))continue
      near.push({s,x,y,on,tone:sight?s.seen?'#9df5cc':'#ffc24d':doingTone,
        // Yard marks are many and alike, so among the other places the icon is enough.
        lines:sight?[s.name]:mini||!on&&!this.doing&&s.id.startsWith('poi/yard/')?[]:s.titled?[s.current,s.name]:[s.name]})
      taken.push([x-size,y-size,x+size,y+size])
    }
    if(!near.length)return
    g.save();g.translate(cx,cz);g.scale(1/k,1/k)
    g.lineJoin='round';g.lineCap='round'
    const styles=mini?miniNames:mapNames
    for(const {s,x,y,on,tone,lines} of near.sort((a,b)=>+a.on-+b.on)){
      let badge=this.badges.get(s.icon)
      if(!badge)this.badges.set(s.icon,badge=new Path2D(shape(s.icon)))
      g.save();g.translate(x,y)
      g.beginPath();g.arc(0,0,on?size+3:size,0,TAU);g.fillStyle=on?tone:'#152321e6';g.fill()
      g.lineWidth=1.5;g.strokeStyle=on?'#152321':tone;g.stroke()
      const fit=size*1.15/24
      g.scale(fit,fit);g.translate(-12,-12);g.lineWidth=2.2;g.strokeStyle=on?'#152321':tone;g.stroke(badge)
      g.restore()
      if(!lines.length)continue
      const style='seen' in s?s.seen?styles.seen:styles.fresh:styles.doing
      const half=Math.max(...lines.map(line=>this.sprites.width(g,line,style.font)))/2,top=y+size+(on?5:2)
      const box:[number,number,number,number]=[x-half,top,x+half,top+13*lines.length]
      if(small&&!on||mini&&Math.hypot(Math.abs(x)+half,top+11)>width/2-3)continue
      if(!on&&taken.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))continue
      taken.push(box)
      for(const [i,line] of lines.entries())this.sprites.draw(g,line,x,top+11+i*13,style,ratio)
    }
    g.restore()
  }
  // Known places show from the middle zoom on, and what stands in every yard only close up.
  private offers(width:number,height:number):readonly Activity[]{
    const {zoom:k,cx,cz,doing}=this
    if(this.company||this.exploring||this.gameLayer||!doing&&k<.2)return []
    const list=[...activities()]
    if(k>=(doing?.5:1.2)){
      const w=width/2/k,h=height/2/k
      list.push(...yardActivities(this.player.world,[cx-w,cz-h,cx+w,cz+h]))
    }
    // The selected one keeps its mark at any zoom, and comes first to keep its place.
    const id=this.selection.id,on=list.find(a=>a.id===id)??this.destinations.find((a):a is Activity=>a.id===id&&this.doing)
    return on?[on,...list.filter(a=>a.id!==id)]:list
  }
  // The minimap draws every frame, so look around again only after a few steps.
  private around(reach:number){
    const {x,z,world}=this.player
    if(!this.nearby||Math.hypot(this.nearby.x-x,this.nearby.z-z)>8)this.nearby={x,z,list:nearbyActivities(world,[x,z],reach)}
    return this.nearby.list
  }
  // On the minimap the closest person outside the circle waits at its rim. A
  // caller with its own `reach` waits there too, but only from that near.
  private drawCallers(g:CanvasRenderingContext2D,x:number,z:number,k:number,mini:boolean,width:number,ratio:number){
    const rim=mini?width/2/k-9/k:Infinity
    const list=(this.callers?.()??[]).map(c=>({...c,d:distance(c.p,[x,z])})).sort((a,b)=>a.d-b.d)
    let first=true
    // Names that fit beside each other, the closest first. Every star stays.
    const names:[x:number,z:number,half:number][]=[]
    for(const {who,p,d,tone,reach} of list){
      const waits=reach?d<reach:first
      if(!reach)first=false
      if(d>rim&&!waits)continue
      const t=Math.min(1,rim/d)
      g.save();g.translate(x+(p[0]-x)*t,z+(p[1]-z)*t);g.scale(1/k,1/k)
      g.beginPath();g.arc(0,0,mini?7:9,0,TAU);g.fillStyle=tone??'#ffc64d';g.fill()
      g.lineWidth=1.5;g.strokeStyle='#152321';g.stroke()
      this.sprites.draw(g,'★',0,mini?3.6:4.3,mini?miniCaller:mapCaller,ratio)
      if(!mini){
        g.textAlign='center'
        g.font='600 12px system-ui'
        const half=who.length*3.6,[u,v]=[p[0]*k,p[1]*k]
        if(!names.some(n=>Math.abs(n[0]-u)<n[2]+half&&Math.abs(n[1]-v)<15)){
          names.push([u,v,half])
          g.lineWidth=3;g.strokeText(who,0,23)
          g.fillStyle='#ffe2a3';g.fillText(who,0,23)
        }
      }
      g.restore()
    }
  }
  private drawRally(g:CanvasRenderingContext2D,x:number,z:number,k:number,mini:boolean,width:number,ratio:number){
    const rally=this.rally?.()
    if(!rally)return
    g.save()
    g.fillStyle='#8fe388';g.strokeStyle='#152321';g.lineWidth=1.2/k
    for(const p of rally.dots){
      g.beginPath();g.arc(p[0],p[1],(mini?3:6)/k,0,TAU);g.fill();g.stroke()
    }
    g.restore()
    const p=rally.mark
    if(!p)return
    const d=distance(p,[x,z]),t=mini?Math.min(1,(width/2-9)/k/d):1
    g.save();g.translate(x+(p[0]-x)*t,z+(p[1]-z)*t);g.scale(1/k,1/k)
    g.beginPath();g.arc(0,0,mini?7:10,0,TAU);g.fillStyle='#8fe388';g.fill()
    g.lineWidth=1.5;g.strokeStyle='#152321';g.stroke()
    this.sprites.draw(g,'!',0,mini?3.6:4.3,mini?miniCaller:mapCaller,ratio)
    if(!mini){
      g.textAlign='center'
      g.font='600 12px system-ui';g.lineWidth=3;g.strokeText(rally.title,0,25)
      g.fillStyle='#c9f5c4';g.fillText(rally.title,0,25)
    }
    g.restore()
  }
  event(p:Point){
    const rally=this.exploring||this.company?undefined:this.rally?.()
    return rally?.mark&&distance(p,rally.mark)*this.zoom<18?rally:undefined
  }
  point(e:MouseEvent):Point{
    const {left,top,width,height}=this.map.getBoundingClientRect()
    return [this.cx+(e.clientX-left-width/2)/this.zoom,this.cz+(e.clientY-top-height/2)/this.zoom]
  }
  caller(p:Point){return this.company||this.exploring||this.gameLayer?undefined:this.callers?.().find(c=>distance(p,c.p)*this.zoom<16)}
  sight(p:Point):Place|undefined{
    if(this.company||this.gameLayer)return
    return [...this.doing?[]:this.sights?.()??[],...this.offered].filter(a=>distance(p,a.p)*this.zoom<16).sort((a,b)=>distance(p,a.p)-distance(p,b.p))[0]
  }
  hit(p:Point){
    const [x,z]=fireworkPlace.target
    if(this.company)return
    if(!town&&!this.gameLayer&&!this.exploring&&Math.hypot((p[0]-x)*this.zoom,(p[1]-z)*this.zoom+34)<16)return fireworkPlace
    return this.destinations.filter(a=>distance(p,a.p)*this.zoom<18).sort((a,b)=>distance(p,a.p)-distance(p,b.p))[0]
  }
  zoomBy(n:number,anchor:Point=[this.cx,this.cz]){
    const old=this.zoom
    this.zoom=clamp(this.zoom*n,.018,5)
    this.cx=anchor[0]+(this.cx-anchor[0])*old/this.zoom
    this.cz=anchor[1]+(this.cz-anchor[1])*old/this.zoom
    this.render()
  }
}
