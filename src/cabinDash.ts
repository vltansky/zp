import {glassMotion,trafficGlass} from './trafficGlass.ts'
import type {windowProbes} from './reflections.ts'
import {boxProjection} from './boxProjection.ts'
import {ownSnow} from './snowCover.ts'
import {lightBody} from './bounceLight.ts'
import {cabins,furnish,type Cabin,type Live} from './cabinCars.ts'
import {cabinFinish} from './cabinFinish.ts'
import {screenPane} from './cabinGlass.ts'
import {cabinHands,type Arms} from './cabinHands.ts'
import {shadeCabin} from './cabinLight.ts'
import {dialAngle,dialSheet,type Dial} from './cabinDials.ts'
import {dashLive} from './cabinLive.ts'
import {gearStick} from './gearStick.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// What the driver sees from the seat. The cabins themselves are in
// cabinCars.ts; here they get their materials, needles, mirrors and trinkets.
// Windscreen lines were measured on each model by raycasts from the driver's
// eye; `bow` is how far the glass curves back per square metre of half width.
type Street=ReturnType<typeof windowProbes>['road']
export type Cockpit={
  eye:readonly [number,number,number]
  // Lower and upper glass edge at the centre line: height and z.
  sill:readonly [number,number];brow:readonly [number,number]
  half:readonly [number,number];bow:number
  roof:number;side:number
  // The export comes with a cabin of its own: `mesh` parts are left out for the
  // driver, `gut` names the mesh whose roof lining and pillars get new trim.
  // The Nexia's one mesh loses its seats and dashboard as well.
  spare?:readonly string[];gut?:'Body'|'CarBody'
  // Bare body paint on the dash and sills, as cabinCars.ts mixes it.
  steel?:number
  // The cabin of a body outside the garage list, where no index finds it.
  cabin?:Cabin
}
export const cockpits:readonly Cockpit[]=[
  {eye:[-.34,1.17,.05],sill:[1.02,-.99],brow:[1.36,-.69],half:[.66,.58],bow:.26,roof:1.445,side:.69,spare:['Interior','Bottom'],gut:'CarBody'},
  {eye:[-.33,1.06,.13],sill:[.88,-.8],brow:[1.235,-.3],half:[.6,.52],bow:0,roof:1.262,side:.6},
  {eye:[-.33,1.145,.13],sill:[.925,-.785],brow:[1.325,-.232],half:[.66,.52],bow:.24,roof:1.378,side:.655},
  {eye:[-.33,1.08,.065],sill:[.905,-.93],brow:[1.265,-.3],half:[.64,.5],bow:.42,roof:1.262,side:.66,gut:'Body'},
  {eye:[-.33,1.08,.1],sill:[.865,-.84],brow:[1.245,-.53],half:[.56,.52],bow:0,roof:1.345,side:.63,steel:0x2469a5},
  // Lines of the ZAZ-965 come from data/zaz965.py itself.
  {eye:[-.33,1.12,.1],sill:[1.0,-.815],brow:[1.325,-.61],half:[.55,.47],bow:.24,roof:1.432,side:.60,steel:0xd6ab2a},
  // And those of the Lanos from data/lanos.py.
  {eye:[-.35,1.15,.11],sill:[.974,-.9],brow:[1.37,-.186],half:[.655,.53],bow:.19,roof:1.402,side:.66}
]
// Seen from the street. The cabin view clears the same panes.
export const paneTint=.48

const box=(w:number,h:number,d:number,x:number,y:number,z:number,r=.012)=>
  new RoundedBoxGeometry(w,h,d,2,Math.min(r,h/2.1,d/2.1,w/2.1)).translate(x,y,z)

