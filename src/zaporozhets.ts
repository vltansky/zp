import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {coat,plate} from './carFinish.ts'
import {fleetPlates} from './regPlates.ts'

type Point=[number,number,number]
const {PI,sin,cos}=Math
// Bundle stationary details by finish. The traffic renderer allocates a
// separate instance pool for each geometry, including the four moving hubs.
function parts(){
  const shapes:T.BufferGeometry[]=[]
  function add(g:T.BufferGeometry){
    shapes.push(g.index?g.toNonIndexed():g)
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,r=0){
    add((r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)).translate(x,y,z))
  }
  function line(points:Point[],r:number){
    const path=new T.CurvePath<T.Vector3>()
    for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])))
    add(new T.TubeGeometry(path,Math.max(points.length*2,Math.ceil(path.getLength()/.045)),r,6))
  }
  function disc(x:number,y:number,z:number,r:number,h:number){
    add(new T.CylinderGeometry(r,r,h,36).rotateX(PI/2).translate(x,y,z))
  }
  function mesh(color:number,roughness:number,metalness=0){
    const m=new T.Mesh(mergeGeometries(shapes),new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide}))
    m.castShadow=m.receiveShadow=true
    return m
  }
  return {add,box,line,disc,mesh}
}

// Sections run from nose to tail. Keep separate normals at the creases
// where the steel belt turns into the hood or the recessed wheel wells.
function skin(rows:Point[][]){
  const g=new T.BufferGeometry(),indices:number[]=[]
  const n=rows[0].length
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(rows.length*n*2),2))
  for(let i=1;i<rows.length;i++)for(let j=1;j<n;j++){
    const k=i*n+j
    indices.push(k-n-1,k-n,k,k-n-1,k,k-1)
  }
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

function wheel(){
  const tyre=parts(),rim=parts(),holes=parts()
  function spin(layer:ReturnType<typeof parts>,profile:[number,number][]){
    layer.add(new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),48).rotateZ(-PI/2))
  }
  spin(tyre,[[.146,-.079],[.222,-.084],[.265,-.076],[.282,-.06],[.287,-.048],[.287,.048],[.282,.06],[.265,.076],[.224,.085],[.161,.081],[.146,.072]])
  for(const r of [.182,.245,.252])tyre.add(new T.TorusGeometry(r,.0025,5,44).rotateY(PI/2).translate(.083,0,0))
  spin(rim,[[0,-.068],[.162,-.068],[.17,.082],[.159,.091],[.145,.066],[.106,.077],[.09,.078],[0,.079]])
  const cap=parts()
  spin(cap,[[0,.076],[.107,.078],[.11,.092],[.102,.097],[.083,.111],[.05,.121],[0,.126]])
  for(let i=0;i<4;i++){
    const a=i*PI/2
    holes.add(new T.CylinderGeometry(.011,.011,.016,6).rotateZ(PI/2).translate(.078,.125*cos(a),.125*sin(a)))
  }
  const group=new T.Group()
  group.add(tyre.mesh(0x242327,.86),rim.mesh(0xf5f1df,.37,.19),holes.mesh(0x343436,.62),cap.mesh(0xc9cfcc,.24,.56))
  return group
}

// PaPaKo's Warsaw profile, 2014-05-10. Wheel centres are 576 pixels
// apart. Preserve the factory axle spacing and fit the sheet metal to it.
const front=-1.1625,rear=.9975
type Layer=ReturnType<typeof parts>
function bottom(z:number){
  const f=(z-front)/.353,b=(z-rear)/.365
  if(Math.abs(f)<=1)return .275+.336*Math.sqrt(Math.max(0,1-f*f))
  if(Math.abs(b)<=1)return .252+.198*Math.pow(Math.max(0,1-b**6),.42)
  return .237+.105*Math.max(0,Math.abs(z)-1.34)/.46
}
const width=(z:number)=>.745-.008*z*z-.054*Math.max(0,(Math.abs(z)-1.653)/.15)**2
const belt=(z:number)=>.759-.007*z*z
const deck=(z:number)=>.86-.092*Math.max(0,Math.abs(z)-1.56)**2/.24**2-.021*Math.max(0,-z-.88)
// Crowned lid surface with the raised centre panel of both lids.
function lid(x:number,z:number){
  const f=x/(width(z)-.084)
  return deck(z)+(.018+(Math.abs(f)<.59?.009:0))*(1-f*f)
}
function flank(z:number,y:number){
  const crown=.016*Math.exp(-(((y-.616)/.087)**2))
  return width(z)-.019+crown-.038*Math.max(0,(.47-y)/.25)**2
}

