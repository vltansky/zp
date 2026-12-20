import * as T from 'three'
import {batches} from './masonry.ts'
import {beamLines,club,clubRow,column} from './rossiyaPlan.ts'

// Three shared animated demo loops keep texture updates independent of seat count.
function display(w:number,h:number){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.NearestFilter
  map.minFilter=T.LinearFilter
  map.generateMipmaps=false
  return {ctx:canvas.getContext('2d')!,material:new T.MeshBasicMaterial({map})}
}

function demo(ctx:CanvasRenderingContext2D,game:number,t:number){
  const rect=(x:number,y:number,w:number,h:number,c:string)=>{
    ctx.fillStyle=c;ctx.fillRect(Math.floor(x),Math.floor(y),w,h)
  }
  rect(0,0,160,120,'#091332')
  if(game===0){
    rect(0,0,160,53,'#368be0')
    rect(0,41,160,12,'#ffd77d')
    rect(0,53,160,67,'#44a455')
    for(let i=0;i<67;i++){
      const x=80+Math.sin(t*.7)*16*(1-i/67)
      rect(x-i-6,53+i,i*2+12,1,(i+t*42)%18<9?'#df5040':'#fff6cd')
      rect(x-i-3,53+i,i*2+6,1,'#384359')
      if((i+t*42)%16<9)rect(x,53+i,2,1,'#fff')
    }
    rect(67,91,26,14,'#fa4832');rect(71,87,18,7,'#98edff')
    for(const x of [67,86])rect(x,99,7,4,'#fff082')
  }else if(game===1){
    for(let i=0;i<46;i++)rect((i*47)%160,(i*37+t*32)%120,1,2,'#99dfff')
    for(let j=0;j<3;j++)for(let i=0;i<8;i++){
      const x=13+16*i+11*Math.sin(t*2),y=18+j*14
      rect(x,y,10,6,j===0?'#ff7e62':'#66e1df');rect(x+3,y-3,4,3,'#ffe083')
    }
    const x=77+56*Math.cos(t)
    rect(x,99,17,5,'#ffe7aa');rect(x+6,92,5,7,'#ff955d')
    rect(x+8,90-(t*65)%63,2,8,'#fff')
  }else{
    for(let i=0;i<40;i++)rect((i%8)*19+5,14+Math.floor(i/8)*9,17,7,['#f54b85','#ff9026','#ffd34c','#4ce6ac','#61a7ff'][Math.floor(i/8)])
    const x=80+60*Math.sin(t)
    rect(x-17,106,34,5,'#50ffff');rect(x-2,61+40*Math.abs(Math.sin(3*t)),5,5,'#fff')
  }
  ctx.fillStyle='#fff';ctx.font='bold 9px monospace'
  ctx.fillText('1P  '+String(1250+Math.floor(t)*10).padStart(6,'0'),5,10)
  for(let y=0;y<120;y+=2)rect(0,y,160,1,'#0002')
}

