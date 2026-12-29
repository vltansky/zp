// Draws the loading picture in the poster generator's page, never in the game.
// The live city streams only the streets around the player, so from this height
// it would look unfinished.
import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'

export const seasons={
  summer:{winter:false,haze:'#e0dccf',fog:.000135,sun:'#ffd2a0',power:5.4,elevation:.42,shade:.85,
    above:'#a9c4ec',below:'#8a7f66',fill:2.1,exposure:.92,
    sky:[[0,'#3f7cc4'],[.8,'#6da6de'],[.89,'#a3c9ea'],[.95,'#d6dfdf'],[.982,'#e0dccf'],[1,'#e0dccf']],
    far:'#8f9a7c',roofs:['#8d8882','#7b7772','#9b948a','#8f6656','#7f5a4c','#85807a'],
    crowns:['#6f8248','#5f7440','#7e8f50','#566b3c','#8a9656'],photo:[.35,.6],lawn:.72,rail:'#6f665c',
    ground:{base:'#8a8b5a',grass:'#83954d',park:'#75893f',wood:'#4d6a35',pitch:'#6b8a48',water:'#3d7391',parking:'#8b8a86',
      pedestrian:'#b9ad98',sand:'#d9c594',flowerbed:'#94884f',edge:'#b8ad98',road:'#5f6064',path:'#a39a8a',mark:'#e9e2cf'}},
  winter:{winter:true,haze:'#c3b3c4',fog:.0002,sun:'#ffb48a',power:2.6,elevation:.2,shade:.8,
    above:'#a9b9dc',below:'#9297ab',fill:2.3,exposure:.9,
    sky:[[0,'#5b6ea6'],[.8,'#6f80b8'],[.9,'#a596c0'],[.955,'#dcb0ae'],[.982,'#c3b3c4'],[1,'#c3b3c4']],
    far:'#a9b2c4',roofs:['#e9eef4','#dfe6ee','#e4eaf1'],
    crowns:['#8d8f97','#9a9ca4','#b4bac4','#7d7c82'],photo:[.16,.16],lawn:.8,rail:'#8f979f',
    ground:{base:'#dfe6ee',grass:'#e6ecf3',park:'#e3eaf1',wood:'#c3ccd4',pitch:'#eef2f7',water:'#5d7486',parking:'#b9c2cc',
      pedestrian:'#c9d1da',sand:'#e4e6e8',flowerbed:'#dfe6ee',edge:'#eef2f6',road:'#7f8993',path:'#a9b3bd',mark:'#cfd6dc'}}
}
const walls=['#cdb68c','#c4a274','#cfc4ae','#bfab8a','#b9805e','#d2bf94','#b3a998','#d3c4a4']
const paint=(width,height=width)=>Object.assign(document.createElement('canvas'),{width,height})

