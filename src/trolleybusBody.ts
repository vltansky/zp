import {poleBase,poleLength,poleGauge,wireHeight} from './trolleyContact.ts'
export {poleBase,poleLength,poleGauge,wireHeight,contactBack} from './trolleyContact.ts'
import * as T from 'three'
import {trolleyDoors} from './busDoors.ts'
export {trolleyDoors} from './busDoors.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Pool,Stage} from './busFleet.ts'
import {Fittings,fittingMaterial,type Finish,type FinishName} from './carFittings.ts'
import {carErrors,scheduleLods} from './vehicleLod.ts'
import {shadowHull,shadowProxy} from './shadowProxy.ts'

// ZiU-682 built in code: no reachable CC BY or CC0 model of it was found
// (docs/trolleybuses.md). Frame as the buses: +X forward, +Z right
// (door side), y up from the road, origin at the middle of the body.
// Published figures: 11.84 m long, 2.50 m wide, 3.40 m to the roof
// equipment, 6.0 m wheelbase. Overhangs, window rows and door places are
// read off the general arrangement and are approximate.
export const trolleyLength=11.84,trolleyWidth=2.5
export const trolleyAxles=[3.47,-2.53] as const
export const wheelRadius=.5
export const trolleyDoorSide=1.25
const front=trolleyLength/2,half=trolleyWidth/2
// Car 633 on line 3, June 2015 (docs/trolleybuses.md). Paint only.
export type ThreeDoor='high'|'dnipro'|'city'|'laz'|'t2'
const coral:Finish=[0xc6654e,.46,.1,.95,0]
const lemon:Finish=[0xffcb18,.36,.1,1,0],sky:Finish=[0x28a7de,.35,.1,1,0]
const azure:Finish=[0x08a8e2,.36,.1,1,0]
const ivory:Finish=[0xf1f0eb,.36,.1,1,0],blue:Finish=[0x145da4,.34,.12,1,0]
const navy:Finish=[0x243666,.36,.12,1,0],stripe:Finish=[0xd75a63,.4,.1,1,0]
const lining:Finish=[0x8b897c,.7,0,0,0],ceiling:Finish=[0xa9a697,.8,0,0,0],lino:Finish=[0x3a3632,.85,0,0,0]
const hatch:Finish=[0x6f7475,.6,.3,0,0],indicator:Finish=[0xf27a12,.22,0,1,0]
// Heights of the skirt, belt, glazing, cornice and roof edge.
const sill=.38,belt=.98,waist=1.16,lintel=2.36,cornice=2.5,eaves=2.84,floor=.82
const noseRadius=.24,tailRadius=.18,bow=.05,arch=.58

type Run=readonly [number,number]
// Spans along X with the given gaps removed. Gaps may lie beyond the end:
// without the stop, one there gives a reversed span back across the wall.
function runs(x0:number,x1:number,gaps:readonly Run[]){
  const out:[number,number][]=[]
  let at=x0
  for(const [a,b] of [...gaps].sort((p,q)=>p[0]-q[0])){
    if(at>=x1)break
    if(a>at)out.push([at,Math.min(a,x1)])
    at=Math.max(at,b)
  }
  if(at<x1)out.push([at,x1])
  return out
}

// A place on the outline of the body with its outward normal. Stations always
// run left to right as seen from outside, so every sheet winds outward.
type Station=readonly [x:number,z:number,nx:number,nz:number]
const straight=(side:number,xs:number[]):Station[]=>(side>0?xs:[...xs].reverse()).map(x=>[x,side*half,0,side])
const bowed=(z:number)=>front-bow*(z/(half-noseRadius))**2
function corner(x:number,z:number,r:number,inset:number,from:number):Station[]{
  const out:Station[]=[],left=Math.max(r-inset,0),slip=Math.max(inset-r,0)
  for(let i=0;i<=6;i++){
    const a=(from+i*15)*Math.PI/180,nx=Math.cos(a),nz=-Math.sin(a)
    out.push([x+nx*left-Math.sign(x)*slip,z+nz*left-Math.sign(z)*slip,nx,nz])
  }
  return out
}
function face(zs:number[],inset=0):Station[]{
  return zs.map(z=>{
    const slope=2*bow*z/(half-noseRadius)**2,l=Math.hypot(1,slope)
    return [bowed(z)-inset,z,1/l,slope/l]
  })
}
const noseX=front-bow-noseRadius,noseZ=half-noseRadius,tailX=tailRadius-front,tailZ=half-tailRadius
const noseCorner=(side:number,inset=0)=>corner(noseX,side*noseZ,noseRadius,inset,side>0?-90:0)
const tailCorner=(side:number,inset=0)=>corner(tailX,side*tailZ,tailRadius,inset,side>0?180:90)
const faceZ=[.75,.5,.25,0,-.25,-.5,-.75]
const ring=(inset=0)=>[...noseCorner(1,inset),...face(faceZ,inset),...noseCorner(-1,inset),...tailCorner(-1,inset),...tailCorner(1,inset)]