export type Dash=ReturnType<typeof buildDash>
export function dashParts(street:Street,c:Cockpit){
  const cabin=c.cabin??cabins[cockpits.indexOf(c)],own=cabin.own
  // Reuse the street probes so the mirror never renders a second city.
  const mirror=new T.ShaderMaterial({uniforms:{...street,...trafficGlass},vertexShader:`
    varying vec3 ray,glassAt;
    void main(){
      float wing=abs(position.x)>.5?sign(position.x):0.;
      float spread=wing==0.?1.22:.84;
      ray=mat3(modelMatrix)*vec3((uv.x-.5)*spread+.32*wing,(uv.y-.5)*(wing==0.?.32:.48)-.065,1.);
      glassAt=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`
    uniform samplerCube streetSky,lastSky;
    uniform float streetMix,streetReady;
    uniform vec3 streetCenter,lastCenter;
    uniform mat3 streetBox,lastBox;
    ${boxProjection}
    ${glassMotion}
    varying vec3 ray,glassAt;
    void main(){
      vec3 view=vec3(.19,.24,.29)+ray.y*.55;
      if(streetReady>.5){
        // Anchor the street behind the driver as the car moves between captures.
        vec3 dir=normalize(ray);
        view=textureLod(streetSky,boxRay(glassAt,dir,streetCenter,streetBox,1.),.35).rgb;
        if(streetMix<1.)view=mix(textureLod(lastSky,boxRay(glassAt,dir,lastCenter,lastBox,1.),.35).rgb,view,streetMix);
      }
      if(glassCount>0)view=inTraffic(view,glassAt,normalize(ray),true);
      gl_FragColor=vec4(view*vec3(.8,.86,.9),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})

  const finish=cabinFinish(cabin.tub.openings,cabin.cloth),wheelPose=new T.Matrix4(),stickPose=new T.Matrix4()
  const map=dialSheet(own?.sheet??cabin.style!)
  // The dials glow with the street lamps: same clock, no extra light.
  const face=finish.printed(new T.MeshStandardMaterial({map,roughness:.5,emissive:own?own.glow:cabin.style==='classic'||cabin.style==='metal'?0xffdd99:0xd4ffed,emissiveMap:map,emissiveIntensity:0}))
  const needle=new T.MeshStandardMaterial({color:own?.needle??0xe2521c,roughness:.5,emissive:own?.needle??0xe2521c,emissiveIntensity:.25})
  const plastic=new T.MeshStandardMaterial({color:0x1c1c1d,roughness:.6})
  const fir=new T.MeshStandardMaterial({color:0x2c5230,roughness:.9,side:T.DoubleSide})
  const wood=new T.MeshStandardMaterial({color:0x885135,roughness:.57})
  const thread=new T.MeshStandardMaterial({color:0xb7ad98,roughness:.95})
  const fabric=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})
  const plain=[fabric,plastic,needle,fir,wood,thread]
  for(const m of plain)lightBody(ownSnow(m),'cabin')
  return {cabin,finish,wheelPose,stickPose,solid:finish.solid(),turning:finish.solid(wheelPose),stick:finish.solid(stickPose),fabric,plastic,face,lens:finish.glass('lens'),screen:finish.glass('screen'),needle,mirror,fir,wood,thread,
    night(power:number){face.emissiveIntensity=.3+.5*power;needle.emissiveIntensity=.12+.7*power},
    dispose(){map.dispose();finish.dispose();mirror.dispose();for(const m of plain)m.dispose()}}
}