function bodywork(paint:Layer,rubber:Layer,chrome:Layer,amber:Layer){
  const stations=new Set([-1.8,-1.795,-1.78,-1.76,-1.72,-1.68,-1.64,-.85,.18,1.08,1.6,1.66,1.71,1.75,1.78,1.795,1.8])
  for(let j=-35;j<=35;j++)stations.add(j/20)
  for(const axle of [front,rear]){
    const radius=axle===front?.353:.365
    for(let i=0;i<=28;i++)stations.add(axle-radius*cos(i*PI/28))
  }
  const zs=[...stations].sort((a,b)=>a-b)
  for(const s of [-1,1]){
    const side:Point[][]=[],inner:Point[][]=[]
    for(const z of zs){
      const x=width(z),y=belt(z),h=deck(z),low=bottom(z)
      const row:Point[]=[]
      for(const level of [low,.31,.41,.461,.478,.499,.559,.616,.681,y-.034]){
        if(level<low)continue
        const crease=level===.478?.009:level===.461?-.005:0
        row.push([s*(flank(z,level)+crease),level,z])
      }
      // All sections need the same number of samples, even over the
      // front arch where the lower character line disappears.
      while(row.length<10)row.unshift(row[0])
      row.push([s*(x-.018),y-.019,z],[s*x,y-.006,z],[s*x,y+.005,z],
        [s*(x-.013),y+(h-y)*.48,z],[s*(x-.038),y+(h-y)*.78,z],[s*(x-.084),h,z])
      side.push(row)
      inner.push([row[0],[s*.49,low+.014,z]])
    }
    paint.add(skin(side));rubber.add(skin(inner))
    chrome.line(zs.map(z=>[s*width(z),belt(z),z]),.007)
    rubber.line(zs.map(z=>[s*(width(z)-.006),belt(z)-.011,z]),.005)
    for(const axle of [front,rear]){
      const lip:Point[]=[]
      for(const z of zs)if(Math.abs(z-axle)<(axle===front?.354:.366)){
        const y=bottom(z)
        lip.push([s*flank(z,y),y+.005,z])
      }
      paint.line(lip,.009)
      rubber.box(s*.609,.223,axle+.364,.193,.191,.012,.005)
    }
    const seam:Point[]=[]
    for(const [z,y] of [[-.847,.84],[-.859,.756],[-.867,.615],[-.861,.466],[-.834,.364],[-.812,.327],[-.775,.307],[-.731,.301],[.075,.301],[.12,.309],[.149,.332],[.161,.368],[.161,.47],[.161,.62],[.161,.75],[.161,.815],[.161,.851]]){
      seam.push([s*(y>.74?width(z)-Math.max(0,y-.76)*.57:flank(z,y)+.003),y,z])
    }
    rubber.line(seam,.004)
    rubber.box(s*.727,.806,.056,.016,.024,.145,.008)
    chrome.box(s*.739,.813,.052,.025,.019,.153,.008)
    chrome.box(s*.738,.798,.113,.026,.03,.021,.009)
    // The pressed cooling louvres are below the waist, behind the axle.
    // A dark recess behind the blades keeps the 968M intake readable
    // at traffic range, where the thin slats alone blend into the paint.
    for(let i=0;i<6;i++){
      const z=1.14+i*.075
      rubber.box(s*(flank(z+.037,.614)+.001),.614,z+.037,.004,.098,.077)
    }
    for(let i=0;i<12;i++){
      const z=1.151+i*.034
      const x=flank(z,.615)
      rubber.box(s*(x+.004),.614,z,.008,.084,.012)
      paint.add(new T.BoxGeometry(.013,.087,.026).rotateY(-s*.4).translate(s*(x+.004),.614,z+.019))
    }
    amber.add(new T.CylinderGeometry(.019,.019,.015,16).rotateZ(PI/2).translate(s*flank(-1.618,.612),.612,-1.618))
  }
  for(const end of [-1,1]){
    const section=zs.filter(z=>end<0?z<=-.85:z>=1.08)
    paint.add(skin(section.map(z=>[-1,-.94,-.76,-.62,-.6,-.57,-.52,0,.52,.57,.6,.62,.76,.94,1].map(f=>{
      const ridge=Math.abs(f)<.59?.009:0
      return [f*(width(z)-.084),deck(z)+(.018+ridge)*(1-f*f),z]
    }))))
    for(const s of [-1,1])rubber.line(section.map(z=>[s*(width(z)-.084),deck(z),z]),.003)
    // Close the change in curvature from the crowned deck to the
    // flat light panel at both ends, including the outward lip.
    const seam:Point[]=[],join:Point[]=[]
    for(const f of [-1,-.94,-.76,-.62,-.6,-.57,-.52,0,.52,.57,.6,.62,.76,.94,1]){
      const z=end*1.8,x=f*(width(z)-.084)
      seam.push([x,deck(z)+(.018+(Math.abs(f)<.59?.009:0))*(1-f*f),z])
      join.push([x,deck(z)-.005,z-end*.001])
    }
    paint.add(skin([seam,join]))
    const face:Point[][]=[]
    for(const f of [-1,-.96,-.89,-.8,-.57,-.32,0,.32,.57,.8,.89,.96,1]){
      const x=f*width(1.8),z=end*(1.82-.021*f**6)
      face.push([[x*.934,.332,z-end*.046],[x*.979,.396,z-end*.009],[x,.462,z],[x,.49,z],
        [x,.528,z-end*.013],[x,.642,z-end*.019],[x,.703,z-end*.012],[x,.737,z],[x*.945,deck(end*1.8),end*1.798]])
    }
    paint.add(skin(face))
    chrome.line(face.map(row=>row[7]),.007)
  }
  // Transverse gaps close both lids; the side gaps follow `section` above.
  for(const z of [-1.742,-.957,1.128,1.748]){
    const seam:Point[]=[]
    for(let i=0;i<=24;i++){
      const x=(i/12-1)*(width(z)-.084)
      seam.push([x,lid(x,z)+.001,z])
    }
    rubber.line(seam,.003)
  }
  rubber.box(0,.333,0,1.016,.201,3.236,.064)
  for(let i=0;i<3;i++)for(let j=0;j<9;j++){
    rubber.box((i-1)*.168+(j-4)*.016,.887,-.921,.009,.004,.041)
  }
  for(const x of [-.482,-.264])for(const z of [1.435,1.576])for(let j=-5;j<=5;j++){
    const u=x+j*.017
    const vents:Point[]=[]
    for(let i=0;i<8;i++){
      const t=z+i*.016
      vents.push([u,deck(t)+(.018+(Math.abs(u)<.39?.009:0))*(1-(u/(width(t)-.084))**2)+.002,t])
    }
    rubber.line(vents,.005)
  }
}