function sheet(rows:number[][],normals:number[]|undefined,columns:number){
  const g=new T.BufferGeometry(),index:number[]=[]
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(),3))
  for(let j=0;j+1<rows.length;j++)for(let i=0;i+1<columns;i++){
    const a=j*columns+i,b=a+1,c=a+columns,d=c+1
    index.push(a,b,d,a,d,c)
  }
  g.setIndex(index)
  if(normals)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  else g.computeVertexNormals()
  return g
}
type Level=number|((x:number,z:number)=>number)
const level=(y:Level,x:number,z:number)=>typeof y==='number'?y:y(x,z)
function wall(f:Fittings,look:Finish|FinishName,at:Station[],y0:Level,y1:Level){
  f.add(sheet([y0,y1].map(y=>at.flatMap(([x,z])=>[x,level(y,x,z),z])),[...at,...at].flatMap(([,,nx,nz])=>[nx,0,nz]),at.length),look)
}

function rounded(path:T.Path,w:number,h:number,r:number){
  const x=w/2,y=h/2
  path.moveTo(-x+r,-y).lineTo(x-r,-y).absarc(x-r,-y+r,r,-Math.PI/2,0,false)
  path.lineTo(x,y-r).absarc(x-r,y-r,r,0,Math.PI/2,false)
  path.lineTo(-x+r,y).absarc(-x+r,y-r,r,Math.PI/2,Math.PI,false)
  path.lineTo(-x,-y+r).absarc(-x+r,-y+r,r,Math.PI,Math.PI*1.5,false)
  return path
}
// A pane in a rubber seal with rounded corners. The seal reaches inward to
// close the cut edge of the wall. Built facing +Z, then turned and placed.
function pane(f:Fittings,glass:T.BufferGeometry[],w:number,h:number,place:T.Matrix4,r=.07){
  const seal=rounded(new T.Shape(),w+.035,h+.035,r+.01) as T.Shape
  seal.holes.push(rounded(new T.Path(),w-.045,h-.045,r))
  f.add(new T.ExtrudeGeometry(seal,{depth:.055,bevelEnabled:false,curveSegments:4}).translate(0,0,-.045).applyMatrix4(place),'rubber')
  const g=new T.PlaneGeometry(w-.03,h-.03).translate(0,0,-.018).applyMatrix4(place)
  g.deleteAttribute('uv')
  glass.push(g)
}
const facing=(yaw:number,x:number,y:number,z:number)=>new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z)
// A bar of circular section along one axis.
function bar(f:Fittings,look:Finish|FinishName,axis:'x'|'y'|'z',x:number,y:number,z:number,length:number,r=.016){
  const g=new T.CylinderGeometry(r,r,length,8)
  if(axis==='x')g.rotateZ(Math.PI/2)
  if(axis==='z')g.rotateX(Math.PI/2)
  f.add(g.translate(x,y,z),look)
}