function buildClub(){
  const room=new T.Group()
  room.position.set(club.x,0,club.z)
  const {halfWidth:w,halfDepth:d}=club
  // Keep the structural surfaces separate from the furniture so only the
  // concrete receives the repeating grain. Both meshes share the same light model.
  const unit=new T.BoxGeometry(),pos=unit.attributes.position,n=unit.attributes.normal
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[],uv:number[]=[]
  let structure=true
  function box(x:number,y:number,z:number,a:number,b:number,c:number,tint:number){
    const base=xyz.length/3,col=new T.Color(tint)
    for(let i=0;i<pos.count;i++){
      const px=x+a*pos.getX(i),py=y+b*pos.getY(i),pz=z+c*pos.getZ(i)
      xyz.push(px,py,pz)
      const nx=n.getX(i),ny=n.getY(i)
      if(structure)uv.push((nx?pz:px)/2,(ny?pz:py)/2)
      const daylight=.54+.68*(px+w)/(2*w)
      const light=daylight*(.71+.17*ny+.22*nx-.045*n.getZ(i))*(py<.1&&ny===0?.71:1)
      rgb.push(col.r*light,col.g*light,col.b*light)
    }
    for(const index of unit.index!.array)indices.push(base+index)
  }
  function finish(map:T.Texture|null=null){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    if(map)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices.slice())
    room.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,map})))
    xyz.length=rgb.length=indices.length=uv.length=0
    structure=false
  }
  // A soft falloff behind each fluorescent tube and along the floor
  // replaces per-fixture lights, which would also illuminate the street.
  const halo=display(128,128)
  const gradient=halo.ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'rgba(187,244,255,.49)')
  gradient.addColorStop(1,'rgba(124,192,255,0)')
  halo.ctx.fillStyle=gradient;halo.ctx.fillRect(0,0,128,128)
  halo.material.transparent=true;halo.material.depthWrite=false
  halo.material.blending=T.AdditiveBlending
  const plane=new T.PlaneGeometry()
  function glow(x:number,y:number,z:number,width:number,depth:number,up:boolean){
    const patch=new T.Mesh(plane,halo.material)
    patch.position.set(x,y,z);patch.rotation.x=up?-Math.PI/2:Math.PI/2
    patch.scale.set(width,depth,1);room.add(patch)
  }
  function panel(material:T.Material,x:number,y:number,z:number,a:number,b:number,angle=Math.PI){
    const screen=new T.Mesh(plane,material)
    screen.position.set(x,y,z);screen.rotation.y=angle;screen.scale.set(a,b,1)
    room.add(screen)
  }
  const screens=[display(160,120),display(160,120),display(160,120)]
  const cement=0xc9c9c3,beam=0xbcbab2,edge=0x918979,frame=0x503d30
  // Large floor slabs, a narrow terrazzo skirting and the exposed soffit.
  box(0,-.085,0,2*w,.12,2*d,0x766e61)
  for(let i=0;i<14;i++)for(let j=0;j<11;j++){
    const x=-w+(i+.5)*2*w/14,z=-d+(j+.5)*2*d/11
    const tone=0xaca599+0x010101*((i*13+j*7)%9)
    box(x,-.02,z,2*w/14-.012,.04,2*d/11-.012,tone)
  }
  box(0,3.2,0,2*w,.1,2*d,edge)
  for(let i=0;i<14;i++)box(-w+(i+.5)*1.2,3.14,0,1.187,.06,2*d,cement)
  for(const side of [-1,1]){
    box(0,1.57,side*d,2*w,3.16,.15,cement)
    box(0,.11,side*(d-.08),2*w,.22,.055,edge)
  }
  box(-w,1.57,0,.15,3.16,2*d,cement)
  box(-w+.08,.11,0,.055,.22,2*d,edge)
  for(const z of beamLines){
    box(0,2.965,z,2*w,.32,.46,beam)
    // The entrance bay bears on the end wall, opening the first view.
    const supports=column.lines.includes(z)?[-column.offset,column.offset,w-.19]:[w-.19]
    for(const x of supports){
      box(x,1.405,z,column.width,2.81,column.width,0xe0ded6)
      box(x,2.76,z,.58,.11,.63,beam)
      box(x,.094,z,.48,.188,.48,edge)
      box(x,.015,z,.57,.03,.57,0x706859)
    }
  }
  for(const side of [-1,1])box(column.offset*side,3,0,.39,.24,d*2,beam)
  box(w-.12,.18,0,.28,.36,d*2,cement)
  box(w-.16,.375,0,.4,.055,d*2,edge)
  box(w-.12,2.97,0,.3,.33,d*2,beam)
  // The masonry palette owns the limewash texture across tile unloads.
  // Reuse its colour only, keeping the room independent of exterior lights.
  const paint=batches().paint.material
  finish(paint instanceof T.MeshStandardMaterial?paint.map:null)

  // Clear panes look through the actual terrace and trees, including at night.
  const glass=new T.MeshBasicMaterial({color:0xbbe8ee,transparent:true,opacity:.085,depthWrite:false})
  panel(glass,w-.09,1.6,0,d*2,2.42,-Math.PI/2)
  const wash=halo.material.clone()
  wash.color.set(0xfff3d5)
  const bays=[-d,...beamLines,d]
  for(let i=1;i<bays.length;i++){
    const z=(bays[i]+bays[i-1])/2,span=bays[i]-bays[i-1]
    const daylight=new T.Mesh(plane,wash)
    daylight.position.set(w-.9,.012,z)
    daylight.rotation.x=-Math.PI/2
    daylight.scale.set(6,1.4*span,1)
    room.add(daylight)
    for(const y of [.43,2.42,2.78])box(w-.13,y,z,.086,.048,span,frame)
    box(w-.13,1.6,z,.068,2.4,.045,frame)
    for(const side of [-1,1]){
      const x=side*3.67
      for(const k of [-1,1])box(x+k*.79,2.94,z,.015,.37,.015,0x423d37)
      box(x,2.75,z,2.03,.087,.24,0x686054)
      for(const k of [-1,1])box(x,2.692,z+k*.06,1.95,.04,.036,0xfffce8)
      glow(x,3.105,z,4,2.5,false)
    }
  }
  const sign=display(1024,160),g=sign.ctx
  g.fillStyle='#3c413d';g.fillRect(0,0,1024,160)
  g.textAlign='center';g.font='bold 104px sans-serif';g.fillStyle='#f4e0af'
  g.fillText('І Г Р О Т Е К А',512,115)
  panel(sign.material,0,2.21,d-.12,3.4,.53)
  const {offset,count,pitch,depth}=clubRow,length=count*pitch
  for(const side of [-1,1]){
    // Rotate the complete workstation by a quarter turn at either wall.
    // Local positive depth points away from the player towards the wall.
    const part=(u:number,y:number,v:number,width:number,height:number,thickness:number,color:number)=>
      box(side*(offset+v),y,-side*u,thickness,height,width,color)
    part(0,.73,0,length,.085,depth,0xac794d)
    part(0,.69,-depth/2,length,.055,.024,0x53352c)
    part(0,.44,.34,length,.49,.06,0x503929)
    part(0,.004,-.08,length,.006,1.75,0x777064)
    for(let i=0;i<=count;i++)part(i*pitch-length/2,.36,0,.06,.71,.83,0x775137)
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*pitch,beige=i%3===1?0xddd7bf:0xc4c6b8
      // CRT, pedestal, ventilation slots, power light and tower drives.
      part(x,.81,.1,.35,.08,.32,0x848887)
      part(x,1.07,.18,.38,.33,.33,0x929289)
      part(x,1.07,-.013,.51,.441,.19,beige)
      part(x,1.082,-.113,.453,.352,.018,0x202731)
      panel(screens[(i+(side===1?1:0))%3].material,side*(offset-.124),1.082,-side*x,.423,.317,-side*Math.PI/2)
      part(x+.187,.875,-.113,.027,.01,.012,0x5eff80)
      part(x+.438,1.005,.059,.208,.46,.47,beige)
      for(let j=0;j<2;j++)part(x+.438,1.18-j*.05,-.18,.17,.024,.013,0x545559)
      part(x+.47,.915,-.18,.016,.012,.014,0x87fa58)
      for(let j=0;j<5;j++)part(x+.438,.81+j*.014,-.18,.16,.006,.014,0x777771)
      glow(side*(offset-.26),.833,-side*x,.53,.81,true)
      part(x,.8,-.314,.436,.036,.152,beige)
      for(let j=0;j<5;j++)part(x,.82,-.37+j*.028,.408,.009,.018,0x777871)
      for(let j=0;j<13;j++)part(x-.19+.031*j,.825,-.314,.003,.003,.138,beige)
      part(x-.335,.78,-.309,.18,.012,.21,0x173669)
      part(x-.335,.805,-.314,.062,.045,.1,beige)
      part(x-.36,.91,.05,.12,.27,.13,0x26303b)
      part(x-.36,.925,-.02,.084,.1,.01,0x11131a)
      // Upholstered swivel chairs leave the centre aisle clear.
      const seat=-.79+.06*Math.sin(x+side)
      part(x,.252,seat,.064,.42,.064,0x192331)
      part(x,.09,seat,.52,.06,.064,0x141c26)
      part(x,.09,seat,.064,.06,.52,0x141c26)
      for(const k of [-1,1]){
        part(x+k*.229,.054,seat,.067,.07,.065,0x0c1626)
        part(x,.054,seat+k*.229,.067,.07,.065,0x0c1626)
      }
      part(x,.455,seat,.485,.1,.448,0x284678)
      part(x,.649,seat-.226,.083,.43,.05,0x121b29)
      part(x,.829,seat-.23,.458,.328,.086,0x305080)
    }
  }
  box(0,1.09,-d+.134,1.46,2.18,.13,0x11192a)
  box(0,1.04,-d+.212,1.28,2.08,.054,0x734f37)
  box(.49,.98,-d+.25,.16,.05,.076,0xc4b48c)
  const exit=display(256,64)
  exit.ctx.fillStyle='#178365';exit.ctx.fillRect(0,0,256,64)
  exit.ctx.fillStyle='white';exit.ctx.font='bold 46px sans-serif';exit.ctx.fillText('ВИХІД',48,48)
  panel(exit.material,0,2.42,-d+.21,.96,.24,0)
  unit.dispose()
  finish()
  let time=0,last=-1
  function animate(dt:number){
    time+=dt
    const frame=Math.floor(time*12)
    if(frame===last)return
    last=frame
    screens.forEach(({ctx,material},i)=>{
      demo(ctx,i,time);material.map!.needsUpdate=true
    })
  }
  return {room,animate,wash}
}

// One lazy room per game scene, retained across visits like the player rig.
// Hiding it on exit keeps the modern ruins empty and stops all canvas uploads.
export function clubMemory(scene:T.Scene){
  let hall:ReturnType<typeof buildClub>|undefined
  return (inside:boolean,y:number,dt:number,light:number)=>{
    if(!inside){if(hall)hall.room.visible=false;return}
    if(!hall){hall=buildClub();scene.add(hall.room)}
    hall.room.visible=true;hall.room.position.y=y+.055
    hall.wash.opacity=light*.72
    hall.animate(dt)
  }
}