type Pair=[number,number]
function rounded(points:Pair[],r:number){
  const path=new T.Path()
  const corners=points.map(([x,y])=>new T.Vector2(x,y))
  for(const [i,p] of corners.entries()){
    const at=(offset:number)=>corners[(i+offset+points.length)%points.length].clone().sub(p).setLength(r).add(p)
    const a=at(-1),b=at(1)
    if(i===0)path.moveTo(a.x,a.y)
    else path.lineTo(a.x,a.y)
    path.quadraticCurveTo(p.x,p.y,b.x,b.y)
  }
  path.closePath()
  return path
}

function cabin(paint:Layer,rubber:Layer,chrome:Layer,glass:Layer){
  // Cut each opening out of a continuous steel panel. Duplicating a
  // glass shell underneath the pillars makes it flash through at oblique angles.
  function panel(outline:Pair[],panes:Pair[][],map:(u:number,v:number)=>Point,trim=false){
    const metal=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)))
    function surface(layer:Layer,shape:T.Shape){
      const g=new T.ShapeGeometry(shape,6),pos=g.attributes.position
      for(let i=0;i<pos.count;i++)pos.setXYZ(i,...map(pos.getX(i),pos.getY(i)))
      g.computeVertexNormals()
      layer.add(g)
    }
    for(const window of panes){
      const path=rounded(window,.073)
      metal.holes.push(path)
      const pts=path.getPoints(6)
      surface(glass,new T.Shape(pts))
      rubber.line(pts.map(p=>map(p.x,p.y)),.014)
      // The bright insert rides on the crown of the screen rubber, so
      // it is offset along the outward panel normal, not the pane plane.
      if(trim)chrome.line(pts.map(p=>{
        const o=new T.Vector3(...map(p.x,p.y))
        const n=new T.Vector3(...map(p.x+.01,p.y)).sub(o).cross(new T.Vector3(...map(p.x,p.y+.01)).sub(o)).normalize()
        if(n.dot(o.clone().sub(new T.Vector3(0,.9,.1)))<0)n.negate()
        return o.addScaledVector(n,.012).toArray()
      }),.0045)
    }
    surface(paint,metal)
  }
  const half=(y:number)=>.684-.228*(y-.84)
  for(const s of [-1,1]){
    const map=(z:number,y:number):Point=>[s*half(y),y,z]
    panel([[-.862,.834],[-.478,1.299],[.832,1.299],[1.095,.834]],[
      [[-.703,.884],[-.427,1.239],[.106,1.239],[.106,.884]],
      [[.188,.884],[.188,1.237],[.735,1.237],[.931,.884]]
    ],map)
    rubber.line([map(-.413,.882),map(-.413,1.238)],.009)
    chrome.line([map(-.42,.883),map(-.42,1.232)],.004)
    rubber.line([map(.158,.835),map(.148,1.291)],.004)
    chrome.line([map(-.694,.871),map(.108,.871)],.005)
    paint.line([map(-.853,.851),map(-.475,1.303),map(.828,1.303),map(1.084,.851)],.021)
    chrome.line([map(-.471,1.315),map(.827,1.315)],.007)
    paint.add(skin([-.862,-.76,-.5,0,.5,.8,1.095].map(z=>[map(z,.846),[s*.61,.867,z]])))
  }
  for(const end of [-1,1]){
    const map=(x:number,y:number):Point=>{
      const t=(y-.834)/.465
      return [x*half(y),y,end<0?-.862+.384*t:1.095-.263*t]
    }
    panel([[-1,.834],[-1,1.299],[1,1.299],[1,.834]],[[[-.926,.887],[-.916,1.253],[.916,1.253],[.926,.887]]],map,true)
    if(end<0)for(const offset of [-.358,.125]){
      rubber.line([[offset+.142,.876,-.85],[offset-.127,.94,-.798]],.009)
      rubber.line([[offset-.294,.928,-.804],[offset+.112,.95,-.786]],.009)
    }
  }
  const rows:Point[][]=[]
  for(let i=0;i<=22;i++){
    const z=.177-.655*cos(i*PI/22)
    const dome=.068*sin(i*PI/22)**.47
    rows.push([-1,-.986,-.963,-.91,-.77,-.5,0,.5,.77,.91,.963,.986,1].map(f=>{
      const rise=(1-f*f)**.38
      return [f*.587,1.299+(.004+dome)*rise,z]
    }))
  }
  paint.add(skin(rows))
  for(const end of [-1,1]){
    const z=end<0?-.478:.832
    const rim=rows[end<0?0:22]
    paint.add(skin([rim,rim.map(([x])=>[x,1.29,z+.007*end])]))
  }
  chrome.line([[-.677,.849,-.719],[-.765,.929,-.692]],.013)
  chrome.box(-.793,.945,-.69,.123,.091,.047,.02)
  rubber.box(-.793,.945,-.665,.109,.077,.007)
}

