import * as T from 'three'
import {coat,plate} from './carFinish.ts'
import {Fittings,fittingMaterial,lampFace,type Corner} from './carFittings.ts'
import {wheelGeometry} from './carWheels.ts'
import {fleetPlates} from './regPlates.ts'
import {tracks} from './vehiclePose.ts'

// Garage coordinates, nose towards -Z. The three figures at each roof
// station are distance along the car, crown height and half roof width.
const aveo={
  name:'Chevrolet Aveo',model:10,length:4.31,half:.855,radius:.296,
  roof:[[-1.04,.914,.725],[-.93,1.02,.707],[-.51,1.354,.628],[-.385,1.434,.617],[-.2,1.483,.617],
    [.12,1.505,.614],[.44,1.502,.61],[.76,1.459,.606],[.88,1.414,.61],[1.37,1.035,.716],[1.45,.987,.727]]
} as const

// A patch shares normals across its bends but keeps a crisp seam against
// its neighbours. Rows are ordered along the vehicle, points across it.
export class Panels{
  private positions:number[]=[]
  private indices:number[]=[]
  add(rows:Corner[][],flip=false){
    const n=rows[0].length,start=this.positions.length/3
    rows.forEach((row,i)=>row.forEach(([x,y,z],j)=>{
      const k=start+i*n+j
      this.positions.push(x,y,z)
      if(i&&j){
        if(flip)this.indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
        else this.indices.push(k-n-1,k-1,k,k-n-1,k,k-n)
      }
    }))
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
  mesh(glass=false){
    const g=this.geometry()
    const m=new T.MeshStandardMaterial({color:glass?0x27323d:0xffffff,roughness:glass?.18:.32,metalness:.24,side:T.DoubleSide})
    m.name=glass?'Glass':'Sedan enamel'
    coat(m,glass?'glass':'paint')
    const part=new T.Mesh(g,m)
    part.castShadow=!glass
    part.receiveShadow=true
    return part
  }
}

export function compactSedan(spec=aveo){
  const {name,model,half,roof,radius}=spec,end=spec.length/2
  const [front,rear,track]=tracks[model]
  const paint=new Panels(),glass=new Panels(),trim=new Fittings(),car=new T.Group()
  car.name=name
  const {abs,sqrt,cos,sin,PI}=Math
  const run=(n:number)=>Array.from({length:n+1},(_,i)=>i/n)
  const line=(points:Corner[],r=.004)=>{
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    trim.add(new T.TubeGeometry(path,points.length*2,r,5),'rubber')
  }
  // Raised shoulders over the wheel arches, a short boot and a sloping bonnet.
  const belt=(z:number)=>.926+.03*z-.048*Math.max(0,-z-1)**2-.12*Math.max(0,z-1.54)**2
  const flank=(z:number)=>half-.028*(z/end)**2-.095*Math.max(0,abs(z)-end+.49)**2
  const bend=(x:number)=>.132*(x/half)**4+.061*(x/half)**2
  const wrap=(x:number,z:number)=>z-Math.sign(z)*bend(x)*T.MathUtils.smoothstep(abs(z),end-.47,end)
  const arch=(z:number)=>Math.min(abs(z+front),abs(z-rear))
  const rim=radius+.052
  const steps=[...run(40).map(t=>(2*t-1)*end),...roof.map(r=>r[0])]
  for(const axle of [-front,rear]){
    for(const t of run(20))steps.push(axle+rim*cos(PI*t))
    steps.push(axle-rim-.018,axle+rim+.018)
  }
  const zs=[...new Set(steps)].sort((a,b)=>a-b)
  const deck=(z:number,t:number):Corner=>{
    const x=t*(flank(z)-.055)
    return [x,belt(z)-.021*t*t,wrap(x,z)]
  }
  const across=run(20).map(t=>t*2-1)
  for(const nose of [true,false]){
    const edge=nose?roof[0][0]:roof[roof.length-1][0]
    paint.add(zs.filter(z=>nose?z<=edge:z>=edge).map(z=>across.map(t=>deck(z,t))))
  }
  // Wrap each bumper and the wings around the same section curves.
  function sideAt(z:number,t:number):Corner[]{
    const w=flank(z),h=belt(z),d=arch(z)
    const low=d<=rim+.00001?radius+sqrt(Math.max(0,rim*rim-d*d)):.185
    const ends=Math.sign(z)*T.MathUtils.smoothstep(abs(z),end-.45,end)
    const point=(x:number,y:number,recess=0):Corner=>[t*x,y,wrap(t*x,z)-ends*recess]
    return [point(w-.076,low,.069),point(w-.033,low+.014,.053),point(w-.016,Math.max(low+.027,.26),.008),
      point(w-.007,Math.max(low+.039,.43)),point(w-.013,Math.max(low+.048,.49),.01),
      point(w-.008,h-.158,.014),point(w,h-.093,.013),point(w-.012,h-.05,.01),deck(z,t)]
  }
  for(const s of [-1,1]){
    paint.add(zs.map(z=>sideAt(z,s)),s===1)
    paint.add(across.map(t=>sideAt(s*end,t)),s===-1)
    for(const axle of [-front,rear]){
      const edge=zs.filter(z=>abs(z-axle)<=rim+.00001)
      // The liner closes the view past the tyre to the opposite wheel.
      const lining=new Panels()
      const points=edge.map(z=>sideAt(z,s)[1])
      line(points,.009)
      lining.add(points.map(([x,y,z])=>[[x,y,z],[s*.54,y,z],[s*.54,.19,z]]))
      trim.add(lining.geometry(),'rubber')
      line(edge.map(z=>sideAt(z,s)[0]),.007)
    }
  }
  trim.box('rubber',0,.211,0,1.22,.08,3.87)
  // Side glass is inset behind the painted A, B and C pillars. The edge
  // sections close against the deck, including the corners of each screen.
  const ridge=(i:number,t:number):Corner=>{
    const [z,y,w]=roof[i]
    if(!i||i===roof.length-1)return deck(z,t)
    return [w*t,y-.046*t*t,z]
  }
  for(let i=0;i<roof.length-1;i++){
    const screen=i<3||i>=roof.length-3
    const surface=screen?glass:paint
    surface.add([i,i+1].map(j=>across.map(t=>ridge(j,t))))
    for(const s of [-1,1]){
      const side=(j:number,t:number):Corner=>{
        const [z]=roof[j],a=deck(z,s),b=ridge(j,s)
        return [a[0]+(b[0]-a[0])*t+s*.026*sin(t*PI),a[1]+(b[1]-a[1])*t,z]
      }
      const pillar=i===0||i>=roof.length-2
      const band=(layer:Panels,lo:number,hi:number)=>layer.add([i,i+1].map(j=>[side(j,lo),side(j,hi)]),s===1)
      if(i===8){
        // The rear quarter light tapers into the broad painted C pillar.
        const top=side(i,.91),foot=side(i,0),corner=side(i+1,0)
        const end:Corner=[foot[0]+(corner[0]-foot[0])*.68,foot[1]+(corner[1]-foot[1])*.68,foot[2]+(corner[2]-foot[2])*.68]
        paint.add([[top,side(i,1)],[end,side(i+1,1)],[corner,side(i+1,1)]],s===1)
        glass.add([[foot,top],[end,end]],s===1)
        line([top,end],.011)
      }else if(pillar)band(paint,0,1)
      else{
        band(glass,0,.91)
        band(paint,.91,1)
      }
    }
  }
  for(const s of [-1,1]){
    const edge=roof.map((_,j)=>ridge(j,s))
    line(edge,.009)
    for(const span of [edge.slice(0,4),edge.slice(-3)]){
      paint.add(span.map(([x,y,z])=>[[x,y+.006,z],[x-s*.047,y+.008,z]]),s===1)
    }
    line(roof.map(([z])=>deck(z,s)),.012)
    for(const j of [1,5,8]){
      const [z]=roof[j],a=deck(z,s),b=ridge(j,s)
      line([a,b],j===5?.036:.012)
    }
    for(const z of [-.83,.12,1.04]){
      const row=sideAt(z,s)
      line(row.slice(1).reverse(),.003)
    }
    for(const z of [-.044,.871]){
      trim.box('rubber',s*flank(z),belt(z)-.124,z,.022,.034,.148,.009)
    }
    trim.box('rubber',s*.826,.946,-.737,.163,.038,.055,.015)
    trim.box('plastic',s*.918,.987,-.748,.176,.106,.096,.04)
    trim.box('mirror',s*.918,.987,-.698,.14,.074,.006,.003)
    line([[-.27+s*.29,.963,-.977],[s*.29,.964,-.982],[.27+s*.29,.957,-.98]],.008)
    line([-1.05,-1.35,-1.68,-1.98,-end].map(z=>{
      const [x,y,v]=deck(z,s*(.93+.32*(z+1.05)))
      return [x,y+.002,v] as Corner
    }),.003)
    line([1.455,1.65,1.85,end].map(z=>deck(z,s*.69)),.003)
    line([-.861,-.3,.24,.71].map(z=>[s*(flank(z)-.006),.407,z]),.004)
    trim.box('silver',s*.848,.711,-1,.011,.031,.074,.005)
  }
  // The sill trim follows the lower edge of the bumper.
  for(const endSign of [-1,1]){
    line(across.map(t=>{
      const x=t*(flank(end)-.007)
      return [x,endSign<0?.506:.52,endSign*(end-bend(x)-.005)]
    }))
  }
  for(const j of [0,3,8,10])line(across.map(t=>ridge(j,t)),.009)
  // The split grille and separate lower scoops sit below the bonnet.
  const grille=(w:number,h:number,depth:number)=>{
    const rows=run(10).map(v=>across.map(u=>{
      const x=u*w*(.913+.087*v-.083*(2*v-1)**6)
      return [x,.613+h*(2*v-1),-end+bend(x)-depth] as Corner
    }))
    const surface=new Panels()
    surface.add(rows)
    return surface.geometry()
  }
  trim.add(grille(.371,.123,.004),'chrome')
  trim.add(grille(.353,.103,.008),'void')
  for(let i=-3;i<=3;i++)trim.box('plastic',0,.616+i*.024,-end-.009,.614,.007,.006)
  trim.box('chrome',0,.617,-end-.014,.707,.034,.016,.007)
  trim.box('rubber',0,.277,-end,.66,.074,.018,.008)
  for(const s of [-1,1] as const){
    trim.add(new T.BoxGeometry(.226,.083,.028).rotateY(-s*.26).translate(s*.552,.301,-end+.046),'rubber')
    // Subdivide the lenses so their outer corners follow the curved panel.
    function lens(look:'headlamp'|'white'|'red',endSign:1|-1,top:number,bottom:number,a:number,b:number,c:number,d:number){
      const edge=(x:number,y:number):Corner=>[s*x,y,endSign*(end-bend(x)+.007)]
      const g=new T.PlaneGeometry(1,1,12,6),p=g.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.5,v=p.getY(i)+.5
        const x=(c+u*(d-c))*(1-v)+(a+u*(b-a))*v
        const y=bottom+v*(top-bottom)
        p.setXYZ(i,...edge(x,y))
      }
      trim.add(lampFace(g,endSign),look)
      line([edge(a,top),edge(c,bottom)],.005)
      line([edge(b,top),edge(d,bottom)],.005)
    }
    lens('headlamp',-1,.716,.553,.466,.724,.391,.746)
    trim.lens('flasher',s*.692,.665,-end+bend(.692)-.015,.061,.064,-1,'chrome',.01,-s*.48)
    lens('red',1,.903,.794,.54,.666,.499,.747)
    lens('white',1,.794,.748,.499,.747,.484,.759)
    lens('red',1,.748,.622,.484,.759,.435,.773)

    const label=plate(fleetPlates[name])
    label.position.set(0,s<0?.411:.697,s*(end+.015))
    if(s<0)label.rotation.y=PI
    trim.box('rubber',0,label.position.y,s*(end+.003),.508,.12,.016,.006)
    car.add(label)
    for(const z of [-front,rear]){
      const pivot=new T.Group(),wheel=new T.Mesh(wheelGeometry('classic',radius,.185),fittingMaterial())
      pivot.name='Wheel'+(z<0?'Front':'Rear')+(s<0?'Left':'Right')
      pivot.position.set(s*track,radius,z)
      if(s<0)wheel.rotation.y=PI
      wheel.castShadow=wheel.receiveShadow=true
      pivot.add(wheel)
      car.add(pivot)
    }
  }
  line([[-.49,.615,2.122],[-.43,.55,2.134],[0,.544,2.153],[.43,.55,2.134],[.49,.615,2.122]])
  trim.box('chrome',0,.79,end-.003,.536,.016,.018)
  trim.box('red',0,1.033,1.38,.205,.027,.022)
  car.add(paint.mesh(),glass.mesh(true),trim.mesh())
  return car
}
