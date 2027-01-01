import * as T from 'three'
import {arenaCentre,arenaTilt,stands} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import {tr} from '../i18n.ts'
import type {Player} from '../motion.ts'
import type {Pastimes} from '../pastimes/index.ts'
import {clock,fanMeshes,findScans,type FanWrite,type Scan} from './fans.ts'
import {handFlag} from './handFlag.ts'
import {bakeAtlas,cards} from './impostors.ts'
import {backLetters,scarfMap} from './paint.ts'
import {bakePoses} from './poses.ts'
import {banners,crowdFlags,smoke} from './props.ts'
import {layout,type Group,type Look} from './stadium.ts'

// ?matchday: a visual prototype of a full Slavutych Arena with the home end
// in the north stand. Loaded only behind the flag, after the street crowd has
// its scans.

type Walker={body:T.Group;arms:T.Group;animations:T.AnimationClip[];passers:{group:T.Group};heading:number}
type Options={scene:T.Scene;renderer:T.WebGLRenderer;walker:Walker;parent:T.Group;pastimes:Pastimes;calm:boolean;stats:{draws:number;triangles:number}}

const budget=device.mobile?{fans:84,near:2.4,home:20,away:12,cell:24,flags:6}:{fans:260,near:3.6,home:32,away:16,cell:40,flags:11}
let fanLimit=budget.fans
const north=stands.find(s=>s.name==='north')!
const cos=Math.cos(arenaTilt),sin=Math.sin(arenaTilt)
/** Position along the north stand and out from its front wall. */
function northFrame(x:number,z:number){
  const a=x-arenaCentre[0],b=z-arenaCentre[1],u=a*cos-b*sin,v=a*sin+b*cos
  return {a:north.shift-u,d:-v-north.front}
}
const inStand=(p:Player)=>{
  const {a,d}=northFrame(p.x,p.z)
  return !p.drive&&!p.trip&&!p.seat&&Math.abs(a)<north.half+.5&&d>-1.6&&d<north.back
}

function dress(scans:Scan[],looks:ReturnType<typeof layout>['looks']):Look[]{
  const groups:Record<Group,number[]>={man:[],manPlain:[],woman:[],womanPlain:[]}
  scans.forEach((s,i)=>groups[s.female?s.dyed?'woman':'womanPlain':s.dyed?'man':'manPlain'].push(i))
  const fallback:Record<Group,Group[]>={man:['man','manPlain','woman','womanPlain'],manPlain:['manPlain','man','womanPlain','woman'],
    woman:['woman','man','womanPlain','manPlain'],womanPlain:['womanPlain','woman','manPlain','man']}
  return looks.map((l,i)=>{
    const list=fallback[l.group].map(g=>groups[g]).find(g=>g.length)!
    return {...l,kind:list[i%list.length]}
  })
}

