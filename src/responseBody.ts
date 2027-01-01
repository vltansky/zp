import * as T from 'three'
import type {Pool,Stage} from './busFleet.ts'
import {Fittings,fittingMaterial,type Corner,type Finish} from './carFittings.ts'
import {wheelGeometry} from './carWheels.ts'
import {Panels} from './panels.ts'
import {fleetPlates,patrolPlate} from './regPlates.ts'
import {tracks} from './vehiclePose.ts'
import {lampFits} from './trafficLamps.ts'

type Model=11|12
const signs=[-1,1] as const
const blue:Finish=[0x12438e,.33,.18,.5,0],yellow:Finish=[0xf3ca24,.39,.17,.35,0],orange:Finish=[0xff5722,.36,.15,.35,0]
const barHeight=(model:Model)=>model===11?1.6:2.5
const barAt=(model:Model)=>model===11?0:1.07

// Model coordinates have the nose towards -Z. Traffic aligns it along +X.
export function responseBody(model:Model){
  const van=model===12,half=van?.965:.87,end=van?2.46:2.23,r=van?.342:.315
  const body=new Panels(),glass=new Panels(),trim=new Fittings(),car=new T.Group()
  const [front,rear,track]=tracks[model]
  car.name=van?'Peugeot Boxer 103':'Toyota Prius patrol'
  const seam=(points:Corner[],r=.006)=>{
    const vertices=points.map(c=>new T.Vector3(...c))
    const path=vertices.length===2?new T.LineCurve3(vertices[0],vertices[1]):new T.CatmullRomCurve3(vertices)
    trim.add(new T.TubeGeometry(path,points.length*2,r,4),'rubber')
  }
  const run=(n:number)=>Array.from({length:n+1},(_,i)=>i/n)
  const across=run(14).map(t=>t*2-1)
  const belt=(z:number)=>van?1.155+.02*z:.899+.064*z-.082*Math.max(0,-z-1.33)**2
  const bend=(x:number)=>(van?.1:.154)*(x/half)**4
  const flank=(z:number)=>half-(van?.034:.054)*T.MathUtils.smoothstep(Math.abs(z),end-.55,end)
  const ring=(z:number,t:number):Corner=>{
    const x=flank(z)*t
    const curve=T.MathUtils.smoothstep(Math.abs(z),end-.465,end)
    return [x,belt(z)-.026*t*t,z-Math.sign(z)*(bend(x)+.053)*curve]
  }
  // Roof sections [distance, crest height, half width]. The Prius has a
  // shallow fastback and split rear screen, the Boxer a raised, square box.
  const roof=van?
    [[-2.46,0,0],[-2.15,1.29,.9],[-1.43,2.163,.854],[-1.25,2.335,.824],[-1.09,2.395,.811],
     [1.95,2.395,.811],[2.35,2.372,.81],[2.435,2.297,.848],[2.46,0,0]]:
    [[-2.23,0,0],[-2.05,.814,.797],[-1.301,.987,.753],[-.336,1.412,.655],[-.135,1.469,.634],
     [.15,1.49,.63],[.413,1.479,.634],[.95,1.404,.654],[1.74,1.207,.724],[2.099,1.135,.773],[2.23,0,0]]
  const crest=(i:number,t:number):Corner=>{
    const [z,h,w]=roof[i]
    return h?[t*w,h-.059*t*t,z]:ring(z,t)
  }
  const step=[...run(36).map(t=>end*(2*t-1)),...roof.map(k=>k[0])]
  const rim=r+.049
  for(const axle of [-front,rear]){
    for(const t of run(18))step.push(axle+rim*Math.cos(Math.PI*t))
    step.push(axle-rim-.016,axle+rim+.016)
  }
  const stations=[...new Set(step)].sort((a,b)=>a-b)
  const lower=(z:number,t:number):Corner[]=>{
    const d=Math.min(Math.abs(z+front),Math.abs(z-rear)),a=ring(z,t)
    const low=d<=rim+.0001?r+Math.sqrt(Math.max(0,rim*rim-d*d)):.192
    const wrap=Math.sign(z)*T.MathUtils.smoothstep(Math.abs(z),end-.49,end)
    const p=(inset:number,y:number,back=0):Corner=>[a[0]-t*inset,y,a[2]+(.053-back)*wrap]
    return [p(.085,low,.112),p(.037,low+.024,.047),p(.019,Math.max(low+.029,.28),.008),
      p(.008,Math.max(low+.033,.439)),p(.012,Math.max(low+.038,.536),.018),
      p(0,a[1]-.119,.011),p(.007,a[1]-.047,.015),a]
  }
  for(const s of signs){
    body.add(stations.map(z=>lower(z,s)),s===1)
    body.add(across.map(t=>lower(s*end,t)),s===-1)
    for(const axle of [-front,rear]){
      const liner=new Panels()
      liner.add(stations.filter(z=>Math.abs(z-axle)<=rim+.0001).map(z=>{
        const p=lower(z,s)[0]
        return [p,[s*.5,p[1],p[2]],[s*.5,.192,p[2]]]
      }))
      trim.add(liner.geometry(),'rubber')
      const pivot=new T.Group(),wheel=new T.Mesh(wheelGeometry('classic',r,van?.22:.205),fittingMaterial())
      pivot.name='Wheel'+(axle<0?'Front':'Rear')+(s<0?'Left':'Right')
      pivot.position.set(s*track,r,axle)
      if(s<0)wheel.rotation.y=Math.PI
      wheel.castShadow=wheel.receiveShadow=true
      pivot.add(wheel)
      car.add(pivot)
    }
  }
  trim.box('rubber',0,.208,0,1.23,.074,2*end-.51)
  for(let i=0;i<roof.length-1;i++){
    const screen=van?i===1:i===2||i===7||i===8
    const panel=screen?glass:body
    panel.add([i,i+1].map(j=>across.map(t=>crest(j,t))))
    for(const s of signs){
      const side=(j:number,u:number):Corner=>{
        const a=ring(roof[j][0],s),b=crest(j,s)
        return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]
      }
      const band=(layer:Panels,lo:number,hi:number)=>layer.add([i,i+1].map(j=>[side(j,lo),side(j,hi)]),s===1)
      if(van||i<2||i>7)band(body,0,1)
      else{
        band(glass,0,.89)
        band(body,.89,1)
      }
    }
  }
  const mats=new Map<string,T.MeshStandardMaterial>()
  function label(text:string,ink:string,paper:string,w:number,h:number,x:number,y:number,z:number,yaw:number,tilt=0){
    let material=mats.get(text)
    if(!material){
      const canvas=document.createElement('canvas')
      canvas.width=256;canvas.height=64
      const g=canvas.getContext('2d')!
      if(paper){g.fillStyle=paper;g.fillRect(0,0,256,64)}
      g.fillStyle=ink;g.font='bold 54px Arial';g.textAlign='center';g.fillText(text,128,51,248)
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace
      material=new T.MeshStandardMaterial({map,roughness:.5,alphaTest:paper?0:.45})
      mats.set(text,material)
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
    mesh.rotation.set(tilt,yaw,0,'YXZ')
    mesh.position.set(x,y,z)
    mesh.name='Plate'
    car.add(mesh)
  }
  const bar=barHeight(model),at=-barAt(model)
  trim.box('rubber',0,bar-.075,at,1.174,.054,.13)
  trim.box(blue,0,bar,at,1.18,.098,.174,.036)
  trim.box('silver',0,bar,at,.278,.109,.188)
  for(const s of signs){
    trim.box('plastic',s*(half+.028),van?1.38:1.008,van?-1.593:-.895,.18,van?.249:.104,.115,.032)
    trim.box('plastic',s*(half-.055),van?1.29:.962,van?-1.593:-.895,.172,.048,.067)
    if(van){
      // Driver window and the sliding door. The trailing panel is blind.
      const pane=(start:number,top:number,back:number)=>{
        const edge:Corner[]=[[s*.965,1.202,start],[s*.866,2.001,top],[s*.886,2.008,back],[s*.974,1.204,back]]
        glass.add([[edge[0],edge[1]],[edge[3],edge[2]]],s===1)
        for(let j=0;j<4;j++)seam([edge[j],edge[(j+1)%4]],.016)
      }
      pane(-1.946,-1.474,-.732)
      pane(-.562,-.562,.747)
      for(const z of [-.638,.838])seam([[s*.968,.315,z],[s*.968,1.192,z],[s*.863,2.082,z]])
      seam([[s*.87,2.067,-.65],[s*.876,2.077,.52],[s*.89,2.083,2.277]])
      trim.box('rubber',s*.983,1.414,-1.715,.019,.432,.027)
      trim.box('bumper',s*.963,.418,0,.024,.159,1.98)
      trim.box(orange,s*.971,1.039,0,.019,.202,4.33)
      trim.box(orange,s*.971,.859,0,.019,.051,4.31)
      for(const z of [-.802,1.907])trim.box('plastic',s*.987,1.028,z,.022,.146,.077,.009)
      label('ШВИДКА ДОПОМОГА','#fff','#ff5722',1.67,.187,s*.984,1.034,.42,s*Math.PI/2)
      trim.box('red',s*.841,.927,end-.061,.138,.562,.054)
      trim.box('bumper',0,.408,s*(end-.016),1.828,.374,.056,.019)
      trim.box(orange,0,.759,s*end,1.228,.043,.012)
      trim.box('rubber',s*.415,1.608,end-.007,.748,.666,.036,.015)
      trim.box('plastic',s*.422,1.609,end+.012,.67,.573,.012)
      trim.box(orange,s*.428,1.081,end+.009,.692,.167,.019)
      for(const z of [-2.241,2.241])trim.box('bumper',s*.951,.406,z,.029,.374,.332)
      trim.box(blue,s*.712,2.401,2.177,.129,.162,.127,.028)
    }else{
      const beltAt=(z:number):Corner=>[s*.871,belt(z)-.018,z]
      seam(roof.slice(2,9).map(([z])=>ring(z,s)),.014)
      seam(roof.slice(2,9).map((_,i)=>crest(i+2,s)),.014)
      for(const j of [3,5,7]){
        const [z]=roof[j]
        seam([crest(j,s),beltAt(z)],j===5?.036:.017)
      }
      for(const z of [-.908,.142,.933])seam([beltAt(z),[s*.867,.657,z],[s*.862,.289,z]],.004)
      trim.add(new T.BoxGeometry(.03,.018,.866).rotateX(-.219).translate(s*.4,.893,-1.671),yellow)
      for(const z of [-.087,.848])trim.box('silver',s*.875,belt(z)-.088,z,.025,.036,.136,.01)
      for(const [look,y] of [[blue,.427],[yellow,.368]] as const){
        trim.box(look,s*.869,y,-.14,.012,.052,1.582)
        trim.add(new T.BoxGeometry(.011,.541,.059).rotateX(.392).translate(s*.877,y+.228,.732),look)
      }
      label('ПОЛІЦІЯ','#10131b','',.911,.207,s*.878,.647,-.412,s*Math.PI/2)
      trim.box('plastic',s*.745,.791,end-.097,.141,.47,.047)
      trim.box('rubber',0,.305,s*end,1.045,.079,.018,.008)
      trim.box('red',s*.615,.437,end-.029,.179,.036,.024)
    }
    // A narrow reflective surround lengthens the lamp towards the wing.
    const top=van?1.034:.708,bottom=van?.812:.553
    const tip=van?.872:.78,inside=van?.566:.423
    const light=(x:number,y:number):Corner=>[s*x,y,-end+bend(x)-.005]
    trim.pane('headlamp',[light(inside+.04,top-.046),light(tip,top),light(tip-.045,bottom+.026),light(inside,bottom)],-1)
    const {head,front:signal,tail,back}=lampFits[model]
    for(const [look,[x,y,z,w,h,,,sweep]] of [['headlamp',head],['amber',signal],['red',tail[0]],['white',back]] as const){
      trim.lens(look,s*z,y,-x,w,h,x>0?-1:1,'silver',.014,s*Math.atan(sweep??0))
    }
    label(van?fleetPlates['Peugeot Boxer 103']:patrolPlate,van?'#181818':'#fff',van?'#eee':'#17559b',.498,.112,0,s<0?(van?.414:.449):.674,s*(end+.037),s<0?Math.PI:0)
  }
  if(van){
    trim.box('rubber',0,.557,-end-.016,.953,.266,.023,.011)
    trim.box('plastic',0,1.591,end+.014,.015,1.298,.014)
    trim.box('plastic',0,.268,-end-.052,.931,.098,.014)
    for(let i=0;i<4;i++)trim.box('bumper',0,.507+i*.047,-end-.028,.894,.011,.007)
    label('103','#ed4822','',.924,.173,0,2.129,end-.019,0)
    trim.box('red',0,2.235,end-.032,.31,.046,.049)
    label('103','#ed4822','',.937,.182,0,.944,-end-.012,Math.PI)
  }else{
    trim.box('plastic',0,.627,-end,.78,.041,.015)
    trim.box(blue,0,.975,-1.427,.706,.014,.201,.006,-.221)
    trim.box('bumper',0,.385,-end,.864,.151,.021,.009)
    trim.box('void',0,.851,end,.826,.042,.021)
    trim.box('red',0,1.104,end,.558,.042,.02)
    trim.box('rubber',0,1.08,end-.043,1.412,.036,.144)
    label('ПОЛІЦІЯ','#11141a','',.697,.177,0,.899,-1.787,Math.PI,-1.344)
  }
  car.add(body.mesh(),glass.mesh(true),trim.mesh())
  return car
}

export function roofLights(pool:Pool,stage:Stage){
  const lights=pool(new T.BoxGeometry(.199,.11,.448),new T.MeshBasicMaterial({toneMapped:false}),2,false)
  const transform=new T.Matrix4(),color=new T.Color(0x428eff)
  const calm=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return (pose:T.Matrix4,model:Model,clock:number,seed:number,detailed=false)=>{
    const phase=(clock*1.27+(seed>>>0)%17/17)%1
    for(const side of signs){
      if(!calm&&Math.abs(phase-(side<0?.23:.73))>.154)continue
      stage(lights,transform.makeTranslation(detailed&&model===12?.54:barAt(model),barHeight(model),side*.371).premultiply(pose),color)
    }
  }
}