// Keep all variants on the same collision, axle and boarding frame.
// T103 reference length 12.16 m is shortened by 32 cm here. See docs.
export function trolleyShell(model:ThreeDoor='high'){
  const city=model==='city',laz=model==='laz',t2=model==='t2',modern=!t2&&model!=='high'
  const paint=laz?lemon:city?azure:ivory,roof=laz?sky:paint
  const f=new Fittings(),glass:T.BufferGeometry[]=[]
  const rearEnd=tailX,noseEnd=noseX
  const doors=trolleyDoors.map(([x,w])=>[x-w/2,x+w/2] as const)
  const reach=Math.sqrt(arch**2-(wheelRadius-sill)**2),cross=Math.sqrt(arch**2-(belt-wheelRadius)**2)
  const opening=(x:number)=>{
    const d=Math.min(...trolleyAxles.map(a=>Math.abs(x-a)))
    return d<reach-1e-6?wheelRadius+Math.sqrt(arch**2-d*d):sill
  }
  for(const side of [-1,1]){
    const gaps=side>0?doors:[],spans=runs(rearEnd,noseEnd,gaps),yaw=side>0?0:Math.PI
    const box=(look:Finish|FinishName,x0:number,x1:number,y0:number,y1:number,proud:number,deep=.012)=>
      f.box(look,(x0+x1)/2,(y0+y1)/2,side*(half+proud-deep/2),x1-x0,y1-y0,deep)
    for(const [a,b] of spans){
      // Columns follow the round arch, with one where it crosses the belt.
      const cuts=[a,b]
      for(const x of trolleyAxles)if(x>a&&x<b){
        for(let i=0;i<=16;i++)cuts.push(x-reach*Math.cos(i*Math.PI/16))
        const lower=Math.sqrt(arch**2-(.65-wheelRadius)**2)
        cuts.push(x-cross,x+cross,x-lower,x+lower)
      }
      cuts.sort((p,q)=>p-q)
      for(let i=0;i+1<cuts.length;i++){
        const [p,q]=[cuts[i],cuts[i+1]],mid=(p+q)/2
        if(q-p<1e-5)continue
        const at=straight(side,[p,q])
        const bottom=(x:number)=>opening(T.MathUtils.clamp(x,p+1e-6,q-1e-6))
        if(t2){
          if(opening(mid)<.65)wall(f,coral,at,x=>Math.min(.65,bottom(x)),.65)
          wall(f,paint,at,x=>Math.max(.65,bottom(x)),waist)
          continue
        }
        if(modern){
          wall(f,paint,at,bottom,waist)
          continue
        }
        if(opening(mid)<.65)wall(f,paint,at,x=>Math.min(.65,bottom(x)),.65)
        if(opening(mid)<belt)wall(f,navy,at,x=>T.MathUtils.clamp(bottom(x),.65,belt),belt)
        wall(f,paint,at,x=>Math.max(belt,bottom(x)),waist)
      }
      if(model==='high')for(const [p,q] of runs(a,b,trolleyAxles.map(x=>[x-arch,x+arch] as const)))box(stripe,p,q,1.005,1.073,.006)
      // Glazing: one sealed window per bay between painted pillars.
      if(b-a<.4){wall(f,paint,straight(side,[a,b]),waist,lintel);continue}
      const bays=Math.max(1,Math.round((b-a)/(modern?1.65:1.35))),pitch=(b-a)/bays,post=modern?.032:.05
      for(let i=0;i<=bays;i++){
        const x=a+pitch*i
        wall(f,modern?'rubber':paint,straight(side,[Math.max(a,x-post),Math.min(b,x+post)]),waist,lintel)
        if(i&&i<bays&&opening(x)===sill)box('void',x-.003,x+.003,sill+.03,belt-.02,.002,.004)
        if(i===bays)continue
        // The rear window sill rises over the drive axle on the T103.
        const w=pitch-post*2,centre=x+pitch/2,low=modern&&!laz&&centre< -1.95?1.38:waist
        if(low!==waist)box(paint,x+post,x+pitch-post,waist,low,0)
        pane(f,glass,w,lintel-low,facing(yaw,centre,(low+lintel)/2,side*half),modern?.024:.07)
        if(modern){
          if(laz&&w>.8&&i%2===0){
            for(const k of [-1,1])box('plastic',centre+k*.35-.014,centre+k*.35+.014,2,lintel,.04)
            box('rubber',centre-.37,centre+.37,2,2.04,.04)
          }
          box('rubber',x+post,x+pitch-post,low-.043,low,.014)
          box('rubber',x+post,x+pitch-post,2.21,2.24,.014)
          continue
        }
        // The upper third slides open as a ventilator.
        if(w>.7){
          box('plastic',centre-w/2+.02,centre+w/2-.02,1.985,2.015,-.004,.03)
          box('plastic',centre-.012,centre+.012,2.0,lintel-.03,-.004,.03)
        }
      }
      // The lining stops above the wheel wells, or it shows inside them.
      const line=(x0:number,x1:number,low:number)=>f.box(lining,(x0+x1)/2,(low+waist)/2,side*(half-.05),x1-x0,waist-low,.02)
      for(const [p,q] of runs(a,b,trolleyAxles.map(x=>[x-arch,x+arch] as const)))line(p,q,floor)
      for(const x of trolleyAxles)if(x>a&&x<b)line(x-arch,x+arch,wheelRadius+arch+.01)
      for(const x of [a+.5,b-.5])if(b-a>1.8&&opening(x)===sill)box(indicator,x-.045,x+.045,.86,.9,.012,.02)
    }
    // Jambs close the wall at the door openings.
    if(side>0)for(const [a,b] of doors){
      for(const x of [a,b])f.box('rubber',x,(sill+lintel)/2,half-.045,.03,lintel-sill,.09)
      f.box('rubber',(a+b)/2,lintel-.01,half-.045,b-a,.03,.09)
      f.box('steel',(a+b)/2,floor-.42,half-.06,b-a,.03,.12)
      for(const x of [a-.02,b+.02])bar(f,'steel','y',x,1.58,half-.2,1.5)
    }
    for(const x of trolleyAxles){
      // Round wheel well, its inner wall and a folded lip.
      const start=-Math.asin((wheelRadius-sill)/arch),rows:number[][]=[[],[]]
      for(let i=0;i<=16;i++){
        const a=start+(Math.PI-2*start)*i/16
        for(const [j,z] of [half-.004,.58].entries())rows[j].push(x+Math.cos(a)*arch,wheelRadius+Math.sin(a)*arch,side*z)
      }
      f.add(sheet(rows,undefined,17),'void')
      f.box('void',x,.72,side*.58,arch*2,.76,.01)
      f.add(new T.TorusGeometry(arch,.014,6,24,Math.PI-2*start).rotateZ(start).translate(x,wheelRadius,side*(half+.002)),'rubber')
    }
    // Mirror on a tubular arm ahead of the cab.
    const z=side*(half+.13)
    bar(f,'plastic','x',front+.13,2.3,side*(half-.03),.46,.013)
    bar(f,'plastic','z',front+.35,2.3,side*(half+.05),.18,.013)
    f.box('plastic',front+.35,2.06,z,.07,.44,.19,.03)
    f.box('mirror',front+.314,2.06,z,.004,.4,.155)
  }
  // Rounded ends, then the cornice and roof edge around the whole body.
  const corners=[noseCorner(1),noseCorner(-1),tailCorner(-1),tailCorner(1)]
  for(const at of corners){wall(f,model==='high'?blue:paint,at,sill,belt);wall(f,laz?'rubber':paint,at,belt,lintel)}
  const glazed=.97,apron=face([noseZ,...faceZ,-noseZ])
  if(modern){
    wall(f,paint,apron,sill,waist)
    if(laz)wall(f,'rubber',face([noseZ,...faceZ,-noseZ],-.005),1.02,waist)
    // Broad flat windscreen, black surround and paired centre wipers.
    pane(f,glass,noseZ*2,lintel-waist,facing(Math.PI/2,front-.014,(waist+lintel)/2,0),.1)
    for(const side of [-1,1]){
      if(laz){
        f.add(new T.BoxGeometry(.016,.025,.86).rotateX(side*.25).translate(front+.009,1.26,side*.5),'plastic')
        f.box('bumper',front+.035,.79,side*.76,.012,.018,.41)
        continue
      }
      f.add(new T.BoxGeometry(.012,1.1,.022).rotateX(side*.06).translate(front+.002,1.72,side*.07),'plastic')
      f.add(new T.BoxGeometry(.014,.58,.025).rotateX(-side*.53).translate(front+.015,1.4,side*.21),'plastic')
    }
  }else{
    if(t2)wall(f,paint,apron,sill,waist)
    else{
      // V-shaped stripe follows the curved front instead of a flat decal.
      const edge=(_x:number,z:number)=>.68+.31*Math.abs(z)
      wall(f,blue,apron,sill,edge)
      wall(f,paint,apron,edge,(x,z)=>edge(x,z)+.024)
      wall(f,stripe,apron,(x,z)=>edge(x,z)+.024,(x,z)=>edge(x,z)+.094)
      wall(f,paint,apron,(x,z)=>edge(x,z)+.094,waist)
    }
    for(const zs of [[noseZ,glazed],[-glazed,-noseZ],[.035,-.035]])wall(f,paint,face(zs),waist,lintel)
    for(const side of [-1,1]){
      const w=glazed-.035,z=side*(glazed+.035)/2,slope=2*bow*z/noseZ**2
      pane(f,glass,w,lintel-waist,facing(Math.PI/2-Math.atan(slope),bowed(z)-.004,(waist+lintel)/2,z),.09)
      if(t2){
        f.add(new T.BoxGeometry(.016,1.1,.023).rotateX(-side*.65).translate(front+.012,1.57,side*.33),'plastic')
        continue
      }
      // Wiper resting along the bottom of the pane.
      f.add(new T.BoxGeometry(.012,.014,.62).rotateX(side*.09).translate(bowed(z)+.022,waist+.09,z),'plastic')
      bar(f,'plastic','y',bowed(z)+.02,waist+.03,z,.12,.009)
    }
  }
  const back=(z:number):Station=>[-front,z,-1,0],hole=.92
  const pieces:[number,number,number,number,Finish][]=[[-tailZ,tailZ,sill,belt,model==='high'?blue:paint],[-tailZ,tailZ,belt,1.6,paint],[-tailZ,-hole,1.6,lintel,paint],[hole,tailZ,1.6,lintel,paint]]
  for(const [a,b,y0,y1,look] of pieces)wall(f,look,[back(a),back(b)],y0,y1)
  pane(f,glass,hole*2,lintel-1.6,facing(-Math.PI/2,-front,(1.6+lintel)/2,0),.09)
  const close=(rows:number[][])=>rows.map(r=>[...r,...r.slice(0,3)]),around=ring().length+1
  wall(f,modern?'rubber':t2?paint:blue,[...ring(),ring()[0]],lintel,cornice)
  wall(f,laz?'rubber':paint,[...ring(),ring()[0]],cornice,eaves)
  if(model==='high')wall(f,blue,face([noseZ,...faceZ,-noseZ],-.004),cornice,eaves)
  const profile=modern||t2?[[0,eaves],[0,3.02],[.04,3.06],[.6,3.06]]:[[0,eaves],[.012,2.9],[.045,2.955],[.1,2.995],[.19,3.025],[.34,3.045],[.6,3.06]]
  f.add(sheet(close(profile.map(([d,y])=>ring(d).flatMap(([x,z])=>[x,y,z]))),undefined,around),roof)
  f.box(roof,0,3.055,0,trolleyLength-1.16,.012,trolleyWidth-1.16)
  // Drip rail above the windows.
  for(const side of [-1,1])f.box(laz?'rubber':paint,(rearEnd+noseEnd)/2,cornice+.006,side*(half+.008),noseEnd-rearEnd,.014,.02)

  if(modern){
    f.box('plastic',front-.012,2.67,0,.06,.39,2.27,.04)
    f.box('void',front+.02,2.67,0,.004,.31,2.17)
    for(const end of [-1,1])f.box(city?'bumper':paint,end*(front+.012),.446,0,.13,.19,2.35,.03)
    if(city){
      // Metalurhiv, April 2016: split windscreen, black bumper and
      // separate rectangular marker and headlamp recesses.
      f.box('rubber',front-.004,1.76,0,.025,1.22,.05)
      f.box('bumper',front+.048,.92,0,.012,.014,2.09)
      f.box('plastic',1.87,2.675,half,.87,.27,.022)
      for(const z of [-.51,.51])f.box('bumper',front+.047,.73,z,.012,.36,.009)
    }
    // Cooling grille and access covers on the left before the tail.
    f.box('void',-5.02,.87,-half,.99,.56,.035)
    for(let i=0;i<9;i++)f.box(paint,-5.02,.63+i*.06,-half-.02,1,.033,.024)
    for(const x of [-3.62,-1.56,-.5]){
      f.box('plastic',x,.62,-half,.7,.37,.018)
      f.box(paint,x,.62,-half-.012,.687,.357,.014)
      f.box('rubber',x,.73,-half-.022,.18,.04,.01)
    }
  }else if(t2){
    // The split face and deep lower rail on fleet no. 001, August 2015.
    f.box(blue,front-.012,2.67,0,.06,.26,1.27)
    for(const end of [-1,1])f.box(coral,end*(front+.015),.45,0,.15,.21,2.42,.02)
    f.box('rubber',front+.099,.447,0,.024,.07,.24)
    for(const z of [-.83,.83])f.box('bumper',front+.098,.46,z,.024,.13,.27)
    for(const side of [-1,1])for(const x of [-1.33,1.76]){
      for(let i=0;i<5;i++)f.box('bumper',x+i*.06,.512,side*half,.021,.105,.01)
    }
  }else{
    // Front: route board, bumper and towing eyes. The badge strip is steel.
    f.box('plastic',front-.012,2.67,0,.06,.31,1.3,.02)
    f.box('void',front+.02,2.67,0,.004,.27,1.24)
    f.box('plastic',front+.015,.45,0,.15,.2,2.34,.05)
    f.box('silver',front+.093,.47,0,.008,.035,2.2)
    f.box('plastic',.02-front,.45,0,.15,.2,2.36,.05)
    for(const z of [-.45,.45])bar(f,'steel','x',front+.09,.35,z,.1,.022)
  }
  // Rear: motor hatch, ladder to the roof and pole hooks.
  for(const [y,h,z,w] of [[1.42,.004,0,1.3],[.62,.004,0,1.3],[1.02,.8,-.65,.004],[1.02,.8,.65,.004]])f.box('void',-front-.001,y,z,.004,h,w)
  for(const z of [-.4,.4])f.box('steel',-front-.012,1.34,z,.024,.03,.09,.006)
  if(modern){
    for(const side of [-1,1]){
      f.box(paint,-front-.018,1.16,side*.96,.06,.76,.25)
      for(const y of [.96,1.11,1.26])f.box('red',-front-.054,y,side*.96,.016,.09,.13)
    }
  }else{
    for(const z of [.62,.9])bar(f,'steel','y',-front-.07,2.08,z,1.7,.013)
    for(let i=0;i<6;i++)bar(f,'steel','z',-front-.07,1.32+i*.29,.76,.28,.011)
    for(const y of [1.3,2.8])for(const z of [.62,.9])bar(f,'steel','x',-front-.03,y,z,.09,.01)
  }
  if(!city){
    for(const z of [-poleGauge,poleGauge]){
      f.box('plastic',.2-front,3.12,z,.05,.18,.05)
      f.box('plastic',.2-front,3.21,z,.05,.03,.15,.01)
    }
    if(laz){
      f.box(sky,-1.48,3.19,0,2.18,.265,1.59,.118)
      f.box(hatch,-.22,3.21,0,.4,.22,1.28,.033)
      for(let i=0;i<4;i++)f.box('bumper',-.012,3.14+i*.04,0,.024,.016,1.21)
      f.box(sky,2.43,3.1,0,1.14,.094,1.07,.035)
    }else if(t2){
      f.box('bumper',2.95,3.225,0,3.45,.327,1.65)
      for(const side of [-1,1]){
        for(let i=0;i<14;i++)f.box(coral,1.41+i*.235,3.228,side*.845,.18,.264,.05)
        for(let i=0;i<4;i++)f.box('steel',2.95+side*1.738,3.11+i*.075,0,.012,.015,1.56)
      }
    }else if(modern){
      // Long roof enclosure and two smaller ventilators.
      f.box(paint,-.38,3.19,0,3.52,.26,1.67,.05)
      f.box(paint,3.58,3.16,0,1.36,.2,1.4,.04)
      f.box(paint,-4.53,3.14,0,1.43,.16,1.23,.035)
      for(const side of [-1,1])for(let i=0;i<4;i++)
        f.box('bumper',.9,3.13+i*.04,side*.838,.67,.02,.01)
    }else{
      // Roof equipment: resistor boxes with louvres, vents and the pole frame.
      for(const [x,l] of [[-1.35,1.7],[.55,1.7]]){
        f.box(hatch,x,3.17,0,l,.22,1.5,.035)
        for(const side of [-1,1])for(let i=0;i<9;i++)f.box('void',x-l/2+.17+i*(l-.34)/8,3.18,side*.752,.1,.11,.004)
      }
      for(const x of [2.7,4.2])f.box(paint,x,3.09,0,.8,.07,.72,.03)
    }
    f.box(hatch,-2.9,3.12,0,.95,.12,1.3,.03)
    for(const z of [-.42,.42])f.box('plastic',-2.9,3.22,z,.8,.08,.07,.015)
    f.box('plastic',-2.9,3.28,0,.32,.09,.95,.02)
    for(const z of [-poleGauge,poleGauge])f.box('steel',poleBase[0],3.31,z,.14,.1,.1,.02)
  }

  // Modern models have a lower centre aisle and entry, with raised seat bases.
  // The rear deck over the drive axle stays at the original level.
  const aisle=(x:number)=>modern&&x>trolleyAxles[1]?sill+.025:floor
  if(modern){
    const well=[[trolleyAxles[0]-arch,trolleyAxles[0]+arch] as const]
    for(const [a,b] of runs(-1.82,5.72,well))f.box(lino,(a+b)/2,.606,-.75,b-a,.42,.9)
    f.box(lino,-1.42,.606,.87,.93,.42,.57)
    f.box(lino,2,.606,.87,1.77,.42,.57)
    f.box(lino,-1.93,.61,0,.06,.44,1.2)
    for(const x of [.35,4.92])bar(f,'steel','y',x+.55,.6,half-.2,.44)
  }
  // Saloon and underframe. The frame narrows between the wheel wells.
  for(const [a,b] of runs(-front+.08,front-.1,trolleyAxles.map(x=>[x-arch,x+arch] as const))){
    const deck=aisle((a+b)/2)
    f.box(lino,(a+b)/2,deck-.03,0,b-a,.06,2.36)
    if(deck===floor)f.box('void',(a+b)/2,.57,0,b-a,.38,2.24)
  }
  for(const x of trolleyAxles){
    f.box(lino,x,aisle(x)-.03,0,arch*2,.06,1.16)
    if(aisle(x)===floor){
      f.box('void',x,.6,0,arch*2,.36,1.16)
      bar(f,'pipe','z',x,wheelRadius,0,2,.07)
    }
  }
  f.box(ceiling,0,2.93,0,trolleyLength-.5,.01,2.2)
  for(const side of [-1,1]){
    f.box(ceiling,0,2.6,side*(half-.03),trolleyLength-.6,.46,.01)
    bar(f,'steel','x',-.8,2.46,side*.36,9.2)
    for(const x of [2.9,1.2,-.6,-2.4,-3.8])bar(f,'steel','y',x,1.85,side*.36,2.1)
  }
  // Cab: partition, dashboard and steering wheel ahead of the driver.
  f.box(lining,4.12,1.3,-.55,.03,.95,1.3)
  f.box('plastic',5.52,1.02,0,.42,.32,2.1,.06)
  f.add(new T.TorusGeometry(.23,.014,8,28).rotateY(Math.PI/2).rotateZ(-.95).translate(5.2,1.3,-.62),'plastic')
  bar(f,'plastic','y',5.27,1.12,-.62,.36,.022)

  // Lamps are built facing +Z and turned to the direction of travel.
  const lamps=new Fittings()
  if(city){
    for(const side of [-1,1]){
      lamps.lens('headlamp',.8*side,.72,bowed(.8)+.012,.22,.145,1)
      lamps.lens('amber',.99*side,.72,bowed(.99)+.012,.105,.145,1)
      lamps.lens('red',side*.96,.96,-front-.064,.13,.12,-1)
    }
  }else if(modern){
    for(const side of [-1,1]){
      for(const z of [.64,.8,.96]){
        const x=bowed(z)
        lamps.round(z*side,.72,x-.003,.064,1)
      }
      lamps.round(.77*side,.493,front+.08,.051,1)
      lamps.lens('red',side*.96,.96,-front-.064,.13,.12,-1)
    }
  }else{
    for(const x of t2?[-.85,.85]:[-.72,.72]){
      const at=bowed(x)
      lamps.box('plastic',x,.72,at,.3,.27,.045,.016)
      lamps.round(x,.72,at+.017,.105,1)
      if(t2)lamps.lens('amber',x,.45,front+.117,.19,.075,1)
      else lamps.lens('amber',x*1.32,.72,bowed(x*1.32)+.006,.1,.09,1)
      lamps.lens('red',x*(t2?1.19:1.41),.77,-front-.008,.13,.2,-1)
      lamps.lens('amber',x*(t2?1.02:1.2),.77,-front-.008,.09,.2,-1)
    }
  }
  const shell=mergeGeometries([f.geometry(),lamps.sideways()])
  const panes=mergeGeometries(glass)
  panes.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(panes.attributes.position.count*3),3))
  return {shell,glass:panes}
}