export async function arrivalStage(data,season,satellite,framing){
  const look=seasons[season],{winter,ground:colours}=look
  const [X,Z,yaw]=data.pose
  // The same random numbers in both seasons keep cars, crowns and windows still.
  let seed=77
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  const {terrain:t}=data
  function altitude(x,z){
    const a=Math.max(0,Math.min(t.nx-1.001,(x-t.x)/t.step)),b=Math.max(0,Math.min(t.nz-1.001,(z-t.z)/t.step))
    const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,k=j*t.nx+i
    return (t.h[k]*(1-u)+t.h[k+1]*u)*(1-v)+(t.h[k+t.nx]*(1-u)+t.h[k+t.nx+1]*u)*v
  }
  const photo=new Image()
  photo.src=satellite
  await photo.decode()
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(look.haze,look.fog)
  const avenue=([w,,,type])=>w>9&&!/rail|tram/.test(type)
  const legs=(p,visit)=>{
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],dx=p[i][0]-x,dz=p[i][1]-z,length=Math.hypot(dx,dz)
      if(length)visit(x,z,dx/length,dz/length,length,i)
    }
  }
  const lamps=[]
  for(const road of data.roads)if(avenue(road))legs(road[2],(x,z,dx,dz,length,i)=>{
    const side=road[0]/2+1
    for(let q=i*13%34;q<length;q+=34)lamps.push([x+dx*q-dz*side,z+dz*q+dx*side])
  })

  function surface(left,top,size,pixels,near){
    const canvas=paint(pixels),c=canvas.getContext('2d')
    const outline=p=>p.forEach(([x,z],i)=>i?c.lineTo(x,z):c.moveTo(x,z))
    c.scale(pixels/size,pixels/size)
    c.translate(-left,-top)
    c.fillStyle=colours.base
    c.fillRect(left,top,size,size)
    c.globalAlpha=look.photo[near?0:1]
    c.drawImage(photo,-4114,-3336,11445,10563)
    for(const [type,rings] of data.areas){
      if(!colours[type])continue
      c.beginPath()
      for(const ring of rings){outline(ring);c.closePath()}
      c.globalAlpha=/grass|park$|wood|pitch/.test(type)?look.lawn:1
      c.fillStyle=colours[type]
      c.fill('evenodd')
    }
    c.globalAlpha=1
    c.lineJoin=c.lineCap='round'
    // Kerbs first, then every carriageway, so junctions stay open.
    for(const kerb of [true,false])for(const [w,,p,type] of data.roads){
      const rail=type==='rail',wide=w>4
      if(kerb&&(rail||!wide))continue
      c.beginPath()
      outline(p)
      c.strokeStyle=kerb?colours.edge:rail?look.rail:wide?colours.road:colours.path
      c.lineWidth=kerb?w+4.4:rail?2.6:Math.max(w,1.6)
      c.stroke()
    }
    if(near){
      c.strokeStyle=colours.mark
      c.lineCap='butt'
      c.lineWidth=.22
      c.setLineDash([4,7])
      c.beginPath()
      for(const [w,lanes,p] of data.roads)if(w>9)legs(p,(x,z,dx,dz,length)=>{
        for(let j=1;j<lanes;j++){
          const s=w*(j/lanes-.5)
          c.moveTo(x-s*dz,z+s*dx)
          c.lineTo(x+dx*length-s*dz,z+dz*length+s*dx)
        }
      })
      c.stroke()
      for(let i=0;i<90000;i++){
        const x=left+random()*size,z=top+random()*size
        c.fillStyle=winter?'#6d7f9318':random()>.5?'#1f2a0a16':'#efe2a814'
        c.fillRect(x,z,2+random()*9,2+random()*9)
      }
    }
    if(winter)for(const [x,z] of lamps){
      const r=near?17:20
      if(x<left||x>left+size||z<top||z>top+size)continue
      const glow=c.createRadialGradient(x,z,0,x,z,r)
      glow.addColorStop(0,'#ffb35ed8')
      glow.addColorStop(.45,'#ff9c4660')
      glow.addColorStop(1,'#ff9c4600')
      c.fillStyle=glow
      c.fillRect(x-r,z-r,2*r,2*r)
    }
    return texture(canvas,16)
  }
  function texture(canvas,anisotropy=1){
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=anisotropy
    return map
  }
  function land(left,top,size,steps,near,lift){
    const g=new T.PlaneGeometry(size,size,steps,steps)
    g.rotateX(-Math.PI/2)
    g.translate(left+size/2,0,top+size/2)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,altitude(p.getX(i),p.getZ(i))+lift)
    g.computeVertexNormals()
    const m=new T.Mesh(g,new T.MeshStandardMaterial({map:surface(left,top,size,8192,near),roughness:1}))
    m.receiveShadow=true
    scene.add(m)
  }
  const beyond=new T.Mesh(new T.PlaneGeometry(90000,90000).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:look.far}))
  beyond.position.y=t.h.reduce((a,b)=>Math.min(a,b))-3
  scene.add(beyond)
  land(-3200,-3300,10500,420,false,-.6)
  land(X-1250,Z-1000,2700,220,true,0)

  // Sixteen by sixteen windows, 3.1 m apart. `lit` draws only the lamps behind them.
  function facade(lit){
    const canvas=paint(512),c=canvas.getContext('2d')
    c.fillStyle=lit?'#000':'#fff'
    c.fillRect(0,0,512,512)
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const x=i*32,y=j*32
      if(lit){
        if(random()>.36)continue
        c.fillStyle=['#ffc27a','#ffd9a0','#ffb060','#f3e4c8'][Math.floor(random()*4)]
        c.globalAlpha=.55+random()*.45
        c.fillRect(x+9,y+8,14,16)
        c.globalAlpha=1
        continue
      }
      const v=70+random()*60
      c.fillStyle='#e9e4da';c.fillRect(x+7,y+6,18,20)
      c.fillStyle=`rgb(${v},${v+8},${v+16})`;c.fillRect(x+9,y+8,14,16)
      c.fillStyle='#d9d4ca';c.fillRect(x+15.5,y+8,1.5,16)
      if((i*7+j)%5===0){c.fillStyle='#c9c2b4';c.fillRect(x+4,y+17,24,11)}
    }
    const map=texture(canvas,8)
    map.wrapS=map.wrapT=T.RepeatWrapping
    return map
  }
  // Two triangle lists. Every vertex remembers its house, so that a stage can
  // leave houses out without moving anything else.
  const list=()=>({position:[],normal:[],color:[],house:[],uv:[]})
  const sides=list(),tops=list()
  let house=-1
  function face(into,vertices,normal,colour){
    for(const v of vertices){
      into.position.push(...v)
      into.normal.push(...normal)
      into.color.push(colour.r,colour.g,colour.b)
      into.house.push(house)
    }
  }
  function block(p,bottom,top,colour){
    p.forEach(([ax,az],i)=>{
      const [bx,bz]=p[(i+1)%p.length],length=Math.hypot(bx-ax,bz-az)
      if(length<.05)return
      const A=[ax,bottom,az],B=[bx,bottom,bz],C=[bx,top,bz],D=[ax,top,az]
      face(sides,[A,C,B,A,D,C],[(bz-az)/length,0,(ax-bx)/length],colour)
      const u=Math.max(1,Math.round(length/3.1))/16,v=Math.max(1,Math.round((top-bottom)/3.1))/16
      const s=Math.floor(random()*16)/16,q=Math.floor(random()*16)/16
      sides.uv.push(s,q,s+u,q+v,s+u,q,s,q,s,q+v,s+u,q+v)
    })
  }
  // Turn every roof plane up, or its light comes from below.
  function slope(plane,colour){
    const [u,v,w]=plane.map(k=>new T.Vector3(...k)),normal=v.sub(u).cross(w.sub(u)).normalize()
    if(normal.y<0){normal.negate();plane=[plane[0],plane[2],plane[1]]}
    face(tops,plane,normal.toArray(),colour)
  }
  function flat(p,y,colour){
    for(const triangle of T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[]))
      slope(triangle.map(i=>[p[i][0],y,p[i][1]]),colour)
  }
  function hipped(p,y,colour){
    const span=(i,j)=>Math.hypot(p[i][0]-p[j][0],p[i][1]-p[j][1])
    const first=span(0,1)>=span(1,2)?0:1,q=[0,1,2,3].map(i=>p[(i+first)%4])
    const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
    const rise=Math.min(4,Math.min(span(0,1),span(1,2))*.28)
    const from=mix(q[3],q[0],.5),to=mix(q[1],q[2],.5)
    const [a,b]=[.24,.76].map(k=>{const [x,z]=mix(from,to,k);return [x,y+rise,z]})
    const [c,d,e,f]=q.map(([x,z])=>[x,y,z])
    for(const plane of [[c,d,b],[c,b,a],[d,e,b],[e,f,a],[e,a,b],[f,c,a]])slope(plane,colour)
  }
  const wallColours=walls.map(c=>new T.Color(c)),roofColours=look.roofs.map(c=>new T.Color(c))
  const facing=p=>T.ShapeUtils.area(p.map(q=>new T.Vector2(...q)))<0?[...p].reverse():p
  for(const [height,id,outline,type] of data.buildings){
    const p=facing(outline),works=/industrial|warehouse|garage/.test(type)
    const base=Math.min(...p.map(q=>altitude(...q))),top=base+height+1
    house++
    block(p,base-2,top,wallColours[works?6:id%8])
    if(height<14&&!works&&p.length===4)hipped(p,top,roofColours[winter?(id>>3)%3:3+id%2])
    else flat(p,top,roofColours[(id>>3)%roofColours.length])
  }
  // The two towers on the square carry a lantern and a spire.
  for(const [[x,z],foot] of data.towers){
    const y=altitude(x,z)+29,p=facing(foot)
    const square=s=>[[-s,-s],[s,-s],[s,s],[-s,s]].map(([u,v])=>
      [x+u*Math.cos(yaw)-v*Math.sin(yaw),z+u*Math.sin(yaw)+v*Math.cos(yaw)])
    house++
    block(p,y-31,y,wallColours[5]);flat(p,y,roofColours[0])
    block(square(5),y,y+7,wallColours[5]);flat(square(5),y+7,roofColours[0])
    block(square(3.2),y+7,y+14,wallColours[7]);flat(square(3.2),y+14,roofColours[0])
    block(square(.45),y+14,y+27,wallColours[6])
  }
  const facades=new T.MeshStandardMaterial({map:facade(false),vertexColors:true,roughness:.9,side:T.DoubleSide})
  if(winter){
    facades.emissiveMap=facade(true)
    facades.emissive.set('#fff')
    facades.emissiveIntensity=1.5
  }
  const cityMeshes=[[sides,facades],[tops,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})]]
    .map(([source,material])=>{
      const g=new T.BufferGeometry()
      for(const [name,size] of [['position',3],['normal',3],['color',3],['house',1],['uv',2]])
        if(source[name].length)g.setAttribute(name,new T.Float32BufferAttribute(source[name],size))
      const m=new T.Mesh(g,material)
      m.receiveShadow=true
      // Every house casts its shadow from the start. A rising crop then changes
      // only its own walls and roof, never the lawn beside it.
      const caster=new T.Mesh(g.clone(),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}))
      caster.castShadow=true
      scene.add(m,caster)
      return m
    })

  const place=new T.Matrix4(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),tone=new T.Color()
  function crown(detail){
    const lumps=[[0,.05,0,.82],[.5,-.15,.2,.6],[-.42,-.08,-.34,.62],[.05,-.2,.55,.55],[.1,.35,-.3,.55]]
    return mergeGeometries(lumps.slice(0,detail?5:1).map(([x,y,z,s],i)=>{
      const ball=new T.IcosahedronGeometry(s,detail?3:1)
      ball.deleteAttribute('uv')
      ball.deleteAttribute('normal')
      const g=mergeVertices(ball,.001),p=g.attributes.position
      for(let k=0;k<p.count;k++){
        const a=p.getX(k)/s,b=p.getY(k)/s,c=p.getZ(k)/s
        const r=s*(.84+.1*Math.sin(a*7+b*5+i)*Math.sin(c*8-b*4)+.13*Math.abs(Math.sin(a*17+c*13)*Math.sin(b*19+i)))
        p.setXYZ(k,a*r+x,b*r+y,c*r+z)
      }
      g.computeVertexNormals()
      return g
    }))
  }
  for(const near of [true,false]){
    const trees=data.trees.filter(([x,z])=>Math.hypot(x-X,z-Z)<1100===near)
    const m=new T.InstancedMesh(crown(near),new T.MeshStandardMaterial({roughness:1}),trees.length)
    trees.forEach(([x,z,height,width],i)=>{
      const r=width*.62*(winter?.86:1),spread=r*(.8+random()*.35)
      turn.setFromAxisAngle(up,random()*Math.PI*2)
      place.compose(new T.Vector3(x,altitude(x,z)+Math.max(height*.62,r*.8),z),turn,
        new T.Vector3(spread,Math.max(r*.85,height*.36),spread))
      m.setMatrixAt(i,place)
      m.setColorAt(i,tone.set(look.crowns[Math.floor(random()*look.crowns.length)]).multiplyScalar(.85+random()*.3))
    })
    m.castShadow=m.receiveShadow=true
    scene.add(m)
  }
  // Traffic on the wide roads, and the player's own car in its lane.
  const cars=[[X,Z,Math.PI/2-yaw]]
  for(const road of data.roads)if(avenue(road))legs(road[2],(x,z,dx,dz,length)=>{
    const [w,lanes]=road
    for(let q=random()*30;q<length;q+=16+random()*48){
      const a=x+dx*q,b=z+dz*q,s=w*((Math.floor(random()*lanes)+.5)/lanes-.5),far=Math.hypot(a-X,b-Z)
      if(far>14&&far<1900)cars.push([a-dz*s,b+dx*s,-Math.atan2(dz,dx)])
    }
  })
  const traffic=new T.InstancedMesh(new T.BoxGeometry(4.2,1.4,1.8),new T.MeshStandardMaterial({roughness:.4}),cars.length)
  cars.forEach(([x,z,angle],i)=>{
    turn.setFromAxisAngle(up,angle)
    traffic.setMatrixAt(i,place.compose(new T.Vector3(x,altitude(x,z)+.9,z),turn,new T.Vector3(1,1,1)))
    traffic.setColorAt(i,tone.set(['#e8e6e0','#b7bbc0','#33363b','#8e2f2a','#2f4a77','#d8cfae'][Math.floor(random()*6)]))
  })
  traffic.castShadow=true
  scene.add(traffic)
  const glows=new T.Group()
  scene.add(glows)
  if(winter){
    const canvas=paint(64),c=canvas.getContext('2d'),glow=c.createRadialGradient(32,32,0,32,32,32)
    for(const [at,colour] of [[0,'#fff'],[.12,'#ffd9a0'],[.35,'#ffb05a55'],[1,'#ffb05a00']])glow.addColorStop(at,colour)
    c.fillStyle=glow
    c.fillRect(0,0,64,64)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(lamps.flatMap(([x,z])=>[x,altitude(x,z)+9,z]),3))
    glows.add(new T.Points(g,new T.PointsMaterial({map:new T.CanvasTexture(canvas),size:9,transparent:true,
      depthWrite:false,blending:T.AdditiveBlending,color:'#ffcf94'})))
  }

  // The low sun stands to the right of the avenue.
  const sun=new T.DirectionalLight(look.sun,look.power),bearing=yaw+1.25,level=3000*Math.cos(look.elevation)
  sun.target.position.set(X+Math.sin(yaw)*450,0,Z-Math.cos(yaw)*450)
  sun.position.set(Math.sin(bearing)*level,3000*Math.sin(look.elevation),-Math.cos(bearing)*level).add(sun.target.position)
  sun.castShadow=true
  sun.shadow.mapSize.set(8192,8192)
  Object.assign(sun.shadow.camera,{left:-1500,right:1500,top:1300,bottom:-1300,near:200,far:7000})
  sun.shadow.bias=-.0004
  sun.shadow.normalBias=.5
  sun.shadow.intensity=look.shade
  scene.add(sun,sun.target,new T.HemisphereLight(look.above,look.below,look.fill))
  const heaven=paint(4,256),c=heaven.getContext('2d'),fade=c.createLinearGradient(0,0,0,256)
  for(const [at,colour] of look.sky)fade.addColorStop(at,colour)
  c.fillStyle=fade
  c.fillRect(0,0,4,256)
  const dome=new T.Mesh(new T.SphereGeometry(30000,32,64,0,Math.PI*2,0,Math.PI/2+.02),
    new T.MeshBasicMaterial({map:texture(heaven),side:T.BackSide,fog:false}))
  scene.add(dome)

  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=look.exposure
  const camera=new T.PerspectiveCamera(2*Math.atan(1/framing.lens)*180/Math.PI,1,5,40000)
  function aim(width,height){
    const y=altitude(X,Z),back=framing.height*Math.tan(framing.tilt)
    camera.aspect=width/height
    camera.position.set(X-Math.sin(yaw)*back,y+framing.height,Z+Math.cos(yaw)*back)
    camera.lookAt(X,y,Z)
    // Slide the frame up the avenue without turning the camera. The car sits
    // below the middle and stays the point that the zoom closes in on.
    camera.setViewOffset(width,height,0,-framing.shift*height/2,width,height)
    dome.position.copy(camera.position).y-=200
    renderer.setSize(width,height,false)
  }
  const houses=house+1
  return {
    // Pixels that each house really shows between trees and neighbours:
    // [house, left, top, right, bottom, count, distance from the camera].
    visible(width,height){
      aim(width,height)
      const shader=colour=>new T.ShaderMaterial({side:T.DoubleSide,
        vertexShader:`attribute float house;
          varying float id;
          void main(){
            id=house;
            vec4 at=vec4(position,1.);
            #ifdef USE_INSTANCING
            at=instanceMatrix*at;
            #endif
            gl_Position=projectionMatrix*modelViewMatrix*at;
          }`,
        fragmentShader:'varying float id;void main(){float n=floor(id+.5)+1.;gl_FragColor='+colour+';}'})
      const marked=shader('vec4(mod(n,256.)/255.,mod(floor(n/256.),256.)/255.,floor(n/65536.)/255.,1.)'),blank=shader('vec4(0.,0.,0.,1.)')
      const saved=[]
      scene.traverse(o=>{
        if(!o.isMesh)return
        saved.push([o,o.material,o.visible])
        if(o.material.colorWrite===false)o.visible=false
        o.material=cityMeshes.includes(o)?marked:blank
      })
      glows.visible=false
      const target=new T.WebGLRenderTarget(width,height)
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      const pixels=new Uint8Array(width*height*4)
      renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
      renderer.setRenderTarget(null)
      for(const [o,material,shown] of saved)Object.assign(o,{material,visible:shown})
      glows.visible=true
      const found=new Map()
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const k=((height-1-y)*width+x)*4,id=pixels[k]+pixels[k+1]*256+pixels[k+2]*65536-1
        if(id<0)continue
        const box=found.get(id)??[x,y,x+1,y+1,0]
        found.set(id,[Math.min(box[0],x),Math.min(box[1],y),Math.max(box[2],x+1),Math.max(box[3],y+1),box[4]+1])
      }
      return [...found].map(([id,box])=>{
        const first=sides.house.indexOf(id)*3
        const [x,y,z]=sides.position.slice(first,first+3)
        return [id,...box,Math.round(camera.position.distanceTo(new T.Vector3(x,y,z)))]
      })
    },
    // `sheets` lists the houses that rise at stages 1 to 4. All others stand from the start.
    render(width,height,sheets,stage){
      aim(width,height)
      const hidden=new Uint8Array(houses)
      for(const id of sheets.slice(stage).flat())hidden[id]=1
      for(const m of cityMeshes){
        const {house:owner}=m.geometry.attributes,index=[]
        for(let i=0;i<owner.count;i++)if(!hidden[owner.getX(i)])index.push(i)
        m.geometry.setIndex(index)
      }
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL().split(',')[1]
    }
  }
}
