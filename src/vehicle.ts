import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parkedLadas,ladaReady} from './parkedLada.ts'
import * as T from 'three'
const up=new T.Vector3(0,1,0),v=new T.Vector3(),q=new T.Quaternion()
const cube=new T.BoxGeometry()
const scale=new T.Vector3()
type Fit=[number,number,number,number]
type Ring=number[][]
const mirror=(half:Ring):Ring=>[...half,[1,0],...half.map(([y,z])=>[y,-z]).reverse()]
const boxy=mirror([[0,-.87],[.14,-1],[.76,-.98],[.97,-.83]])
// Lower body: tucked sill, upright door skin and a crease at the belt
// before the deck rolls over. Lada 2104/2105 sides are nearly flat.
const flank=mirror([[0,-.86],[.05,-.95],[.16,-.985],[.45,-1],[.7,-1],[.76,-.992],[.86,-.955],[.95,-.87],[.99,-.7],[1,-.4]])
function shell(profiles:Fit[],ring:Ring=boxy){
  const positions:number[]=[],idx:number[]=[],n=ring.length
  for(const [x,w,base,h] of profiles){
    const i=positions.length/3
    for(const [dy,dz] of ring)positions.push(x,base+h*dy,w*dz)
    if(i)for(let j=0;j<n;j++){
      const a=i+j,b=i+(j+1)%n
      idx.push(a,a-n,b,b,a-n,b-n)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals()
  // Separate cap vertices keep the nose and tail flat instead of smearing
  // the side normals across them.
  const end=positions.length-3*n,cap:number[]=[...positions.slice(0,3*n),...positions.slice(end)],faces:number[]=[]
  for(let i=1;i<n-1;i++)faces.push(0,i,i+1,n,n+i+1,n+i)
  const c=new T.BufferGeometry()
  c.setAttribute('position',new T.Float32BufferAttribute(cap,3));c.setIndex(faces);c.computeVertexNormals()
  return mergeGeometries([g,c])
}
const sedan=shell([[-2.23,.72,.25,.51],[-2.08,.876,.21,.63],[-1.68,.91,.19,.69],[-.94,.91,.18,.69],[.89,.9,.19,.65],[1.74,.881,.21,.59],[2.13,.79,.22,.48],[2.18,.66,.29,.32]],flank)
const cabin=shell([[-1.62,.836,.78,.06],[-.91,.744,.79,.58],[-.67,.724,.79,.64],[.44,.726,.79,.62],[.64,.741,.79,.56],[1.36,.829,.77,.056]])
const wagon=shell([[-2.09,.79,.78,.14],[-1.89,.765,.79,.62],[-1.68,.715,.79,.71],[.44,.712,.79,.69],[.68,.744,.8,.61],[1.36,.829,.77,.056]])
// Short high-roof shuttle proportions from the September 2015 avenue
// photograph. Keep the overhangs within the same swept collision hull.
const shuttle=shell([[-2.27,.88,.29,.68],[-2.16,.968,.214,.772],[1.59,.968,.214,.766],[2.09,.93,.242,.635],[2.226,.857,.28,.483]])
const saloon=shell([[-2.264,.881,.884,1.18],[-2.16,.949,.88,1.38],[.971,.943,.88,1.38],[1.21,.926,.884,1.27],[1.915,.897,.854,.092]])
// Each roof follows its own window profile. Merge the pillars once so
// parked rows still use a single instance batch per style and page.
function surround(estate:boolean){
  const pieces:T.BufferGeometry[]=[]
  function bar(a:T.Vector3,b:T.Vector3,width:number,depth:number){
    const mid=a.clone().lerp(b,.5),axis=b.clone().sub(a)
    pieces.push(new T.BoxGeometry(width,axis.length(),depth)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize())).translate(mid.x,mid.y,mid.z))
  }
  for(const sign of [-1,1]){
    const top=new T.Vector3(.55,estate?1.43:1.381,.675*sign)
    const back=new T.Vector3(estate?-1.78:-.805,estate?1.446:1.37,.675*sign)
    const foot=new T.Vector3(1.305,.814,.776*sign)
    bar(foot,top,.055,.095)
    bar(top,back,.059,.113)
    bar(back,new T.Vector3(estate?-2.026:-1.568,.835,.784*sign),estate?.099:.114,.116)
    bar(new T.Vector3(estate?-2.025:-1.569,.836,.791*sign),foot,.034,.042)
  }
  return mergeGeometries(pieces)
}
const sedanFrame=surround(false),wagonFrame=surround(true)
const roof=shell([[-.84,.651,1.37,.024],[-.73,.715,1.369,.069],[.44,.709,1.366,.064],[.59,.658,1.354,.025]])
const lathe=(points:number[][],segments:number)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments).rotateX(Math.PI/2)
const shoulder=lathe([[.185,-.109],[.281,-.107],[.309,-.088],[.315,-.065],[.315,.065],[.309,.088],[.281,.107],[.185,.109]],24)
// Pressed steel wheel: rolled lip, a dished face and a domed centre cap.
const rim=lathe([[.198,.104],[.207,.113],[.19,.116],[.168,.098],[.15,.084],[.118,.08],[.1,.086]],18)
const cap=lathe([[.1,.086],[.092,.1],[.07,.112],[.035,.118],[0,.119]],12)
const tire=new T.CylinderGeometry(.315,.315,.21,12,1).rotateX(Math.PI/2)
const disc=new T.CylinderGeometry(.19,.19,.02,10,1).rotateX(Math.PI/2).translate(0,0,.1)
const finish=new T.MeshStandardMaterial({metalness:.32,roughness:.32,side:T.DoubleSide})
const enamel=new T.MeshPhysicalMaterial({metalness:.22,roughness:.31,clearcoat:.68,clearcoatRoughness:.19,side:T.DoubleSide,vertexColors:true})
// Lenses, plates and bright metal share one batch; rubber, plastic, tyres
// and arch liners the other. Vertex colours carry the part colour.
const gloss=new T.MeshStandardMaterial({metalness:.42,roughness:.24,side:T.DoubleSide,vertexColors:true})
const matte=new T.MeshStandardMaterial({metalness:.04,roughness:.82,side:T.DoubleSide,vertexColors:true})
// Tinted glass: dark body colour, reflections come from the clearcoat's
// Fresnel term so the sky shows at grazing angles, not straight through.
const windscreen=new T.MeshPhysicalMaterial({metalness:0,roughness:.06,ior:1.53,clearcoat:1,clearcoatRoughness:.04,side:T.DoubleSide})
const rubber=new T.MeshStandardMaterial({roughness:.86,side:T.DoubleSide})
const coats=new Map<T.BufferGeometry,T.Material>([[cabin,windscreen],[wagon,windscreen],[saloon,windscreen],[plain(shuttle,0xffffff),enamel],[shoulder,rubber],[tire,rubber]])
// Use the existing panorama, but expose it for glossy glass rather than
// diffuse masonry. Keep twilight and weather in sync with the sky.
export function carReflections(sky:T.Texture,brightness:number,rotation:number){
  enamel.envMap=sky
  enamel.envMapIntensity=brightness*.54
  enamel.envMapRotation.y=rotation
  windscreen.envMap=sky
  windscreen.envMapIntensity=brightness*1.2
  windscreen.envMapRotation.y=rotation
}
function plain(g:T.BufferGeometry,c?:number){
  g=g.index?g:mergeGeometries([g])
  g.deleteAttribute('uv')
  if(c!==undefined){
    const col=new T.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3)
    for(let i=0;i<n;i++)col.toArray(a,i*3)
    g.setAttribute('color',new T.BufferAttribute(a,3))
  }
  return g
}
// Part: colour, centre, size, yaw. Mirrored to the other side when z≠0,
// unless listed in `solo`.
type Part=[c:number,x:number,y:number,z:number,l:number,h:number,d:number,r?:number]
const box=([c,x,y,z,l,h,d,r=0]:Part,s=1)=>plain(new T.BoxGeometry(l,h,d).rotateY(r*s).translate(x,y,z*s),c)
function kit(parts:Part[],extra:T.BufferGeometry[],solo:Part[]=[]){
  const pieces=[...extra,...solo.map(p=>box(p))]
  for(const p of parts)for(const s of p[3]?[1,-1]:[1])pieces.push(box(p,s))
  return mergeGeometries(pieces)
}
const wheelBase=[-1.4,1.34],hubZ=.848
const place=(g:T.BufferGeometry,c:number,x:number,y:number,z:number,flip=false)=>{
  const out=plain(g.clone(),c)
  if(flip)out.rotateY(Math.PI)
  return out.translate(x,y,z)
}
const each=(f:(x:number,s:number)=>T.BufferGeometry[])=>wheelBase.flatMap(x=>[1,-1].flatMap(s=>f(x,s)))
// Dark opening behind each tyre: a half disc carried down to the sill.
const archShape=new T.Shape().moveTo(-.385,-.14).lineTo(-.385,0).absarc(0,0,.385,Math.PI,0,true).lineTo(.385,-.14).lineTo(-.385,-.14)
const arch=new T.ShapeGeometry(archShape,10)
const archZ=(x:number)=>x>0?.894:.913
function lip(x:number,s:number){
  const points=[new T.Vector3(-.39,-.13,0)]
  for(let i=0;i<=12;i++){const a=Math.PI*(1-i/12);points.push(new T.Vector3(Math.cos(a)*.39,Math.sin(a)*.39,0))}
  points.push(new T.Vector3(.39,-.13,0))
  return plain(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.013,5)).translate(x,.32,s*(archZ(x)+.004))
}
const plateChars:Part[]=[]
for(let j=0;j<7;j++)plateChars.push([0x34353a,0,0,-.19+j*.05+(j>1?.02:0)+(j>5?.02:0),.004,.058,.028])
// Front and rear lamps, plates, bumpers and side trim. `near` adds lens
// sections, chrome, seams, wipers and stamped wheels for close rows.
function trim(estate:boolean,near:boolean){
  const bright:Part[]=[
    [0xc9c9c3,2.243,.355,0,.07,.095,1.56],[0xc9c9c3,-2.268,.345,0,.07,.095,1.56],
    [0xe6e6df,2.29,.352,0,.01,.11,.52],[0xe6e6df,-2.238,.52,0,.01,.11,.52],
    [0xe9e8e0,2.19,.556,.5,.014,.118,.3],[0xd9862e,2.19,.556,.705,.014,.118,.07],
    [0xa8a7a1,2.188,.62,0,.014,.012,.7],[0xa8a7a1,2.188,.492,0,.014,.012,.7],
  ]
  // Ukrainian plates: blue band on the viewer's left, front and rear.
  const solo:Part[]=[[0x2b4fa0,2.296,.352,.232,.004,.1,.04],[0x2b4fa0,-2.244,.52,-.232,.004,.1,.04]]
  const dark:Part[]=[
    [0x1c1d1f,2.281,.358,0,.014,.034,1.5],[0x1c1d1f,-2.306,.348,0,.014,.034,1.5],
    [0x1c1d1f,2.17,.355,.815,.18,.095,.08],[0x1c1d1f,-2.19,.345,.82,.18,.095,.08],
    [0x161718,2.172,.555,0,.03,.12,.66],[0x202122,2.158,.556,.52,.06,.15,.42],
    [0x17181a,-.03,.262,.885,1.95,.07,.03],
    [0x1b1c1e,-.11,1.067,.79,.075,.58,.05],
    [0x1f2225,.83,.965,.95,.13,.09,.16,-.23],
  ]
  if(estate){
    // VAZ-2104: tall corner lamps either side of the tailgate opening.
    dark.push([0x1b1b1c,-2.233,.58,.655,.012,.34,.14],[0x383733,-.61,1.538,.54,1.83,.058,.055],[0x292b2c,-1.04,1.08,.771,.078,.68,.066])
    bright.push([0xa3141a,-2.241,.66,.655,.01,.17,.11],[0xd57a22,-2.241,.535,.655,.01,.07,.11],[0xe8e2d8,-2.241,.465,.655,.01,.06,.11])
  }else{
    dark.push([0x1b1b1c,-2.233,.625,.525,.012,.16,.41])
    if(near)bright.push([0x8e1218,-2.241,.625,.385,.01,.13,.085],[0xe8e2d8,-2.241,.625,.47,.01,.13,.065],[0xd57a22,-2.241,.625,.55,.01,.13,.075],[0xa3141a,-2.241,.625,.652,.01,.13,.11])
    else bright.push([0xa3141a,-2.241,.625,.56,.01,.13,.3],[0xd57a22,-2.241,.625,.385,.01,.13,.06])
  }
  const shine:T.BufferGeometry[]=[],extra:T.BufferGeometry[]=[]
  for(const x of wheelBase)for(const s of [1,-1])extra.push(place(arch,0x0d0d0e,x,.32,s*archZ(x)))
  if(near){
    bright.push(
      // Chrome lamp bezels, grille bars, belt mouldings and door handles.
      [0xb9b8b2,2.194,.618,.535,.01,.01,.37],[0xb9b8b2,2.194,.494,.535,.01,.01,.37],[0xb9b8b2,2.194,.556,.352,.01,.13,.01],[0xb9b8b2,2.194,.556,.743,.01,.13,.01],
      [0x9c9b95,2.19,.528,0,.01,.008,.64],[0x9c9b95,2.19,.556,0,.01,.008,.64],[0x9c9b95,2.19,.584,0,.01,.008,.64],
      [0xb0b0aa,-.14,.776,.908,2.9,.016,.012],
      [0xb5b4ae,0,.725,.914,.16,.028,.02],[0xb5b4ae,-.97,.725,.916,.15,.028,.02],
      [0x8a959c,.762,.965,.95,.01,.07,.13,-.23],
      [0xd9862e,1.78,.62,.892,.05,.024,.012],
      [0xe0ddd0,2.08,.69,.62,.01,.01,.01],
    )
    for(const z of [.41,.5,.59])bright.push([0xcfcdc3,2.198,.556,z,.004,.1,.006])
    for(const x of [2.297,-2.245])for(const [c,,,z,l,h,d] of plateChars)solo.push([c,x,x>0?.352:.52,x>0?z:-z,l,h,d])
    dark.push(
      [0x1e1e20,.84,.555,.904,.008,.44,.006],[0x1e1e20,-.17,.53,.914,.008,.48,.006],[0x1e1e20,-1.06,.56,.914,.008,.42,.006],
      [0x323236,.85,.935,.87,.1,.04,.1],
      [0x141516,1.27,.84,.22,.03,.012,.46,.1],[0x141516,1.27,.84,-.34,.03,.012,.46,.1],
      [0x2a2b2d,2.153,.325,.63,.099,.106,.357],[0x2a2b2d,-2.226,.335,.628,.091,.098,.389],
    )
    if(!estate){
      // Rear screen heater lines.
      for(let j=1;j<6;j++)dark.push([0x121315,-1.571+j*.093,.874+j*.068,0,.016,.006,1.3-j*.027])
    }
    extra.push(...each((x,s)=>[place(shoulder,0x1a1a1b,x,.32,s*hubZ)]))
    shine.push(...each((x,s)=>[
      place(rim,0x9a9b96,x,.32,s*hubZ,s<0),
      place(cap,0xc8c8c2,x,.32,s*hubZ,s<0),
      ...Array.from({length:6},(_,k)=>{
        const a=k*Math.PI/3
        return plain(new T.BoxGeometry(.028,.042,.012).rotateZ(a).translate(Math.sin(a)*.134,Math.cos(a)*.134,.083),0x202021).rotateY(s<0?Math.PI:0).translate(x,.32,s*hubZ)
      }),
    ]))
  }else{
    extra.push(...each((x,s)=>[place(tire,0x1a1a1b,x,.32,s*hubZ)]))
    shine.push(...each((x,s)=>[place(disc,0x96978f,x,.32,s*hubZ,s<0)]))
  }
  const [a,b]=[kit(bright,shine,solo),kit(dark,extra)]
  coats.set(a,gloss).set(b,matte)
  return [a,b]
}
// Painted shell, pillars and roof in one batch. The vertex colour greys
// the sills and lower doors as road grime; the paint itself is per car.
function body(estate:boolean,near:boolean){
  const parts=[plain(sedan),plain(estate?wagonFrame:sedanFrame)]
  if(estate){
    parts.push(plain(new T.BoxGeometry(2.31,.042,1.28).translate(-.58,1.487,0)))
    for(const s of [-1,1])parts.push(plain(new T.BoxGeometry(.136,.6,.086).translate(-1.874,1.09,s*.757)))
  }else parts.push(plain(roof))
  if(near)for(const x of wheelBase)for(const s of [1,-1])parts.push(lip(x,s))
  const g=mergeGeometries(parts),p=g.attributes.position,a=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
    const t=Math.min(1,Math.max(0,(p.getY(i)-.2)/.34))
    a.set([.8+.2*t,.78+.22*t,.73+.27*t],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(a,3))
  coats.set(g,enamel)
  return g
}
const styles=new Map<string,T.BufferGeometry[]>()
function style(estate:boolean,near:boolean){
  const key=`${estate}${near}`
  if(!styles.has(key))styles.set(key,[body(estate,near),estate?wagon:cabin,...trim(estate,near)])
  return styles.get(key)!
}
// Period mix for 2015 Zaporizhzhia: whites, silvers and dark greys lead,
// then Soviet-era reds, blues, beige and green. Repeats weight the draw.
const paints=[0xe9e7df,0xe9e7df,0xa9adb0,0xa9adb0,0x4a4d52,0x1d1e21,0x3b2437,0x6e1a22,0x8a2a28,0x1f2f4a,0x2b5a63,0xc9b991,0x3d4a32,0x5d84a3,0xb2451f,0xd8c88a]
export type Parked=[x:number,y:number,z:number,yaw:number,grade:number,paint:number,roll?:number,variant?:number]
export function cars(data:Parked[],detail=false,near=false,minibus=false){
  const out=new T.Group(),bins=new Map<T.BufferGeometry,[T.Matrix4,T.Color][]>()
  const classics:[T.Matrix4,number][]=[]
  for(const [x,y,z,a,grade,n,roll=0,variant] of data){
    const paint=paints[Math.floor(n*paints.length)]
    const root=new T.Matrix4().makeRotationFromEuler(new T.Euler(roll,a,grade,'YZX')).setPosition(x,y,z)
    // Limit the full 20k-triangle model to two per nearby page. The three
    // hand-placed cars at No. 6 keep their authored shape and finish.
    if(near&&variant!==undefined&&variant>.68&&variant<.85&&classics.length<2&&ladaReady()){
      classics.push([root,paint])
      continue
    }
    const estate=variant!==undefined&&variant<.36
    if(variant!==undefined&&variant>.85)root.scale(new T.Vector3(.89,.98,.93))
    const add=(g:T.BufferGeometry,c:number|T.Color,x=0,y=0,z=0,l=1,h=1,d=1,rot=0)=>{
      if(!bins.has(g))bins.set(g,[])
      bins.get(g)!.push([new T.Matrix4().compose(v.set(x,y,z),q.setFromAxisAngle(up,rot),scale.set(l,h,d)).premultiply(root),new T.Color(c)])
    }
    if(minibus){
      add(shuttle,paint);add(saloon,0x1c2227)
      add(cube,paint,-.516,2.236,0,3.141,.165,1.704)
      add(cube,paint,-.53,2.325,0,3.024,.052,1.339)
      add(cube,paint,-2.252,1.507,0,.068,1.19,.068)
      add(cube,0x333438,-2.249,.348,0,.126,.145,1.79)
      add(cube,0x1a1d22,2.194,.601,0,.081,.232,.669)
      add(cube,0x242529,2.143,.57,0,.11,.157,.59)
      for(const s of [-1,1]){
        add(cube,paint,-.51,2.104,s*.804,3.268,.198,.16)
        add(cube,paint,-.326,1.016,s*.933,3.754,.298,.064)
        for(const [x,width] of [[-2.144,.15],[-1.118,.06],[-.22,.113],[.868,.057]]){
          add(cube,paint,x,1.546,s*.883,width,.984,.145)
        }
        add(cube,0x151922,-.511,1.156,s*.95,3.28,.045,.034)
        add(cube,0x17191b,-.196,.694,s*.971,3.89,.082,.025)
        add(cube,0x202328,-.288,.985,s*.982,.185,.067,.041)
        add(cube,paint,-.199,.71,s*.959,.037,.482,.042)
        add(cube,0xb11c0d,-2.242,.804,s*.787,.093,.512,.157)
        add(cube,0x292b2e,1.389,1.131,s*.981,.151,.205,.124)
        for(let j=0;j<9;j++){
          const x=1.08+j*.085,y=2.092-j*.131
          add(cube,paint,x,y,s*(.851+.006*j),.109,.177,.077)
        }
        add(cube,0x191a1e,0,.305,s*hubZ,4.21,.074,.076)
        add(cube,0xb5140c,-2.211,.64,s*.56,.098,.164,.391)
        add(cube,0xffedd6,2.126,.564,s*.547,.122,.152,.378)
        add(cube,0xe4e5da,s*2.192,.408,0,.09,.126,.49)
        for(const dx of wheelBase){
          add(near||detail?shoulder:tire,0x19191a,dx,.32,s*hubZ)
          add(rim,0x979690,dx,.32,s*hubZ,1,1,1,s<0?Math.PI:0)
        }
      }
      continue
    }
    const [shellG,glassG,brightG,darkG]=style(estate,near||detail)
    // Fade and dust vary a little per car around the catalogue colour.
    const k=n*977%1,tone=new T.Color(paint).offsetHSL(0,-.06*k,(k-.6)*.04)
    add(shellG,tone);add(glassG,0x1e252b);add(brightG,0xffffff);add(darkG,0xffffff)
  }
  if(classics.length)out.add(parkedLadas(classics))
  for(const [g,list] of bins){
    const body=coats.get(g)===enamel
    const m=new T.InstancedMesh(g,coats.get(g)??finish,list.length)
    list.forEach(([tr,c],i)=>{m.setMatrixAt(i,tr);m.setColorAt(i,c)})
    if(body&&!detail)m.name="parked-body"
    m.castShadow=m.receiveShadow=true
    out.add(m)
  }
  return out
}