export function matchday(o:Options){
  let stage:'waiting'|'building'|'ready'|'failed'='waiting',error=''
  let overview:{from:[number,number,number];to:[number,number,number]}|undefined
  let third=false,flagOn=true,crowdOn=true,propsOn=true,time=0,lastX=Infinity,lastZ=Infinity
  const root=new T.Group()
  root.name='Matchday'
  o.scene.add(root)
  const {slots,looks:plainLooks,home}=layout(budget.home,budget.away)
  if(o.calm)for(const s of slots)s.jump*=.3
  let fans:ReturnType<typeof fanMeshes>|undefined,c:ReturnType<typeof clock>|undefined
  let flag:ReturnType<typeof handFlag>|undefined,flags:ReturnType<typeof crowdFlags>|undefined
  let looks:Look[]=[],cardMeshes:T.Mesh[]=[]
  const props=new T.Group()
  let chosen:FanWrite[]=[],cut=-1,atlasSizes:string[]=[]
  const scores=new Float32Array(slots.length)

  async function build(scans:Scan[]){
    stage='building'
    const baked=bakePoses(o.walker.body,o.walker.animations)
    c=clock(baked,backLetters())
    looks=dress(scans,plainLooks)
    const scarf=scarfMap()
    fans=fanMeshes(scans,baked,c,budget.fans,scarf)
    const homeAtlas=await bakeAtlas(o.renderer,scans,baked,c,scarf,looks.slice(0,home),budget.cell)
    const awayAtlas=await bakeAtlas(o.renderer,scans,baked,c,scarf,looks.slice(home),Math.round(budget.cell*.6))
    atlasSizes=[homeAtlas,awayAtlas].map(a=>{const i=a.texture.image as {width:number;height:number};return i.width+'x'+i.height})
    cardMeshes=[cards(homeAtlas,slots.filter(s=>s.look<home),0,c),cards(awayAtlas,slots.filter(s=>s.look>=home),home,c)]
    flags=crowdFlags(budget.flags)
    props.add(flags.group,banners(c.fanTime),smoke(c.fanTime,o.calm))
    flag=handFlag(o.walker.body,o.walker.arms,o.parent,o.calm,c.fanTime)
    root.add(fans.group,...cardMeshes,props)
    stage='ready'
  }

  // The close set: the fans nearest the player, those behind counting further,
  // as in fanScore() of the shaders. The rest of the seats show cards.
  function choose(x:number,z:number){
    const list:number[]=[]
    for(let i=0;i<slots.length;i++){
      const s=slots[i],rx=s.x-x,rz=s.z-z
      const score=Math.hypot(rx,rz)*(rx*Math.sin(s.yaw)+rz*Math.cos(s.yaw)<0?1.6:1)
      scores[i]=score
      if(score<40)list.push(i)
    }
    list.sort((a,b)=>scores[a]-scores[b])
    const n=Math.min(budget.fans,list.length,fanLimit)
    cut=!n?-1:list.length>n?(scores[list[n-1]]+scores[list[n]])/2:40
    chosen=list.slice(0,n).map(i=>{
      const slot=slots[i]
      // The 9000-triangle scan only within arm's reach of the eye; 2200 beyond.
      return {slot,look:looks[slot.look],near:Math.hypot(slot.x-x,slot.z-z)<budget.near}
    })
    fans!.write(chosen)
    c!.fanLod.value.set(x,z,cut,Math.max(.01,Math.min(1.6,cut*.25)))
  }

  function frame(dt:number,cam:T.PerspectiveCamera,p:Player){
    if(stage==='waiting'){
      const scans=findScans(o.walker.passers.group)
      if(scans)build(scans).catch(e=>{stage='failed';error=String(e);console.warn('Matchday failed',e)})
      return
    }
    if(stage!=='ready'||!c||!fans)return
    time+=dt*(o.calm?.45:1)
    c.fanTime.value=time
    const away=Math.hypot(cam.position.x-arenaCentre[0],cam.position.z-arenaCentre[1])>420
    root.visible=!away
    if(away)return
    fans.group.visible=crowdOn
    for(const m of cardMeshes)m.visible=crowdOn
    props.visible=propsOn
    if(Math.hypot(p.x-lastX,p.z-lastZ)>.25){lastX=p.x;lastZ=p.z;choose(p.x,p.z)}
    const [me,eye]=c.fanPocket.value
    if(!p.drive)me.set(p.x,p.y+1.64,p.z,.62);else me.set(0,0,0,0)
    if(third&&!p.drive&&!inStand(p)&&!overview)eye.set(cam.position.x,cam.position.y,cam.position.z,.75);else eye.set(0,0,0,0)
    flags?.frame(time)
  }
  // After the walker's own pose: the arm and the flag.
  function hold(cam:T.PerspectiveCamera,p:Player){
    flag?.pose(cam,time,o.walker.heading,stage==='ready'&&flagOn&&!overview&&inStand(p)&&!p.swim&&root.visible)
  }
  /** The chase view on foot. Inside the packed north stand, keep the normal
   * eye-level view: the rows behind climb steeply and fill a following camera. */
  function chase(cam:T.PerspectiveCamera,p:Player){
    if(overview){
      cam.position.set(...overview.from)
      cam.lookAt(new T.Vector3(...overview.to))
      cam.updateMatrixWorld()
      return true
    }
    if(!third||p.drive||p.trip||p.seat||inStand(p))return false
    const yaw=p.yaw+p.view,fx=Math.sin(yaw),fz=-Math.cos(yaw),back=3.1
    cam.position.set(p.x-fx*back-fz*.5,p.y+3.25-p.pitch*1.5,p.z-fz*back+fx*.5)
    cam.rotation.set(p.pitch-.36,-yaw,0,'YXZ')
    cam.updateMatrixWorld()
    return true
  }
  o.pastimes.extra=p=>stage==='ready'&&inStand(p)?{label:flagOn?tr('Опустити прапор'):tr('Підняти прапор'),first:true,use(){flagOn=!flagOn}}:undefined

  const hook={
    get stage(){return stage},
    get error(){return error},
    counts(){
      const near=chosen.filter(f=>f.near).length
      return {slots:slots.length,homeSlots:slots.filter(s=>s.look<home).length,fans3d:chosen.length,near,far:chosen.length-near,
        cards:slots.length-chosen.filter(f=>scores[slots.indexOf(f.slot)]<cut-(c?.fanLod.value.w??0)).length,
        looks:looks.length,cut,fanTriangles:fans?.triangles??0,atlas:atlasSizes,mobile:device.mobile}
    },
    crowd(on=true){crowdOn=on},
    /** Fewer close 3D fans, for a comparison or a slow software renderer. */
    fans(n=budget.fans){fanLimit=Math.max(0,Math.min(budget.fans,n));lastX=Infinity;return fanLimit},
    flag(on=true){flagOn=on},
    props(on=true){propsOn=on},
    all(on=true){crowdOn=propsOn=flagOn=on},
    /** Fixed elevated view for capturing the prototype in QA. */
    overview(from?:[number,number,number],to?:[number,number,number]){
      if(new URLSearchParams(location.search).has('qa'))overview=from&&to?{from,to}:undefined
    },
    camera(mode?:'first'|'third'){if(mode)third=mode==='third';return third?'third':'first'},
    stats(){return {draws:o.stats.draws,triangles:o.stats.triangles}},
  }
  const w=window as unknown as {matchday?:typeof hook;sim?:{matchday?:typeof hook}}
  w.matchday=hook
  if(w.sim)w.sim.matchday=hook
  return {frame,hold,chase,restore:()=>flag?.restore(),hook}
}
export type Matchday=ReturnType<typeof matchday>