const body=new T.Matrix4(),toBody=new T.Quaternion()
export function buildDash(c:Cockpit,m:ReturnType<typeof dashParts>,lining?:T.BufferGeometry){
  // Not a Group: garage.ts spins every Group child of a body as a wheel.
  const group=new T.Object3D(),{cabin,finish}=m,style=cabin.style
  const made=furnish(cabin,lining)
  const add=(parts:T.BufferGeometry[],material:T.Material,to:T.Object3D=group)=>{
    const flat=parts.map(g=>{const plain=g.index?g.toNonIndexed():g;plain.deleteAttribute('uv1');return plain})
    const mesh=new T.Mesh(mergeGeometries(flat),material)
    mesh.receiveShadow=true
    to.add(mesh)
    return mesh
  }
  const solid=new T.Mesh(made.solid,m.solid)
  solid.receiveShadow=true;solid.name='Cabin'
  group.add(solid)
  const livecards=made.prints.flatMap(g=>g.userData.live?[g.userData.live as Live]:[]).filter(c=>c.kind==='clock'||style!=='zaz'&&style!=='metal')
  const prints=add(made.prints,m.face)
  // Printed cards share the shading attributes of the solid parts.
  const cards=prints.geometry.attributes.position.count,shade=new Uint8Array(cards*4),dull=new Uint8Array(cards*4).fill(0)
  for(let i=0;i<cards;i++)shade[i*4]=70
  prints.geometry.setAttribute('shade',new T.BufferAttribute(shade,4,true))
  prints.geometry.setAttribute('finish',new T.BufferAttribute(dull,4,true))

  // Clear plastic over the dials and the inner face of the windscreen.
  finish.sun.cabinDeck.value.set(c.sill[0]-.025,c.sill[1]+.02,cabin.face.at[2],c.half[0]+.03)
  const clear=(g:T.BufferGeometry,material:T.Material,order:number)=>{
    const n=g.attributes.position.count,seen=new Uint8Array(n*4),smooth=new Uint8Array(n*4)
    for(let i=0;i<n;i++){seen[i*4]=seen[i*4+1]=150;smooth[i*4]=13}
    g.setAttribute('shade',new T.BufferAttribute(seen,4,true));g.setAttribute('finish',new T.BufferAttribute(smooth,4,true))
    const mesh=new T.Mesh(g,material)
    mesh.renderOrder=order;mesh.receiveShadow=true
    group.add(mesh)
  }
  {
    const {at,w,h,tilt}=cabin.face
    // A shallow bulge, so that a window slides across it as the head moves.
    const g=new T.PlaneGeometry(w,h,8,4),p=g.attributes.position
    for(let i=0;i<p.count;i++)p.setZ(i,.014-.010*(p.getX(i)/w*2)**2-.004*(p.getY(i)/h*2)**2)
    g.computeVertexNormals()
    clear(g.toNonIndexed().rotateX(tilt-.10).translate(...at),m.lens,2)
    clear(screenPane(c),m.screen,5)
  }

  // The wheel turns about its own column.
  const wheel=new T.Group(),turn=new T.Group(),rim=new T.Mesh(made.wheel,m.turning)
  wheel.position.set(...cabin.wheel.at);wheel.rotation.x=cabin.wheel.tilt
  rim.receiveShadow=true
  turn.add(rim);wheel.add(turn);group.add(wheel);wheel.updateMatrix()

  // Needles stand on the axes of the printed dials.
  const {at,w,h,tilt}=cabin.face,live=dashLive(livecards,made.face,at,w,h,tilt,m.thread),up=new T.Vector3(0,1,0).applyAxisAngle(new T.Vector3(1,0,0),tilt),out=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(1,0,0),tilt)
  const needles=[made.face.speed,made.face.rev].map((d?:Dial)=>{
    const pivot=new T.Group()
    group.add(pivot)
    if(!d)return pivot
    const r=d.r*w/1024,dy=(.5-d.y/384)*h
    pivot.position.set(at[0]+(d.x/1024-.5)*w,at[1],at[2]).addScaledVector(up,dy).addScaledVector(out,.0065)
    pivot.rotation.x=tilt
    const blade=new T.BufferGeometry().setFromPoints([[-.0014,-r*.16],[.0014,-r*.16],[.0005,r*.82],[-.0014,-r*.16],[.0005,r*.82],[-.0005,r*.82]].map(([x,y])=>new T.Vector3(x,y,.0008)))
    blade.computeVertexNormals()
    pivot.add(new T.Mesh(blade,m.needle),new T.Mesh(new T.CylinderGeometry(r*.10,r*.12,.004,20).rotateX(Math.PI/2),m.plastic))
    return pivot
  })
  group.add(live.group)
  const stick=made.stick&&gearStick(made.stick,m.stick,m.stickPose)
  if(stick)group.add(stick.mesh)
  const read=(kmh:number,revs:number)=>{
    needles[0].rotation.z=-dialAngle(made.face.speed,kmh)
    if(made.face.rev)needles[1].rotation.z=-dialAngle(made.face.rev,revs)
  }
  // Measured lens centres in body coordinates. Offset the new glass
  // slightly towards the seat to clear the model's original flat lens.
  const wings:T.BufferGeometry[]=[],cases:T.BufferGeometry[]=[]
  for(const sign of [-1,1]){
    const extra=sign>0&&(style==='metal'||style==='zaz')
    const [x,y,z,width,height,angle]=cabin.own?cabin.own.wing:style==='classic'?[.82,1.059,-.748,.105,.081,.18]:
      style==='samara'?[.779,.934,-.517,.128,.074,.21]:
      style==='tavria'?[.823,.963,-.408,.126,.071,.16]:
      style==='nexia'?[.866,.897,-.534,.136,.082,.29]:
      style==='lanos'?[.889,1.004,-.462,.138,.082,.17]:
      style==='metal'?[.724,.985,-.637,.096,.096,.16]:[.793,.945,-.657,.101,.069,0]
    const round=style==='metal'
    if(extra){
      const shell=round?new T.CylinderGeometry(.052,.052,.032,20).rotateX(Math.PI/2):
        new RoundedBoxGeometry(width+.014,height+.014,.032,1,.006)
      cases.push(shell.rotateY(-angle).translate(x+.017*Math.sin(angle),y,z-.019),
        new T.BoxGeometry(x-c.side+.02,.015,.021).translate((x+c.side)*.5,y-.027,z-.02))
    }
    const pane=round?new T.CircleGeometry(.048,24).rotateX(-.02):new T.PlaneGeometry(width,height)
    wings.push(pane.rotateY(-sign*angle).translate(sign*x,y,z))
  }
  const [by,bz]=c.brow,glass=new T.Vector3(-.026,by-.055,bz+.016)
  cases.push(box(.2,.058,.022,glass.x,glass.y,glass.z-.008,.010),box(.012,.07,.012,glass.x,by-.02,glass.z-.02,.005))
  add(cases,m.plastic)
  add([...wings,new T.PlaneGeometry(.182,.042).translate(glass.x,glass.y,glass.z+.005)],m.mirror)
  if(style==='tavria'){
    // Small fabric flag on a suction stand at the passenger end of the dash.
    const x=.108,z=-.63,y=.897
    add([new T.CylinderGeometry(.019,.028,.011,20).translate(x,y,z),
      new T.CylinderGeometry(.0016,.002,.153,8).translate(x,y+.079,z)],m.plastic)
    const fabric=new T.PlaneGeometry(.102,.065,12,2),pos=fabric.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=pos.getX(i)/.102+.5
      pos.setXYZ(i,x+t*.102,y+.116+pos.getY(i)-.019*t*t,z+.009*Math.sin(t*8))
    }
    fabric.computeVertexNormals()
    const flat=fabric.toNonIndexed(),bands=new Float32Array(flat.attributes.position.count*3)
    for(let i=0;i<bands.length;i+=3)new T.Color(i<bands.length/2?0x1769bf:0xfcd449).toArray(bands,i)
    flat.setAttribute('color',new T.BufferAttribute(bands,3))
    add([flat],m.fabric)
  }
  // A cardboard fir on a thread, the smell of every taxi of those years.
  const swing=new T.Group()
  swing.position.set(glass.x+.02,glass.y-.026,glass.z+.004)
  if(style==='classic'){
    // Wooden rosary hanging from the mirror on the 2107.
    const beads:T.BufferGeometry[]=Array.from({length:18},(_,i)=>new T.SphereGeometry(.004,8,6)
      .translate((i%2?1:-1)*(.014-.0015*Math.floor(i/2)),-.008*Math.floor(i/2),0))
    beads.push(new T.BoxGeometry(.008,.047,.006).translate(0,-.091,0),
      new T.BoxGeometry(.03,.007,.006).translate(0,-.083,0))
    swing.add(new T.Mesh(mergeGeometries(beads),m.wood))
  }else if(style==='tavria'||style==='nexia'){
    const tree=new T.Shape([[-.004,-.115],[-.004,-.1],[-.026,-.1],[-.011,-.082],[-.02,-.082],[-.007,-.064],[-.013,-.064],[0,-.04],[.013,-.064],[.007,-.064],[.02,-.082],[.011,-.082],[.026,-.1],[.004,-.1],[.004,-.115]].map(([x,y])=>new T.Vector2(x*.72,y*.72-.012)))
    swing.add(new T.Mesh(new T.ExtrudeGeometry(tree,{depth:.0016,bevelEnabled:false}),m.fir),new T.Mesh(new T.BoxGeometry(.0008,.042,.0008).translate(0,-.021,0),m.thread))
  }
  group.add(swing)

  const array=(g:T.BufferGeometry,name:string)=>g.attributes[name].array
  const rimAt=made.wheel.clone().applyMatrix4(wheel.matrix)
  const trace=shadeCabin(cabin.tub.openings,[
    {position:array(made.solid,'position'),normal:array(made.solid,'normal'),out:made.solid.attributes.shade.array as Uint8Array,stride:4,solid:true},
    {position:array(prints.geometry,'position'),normal:array(prints.geometry,'normal'),out:shade,stride:4,solid:false},
    {position:array(rimAt,'position'),normal:array(rimAt,'normal'),out:made.wheel.attributes.shade.array as Uint8Array,stride:4,solid:false},
    ...stick?[stick.traced]:[]
  ])
  let done=false,last=0
  const still=new T.Matrix4()
  finish.shadow.cast(solid,still);finish.shadow.cast(rim,m.wheelPose)
  if(stick)finish.shadow.cast(stick.mesh,m.stickPose)
  let turned=9,hands:ReturnType<typeof cabinHands>|undefined
  const seat=(arms:Arms)=>{
    if(hands)return
    hands=cabinHands(arms,{at:cabin.wheel.at,tilt:cabin.wheel.tilt,rim:cabin.wheel.rim,tube:cabin.wheel.tube,eye:c.eye},finish.sun)
    group.add(hands.group);turned=9
    for(const mesh of hands.meshes)finish.shadow.cast(mesh,mesh.matrix)
  }
  // Called every frame: turns the sun into the cabin's frame and spends a few
  // milliseconds, a quarter of a slow frame, on the shading until it is finished, then fades it in.
  const light=(car:T.Object3D,sun:T.Vector3,dt:number)=>{
    finish.sun.cabinReach.value.copy(sun).multiplyScalar(2.6)
    finish.sun.cabinSunAt.value.copy(sun).applyQuaternion(toBody.setFromRotationMatrix(body.extractRotation(car.matrixWorld)).invert())
    turn.updateMatrix()
    m.wheelPose.multiplyMatrices(wheel.matrix,turn.matrix)
    finish.sun.cabinToWorld.value.setFromMatrix4(body)
    finish.shadow.aim(finish.sun.cabinSunAt.value)
    if(Math.abs(turn.rotation.z-turned)>.01){turned=turn.rotation.z;hands?.steer(turned);finish.shadow.moved()}
    if(done){finish.traced.value=Math.min(1,finish.traced.value+dt*2.5);return}
    // The game caps its own step, so a slow frame is measured by the clock.
    const now=performance.now(),frame=last?now-last:0
    last=now
    done=trace(Math.max(4,Math.min(200,frame*.25)))
    if(done)for(const g of [made.solid,prints.geometry,made.wheel,...stick?[stick.mesh.geometry]:[]])g.attributes.shade.needsUpdate=true
  }
  // The right hand and the lever on every change of gear. A hard bend keeps
  // both hands on the wheel and the lever moves alone.
  const shift=(gear:number,steer:number,dt:number)=>{
    if(!stick)return
    const moved=stick.frame(gear,dt,Math.abs(steer)<.35)
    const reached=hands?.reach(stick.reach,stick.knob)
    if(moved||reached)finish.shadow.moved()
  }
  return {group,read,light,live,shift,turn,swing,shadow:finish.shadow,seat,hold(on:boolean){if(hands)hands.group.visible=on}}
}