function fittings(paint:Layer,chrome:Layer,rubber:Layer,red:Layer,amber:Layer,bulb:Layer){
  for(const s of [-1,1]){
    chrome.box(0,.439,s*1.843,1.397,.073,.079,.028)
    for(const side of [-1,1]){
      rubber.box(side*.679,.436,s*1.774,.113,.086,.214,.027)
      // Rubber-faced overriders clear the plate and the tail lamps.
      chrome.box(side*.33,.448,s*1.884,.052,.138,.032,.012)
      rubber.box(side*.33,.448,s*1.9,.036,.114,.008,.004)
    }
    rubber.box(0,.442,s*1.884,1.22,.019,.006,.003)
    const x=s*.612
    paint.disc(x,.61,-1.793,.123,.098)
    rubber.disc(x,.61,-1.838,.113,.047)
    chrome.disc(x,.61,-1.858,.097,.012)
    chrome.add(new T.TorusGeometry(.106,.009,6,36).translate(x,.61,-1.862))
    bulb.disc(x,.61,-1.867,.088,.012)
    for(let i=-6;i<=6;i++)chrome.box(x+i*.012,.61,-1.874,.0018,.166*Math.sqrt(1-(i/7)**2),.002)
    rubber.box(s*.377,.582,-1.818,.145,.068,.031,.009)
    amber.box(s*.377,.582,-1.837,.132,.059,.023,.009)
    rubber.box(s*.489,.598,1.815,.371,.133,.038,.015)
    chrome.box(s*.489,.598,1.811,.385,.147,.036,.017)
    red.box(s*.439,.598,1.836,.259,.118,.022,.009)
    // Lens ribs break up the large red field as on the 968M lamp.
    for(const y of [.569,.598,.627])rubber.box(s*.439,y,1.848,.257,.003,.004)
    amber.box(s*.619,.598,1.836,.095,.118,.021,.009)
    bulb.box(s*.443,.576,1.849,.094,.069,.008,.004)
    rubber.add(new T.CylinderGeometry(.019,.022,.243,14).rotateX(PI/2).translate(s*.318,.264,1.727))
  }
  rubber.box(0,.582,-1.827,.627,.052,.019)
  chrome.box(0,.582,-1.839,.609,.029,.007)
  chrome.box(0,.793,-1.772,.07,.052,.018,.007)
  rubber.box(0,.793,-1.783,.056,.038,.006)
  chrome.box(0,.793,-1.787,.034,.008,.004)
  for(let i=-4;i<=4;i++)rubber.box(i*.029,.595,1.819,.014,.16,.007)
}