// One folding leaf of unit width, hinged down the middle. Its narrow lights
// are cut out, so the pooled glass shows the saloon behind.
export function trolleyLeaf(model:ThreeDoor='high'){
  const f=new Fittings()
  if(model==='t2'){
    f.box(ivory,0,.715,0,.96,.63,.035)
    for(const k of [-1,1])f.box(ivory,k*.438,1.69,0,.105,1.335,.032)
    f.box(ivory,0,2.3,0,.96,.11,.031)
    f.box('rubber',-.475,1.377,0,.035,1.96,.044)
    f.box('steel',.36,1.42,.02,.025,.41,.021)
    return f.geometry()
  }
  if(model==='laz'){
    for(const side of [-1,1])f.box('rubber',side*.46,1.37,0,.087,1.96,.045)
    for(const y of [.47,2.3])f.box('rubber',0,y,0,.96,.18,.043)
    f.box(lemon,0,1.49,-.065,.034,.88,.04)
    return f.geometry()
  }
  if(model!=='high'){
    f.box(model==='city'?azure:ivory,0,.71,0,.96,.61,.035)
    f.box('rubber',0,1.03,0,.96,.045,.036)
    for(const side of [-1,1])f.box('rubber',side*.45,1.71,0,.085,1.35,.044)
    f.box('rubber',0,2.32,0,.96,.075,.044)
    f.box('plastic',0,.735,.02,.37,.17,.016)
    f.box('steel',-.4,1.43,.034,.035,.47,.025)
    return f.geometry()
  }
  for(const x of [-.25,.25]){
    f.box(navy,x,.77,0,.46,.74,.034).box(navy,x,2.3,0,.46,.1,.034)
    for(const k of [-1,1])f.box(navy,x+k*.2,1.7,0,.06,1.12,.034).box('rubber',x+k*.163,1.7,.003,.02,1.12,.036)
    for(const y of [1.15,2.24])f.box('rubber',x,y,.003,.34,.024,.036)
  }
  for(const x of [-.49,0,.49])f.box('rubber',x,1.37,.002,.034,1.96,.03)
  f.box('steel',-.4,1.45,.034,.03,.4,.02)
  return f.geometry()
}