// Some exports are one mesh inside and out. The driver's own copy loses what
// the new cabin replaces: seats, dashboard, wheel, mirror and a flat floor.
// Its roof lining and pillars, everything high that faces the seats, come back
// as `lining` to be trimmed like the rest. Traffic keeps the source.
// `skin` is the pose of a body one sheet thick, which has no lining to cut.
export function gutted(source:T.BufferGeometry,skin?:T.Matrix4){
  const hollow=!!skin,flat=source.index?source.toNonIndexed():source.clone(),p=flat.attributes.position,n=flat.attributes.normal
  const keep:number[]=[],place:number[]=[],facing:number[]=[]
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),way=new T.Vector3()
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
    if(skin)for(const v of [a,b,c])v.applyMatrix4(skin)
    const corners=hollow?[...a.toArray(),...b.toArray(),...c.toArray()]:[]
    const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3,z=(a.z+b.z+c.z)/3,wide=Math.abs(x)
    way.crossVectors(b.sub(a),c.sub(a))
    const cabin=wide<(y<.62?.765:.715)&&y>.24&&y<.99&&z>-.91&&z<1.38,seats=wide<.56&&y<1.21&&y>.29&&z>-.05&&z<1.2,glass=wide<.16&&y>1.08&&y<1.245&&z>-.42&&z<-.1
    const rim=y<1.09&&y>.9&&z>-.7&&z<.2&&wide<.6
    // Feet of the pillars, and the walls beside the rear seat.
    const post=y>(wide>.59?.9:.96)&&wide>.5&&z<-.45||wide>.62&&z>.8
    if(!hollow&&!post&&(cabin||seats||glass||rim))continue
    const thin=way.length()/Math.sqrt(Math.max(b.lengthSq(),c.lengthSq(),b.distanceToSquared(c)))
    a.set(-x,.95-y,T.MathUtils.clamp(z,-.1,.95)-z)
    const inward=Math.sign(way.dot(a))
    way.normalize()
    // A single skin is painted from within: a copy 2 mm closer to the seats.
    // Its window rubbers are slivers and stay black.
    if(hollow){
      if(wide<.74&&y>1.0&&z>-.95&&z<1.4&&thin>.016)for(let k=0;k<9;k+=3){
        place.push(corners[k]+way.x*inward*.002,corners[k+1]+way.y*inward*.002,corners[k+2]+way.z*inward*.002)
        facing.push(way.x*inward,way.y*inward,way.z*inward)
      }
      keep.push(i,i+1,i+2)
    }else if(wide<.74&&y>.9&&z>-.92&&z<1.45&&inward>0){
      for(let k=i;k<i+3;k++){place.push(p.getX(k),p.getY(k),p.getZ(k));facing.push(...n?[n.getX(k),n.getY(k),n.getZ(k)]:way.toArray())}
    }else keep.push(i,i+1,i+2)
  }
  if(!place.length&&keep.length===p.count)return
  const lining=new T.BufferGeometry()
  lining.setAttribute('position',new T.Float32BufferAttribute(place,3))
  lining.setAttribute('normal',new T.Float32BufferAttribute(facing,3))
  return {inside:flat.setIndex(keep),lining}
}