export function zaporozhets(){
  const car=new T.Group()
  car.name='ЗАЗ-968М Запорожець'
  const paint=parts(),chrome=parts(),rubber=parts(),glass=parts(),red=parts(),amber=parts(),bulb=parts()
  bodywork(paint,rubber,chrome,amber)
  cabin(paint,rubber,chrome,glass)
  fittings(paint,chrome,rubber,red,amber,bulb)
  const tyre=wheel()
  for(const s of [-1,1]){
    for(const z of [front,rear]){
      const pivot=tyre.clone()
      pivot.name='Wheel'+(z<0?'Front':'Rear')+(s<0?'Left':'Right')
      pivot.position.set(s*.614,.287,z)
      if(s<0)for(const child of pivot.children)child.rotation.y=PI
      car.add(pivot)
    }
    const tag=plate(fleetPlates['ЗАЗ-968М Запорожець'])
    tag.position.set(0,s<0?.338:.599,s<0?-1.847:1.838)
    if(s<0)tag.rotation.y=PI
    car.add(tag)
  }
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=96
  const c=canvas.getContext('2d')!
  c.fillStyle='#1a1d20';c.fillRect(0,0,512,96)
  c.fillStyle='#d5d4cf';c.font='italic bold 98px Arial';c.fillText('968М',15,82,480)
  const badge=new T.Mesh(new T.BoxGeometry(.165,.036,.004),new T.MeshStandardMaterial({map:new T.CanvasTexture(canvas)}))
  badge.rotation.y=PI;badge.position.set(.185,.582,-1.845)
  car.add(badge)
  const body=paint.mesh(0x299cdb,.32,.2),windows=glass.mesh(0x354555,.16,.28)
  body.material.name='ZAZ enamel';windows.material.name='Glass'
  windows.geometry.computeBoundingBox()
  coat(body.material,'paint');coat(windows.material,'glass')
  car.add(body,windows,chrome.mesh(0xe4e1d7,.21,.62),rubber.mesh(0x222224,.74),
    red.mesh(0xc01d0c,.2),amber.mesh(0xf47910,.22),bulb.mesh(0xe1e0cd,.18,.18))
  return {car,radius:.287}
}