const white=new T.Color()
export function trolleyBody(glass:T.MeshStandardMaterial,pool:Pool,stage:Stage,model:ThreeDoor='high'){
  const parts=trolleyShell(model),paint=fittingMaterial()
  const shell=carErrors.map(()=>pool(parts.shell,paint,1,false,true))
  const panes=pool(parts.glass,glass,1,false)
  const proxy=shadowProxy(pool,shadowHull([{geometry:parts.shell,matrix:new T.Matrix4()}],10,8,.1))
  scheduleLods(parts.shell,carErrors,(t,g)=>{
    if(g!==parts.shell)shell[t]=pool(g,paint,1,false,true)
  })
  return (pose:T.Matrix4,tier=0)=>{
    stage(proxy,pose,white)
    stage(shell[tier],pose,white)
    stage(panes,pose,white)
  }
}

// Where the pole tips meet the wire. `lateral` is the wire pair centre to
// the right of the body axis at the contact, `rise` the wire above the road.
// Returns the tip in the vehicle frame, or nothing when the pole cannot
// reach and must stay hooked down.
export function poleTip(lateral:number,rise=wireHeight){
  const dy=rise-poleBase[1],flat=poleLength**2-dy*dy-lateral*lateral
  if(dy<.5||flat<1)return
  return [poleBase[0]-Math.sqrt(flat),rise,lateral] as const
}
