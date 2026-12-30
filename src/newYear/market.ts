import * as T from 'three'
import {random,type World} from '../geography.ts'
import {parkWalks} from '../parkWalks.ts'
import {device} from '../deviceProfile.ts'
import {Bulbs,festive} from './bulbs.ts'
import {foliage} from './spruce.ts'
import {Kit} from './kit.ts'

// Allow for the eaves, the three arms of a park lamp and the trees beside it.
export function marketSites(world:World,X:number,Z:number){
  const sites=[]
  for(let j=0;sites.length<8&&j<28;j++){
    const a=-.9+(j%2?1:-1)*Math.ceil(j/2)*.2,x=Math.cos(a)*25.5,z=Math.sin(a)*25.5
    const u=X+x,v=Z+z
    if(world.wall(u,v,2)||world.wet(u,v)||world.street(u,v).d<3.4)continue
    if(parkWalks(world,world.near(u,v)).some(p=>Math.hypot(u-p.x,v-p.z)<(p.kind==='lamp'?3:2.55)))continue
    sites.push({x,z,yaw:Math.PI*1.5-a})
  }
  return sites
}

// One pine-board texture for all eight huts. Grain bends around the knots.
function timber(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')!,r=random(245)
  for(let i=0;i<10;i++){
    const y=i*51.2,knot=100+r()*320,centre=12+r()*26
    const light=53+r()*11
    g.fillStyle='hsl(32 37% '+light+'%)';g.fillRect(0,y,512,52)
    for(let j=0;j<62;j++){
      const h=r()*48+1
      g.strokeStyle=r()<.5?'#481c0b31':'#fff3d92b'
      g.beginPath()
      for(let x=0;x<=512;x+=6){
        const bend=(h-centre)*Math.exp(-(((x-knot)/34)**2+((h-centre)/11)**2))
        g.lineTo(x,y+h+bend+Math.sin(x*.04+h*.1)*.9+r()*.6)
      }
      g.stroke()
    }
    g.fillStyle='#45200eaa';g.beginPath();g.ellipse(knot,y+centre,8,3,.1,0,7);g.fill()
    g.fillStyle='#281508';g.fillRect(0,y,512,1.7)
    g.fillStyle='#ffedbfaa';g.fillRect(0,y+2,512,1)
    for(const x of [12,500]){g.fillStyle='#352822';g.fillRect(x,y+22,3,3)}
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const wood=new T.MeshStandardMaterial({map,roughness:.89})
  // Reuse local box coordinates to bake the two shades' pools of warm light
  // onto the inside wall. No additional real-time light per kiosk.
  wood.customProgramCacheKey=()=>'fair-timber'
  wood.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 plank;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplank=vec3(position.xy,1.-step(.07,length(instanceMatrix[2].xyz)));')
    shader.fragmentShader='varying vec3 plank;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 d=vec2((abs(plank.x)-.29)*4.,(plank.y-.23)*1.75);
      float glow=exp(-dot(d,d));
      float shade=smoothstep(-.5,-.14,plank.y);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.68,.38)*(.04+.13*shade+plank.z*(.18+1.25*glow)*smoothstep(.0,.17,abs(fract(plank.y*3.22+.29)-.5)));
      #include <opaque_fragment>`)
  }
  return wood
}

export function market(g:T.Group,k:Kit,lights:Bulbs,sites:{x:number;z:number;yaw:number}[],ground:(x:number,z:number)=>number){
  if(!sites.length)return
  const boards=new T.InstancedMesh(new T.BoxGeometry(),timber(),sites.length*5)
  const frame=new T.Matrix4(),local=new T.Matrix4(),r=random(133)
  const stock=new Kit(),detail=new T.Group()
  const branches:number[]=[],uv:number[]=[],colours:number[]=[],glow:number[]=[],indices:number[]=[]
  const shade=document.createElement('canvas')
  shade.width=shade.height=128
  const ctx=shade.getContext('2d')!
  for(let j=0;j<22;j++){
    ctx.fillStyle='#140e0a12'
    ctx.fillRect(j,j,128-2*j,128-2*j)
  }
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(4.35,3.31).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),sites.length)
  let slot=0
  for(const [i,{x,z,yaw}] of sites.entries()){
    const c=Math.cos(yaw),s=Math.sin(yaw),h=ground(x,z)
    const at=(u:number,y:number,v:number)=>[x+c*u+s*v,h+y,z-s*u+c*v] as const
    const box=(w:number,b:number,d:number,tint:number,u:number,y:number,v:number,roll=0)=>k.box(w,b,d,tint,...at(u,y,v),yaw,0,roll)
    const pot=(top:number,base:number,b:number,tint:number,u:number,y:number,v:number)=>stock.rod(top,base,b,tint,...at(u,y+b/2,v),yaw,0,0,10)
    const extra=(w:number,b:number,d:number,tint:number,u:number,y:number,v:number,roll=0)=>stock.box(w,b,d,tint,...at(u,y,v),yaw,0,roll)
    const pine=[0xd7a269,0xffd299,0xe4b984][i%3],oak=0x59301a,brass=0xe0ac56
    frame.makeRotationY(yaw).setPosition(x,h,z)
    shadows.setMatrixAt(i,local.makeTranslation(0,.034,0).premultiply(frame))
    const board=(w:number,b:number,d:number,u:number,y:number,v:number,tint:number)=>{
      boards.setMatrixAt(slot,local.makeScale(w,b,d).setPosition(u,y,v).premultiply(frame))
      boards.setColorAt(slot++,new T.Color(tint))
    }
    board(3,1,.1,0,.49,1.05,pine)
    board(3,2.4,.1,0,1.2,-1.05,pine)
    board(2.8,1.32,.05,0,1.62,-.975,0xffc487)
    for(const q of [-1,1]){
      board(.1,2.4,2.1,q*1.45,1.2,0,pine)
      box(1.99,.13,2.9,oak,q*.845,2.84,0,-q*.52)
      box(2.02,.075,2.95,0xe0e7ea,q*.89,2.93,0,-q*.52)
      for(const side of [-1,1]){
        box(.14,2.42,.15,oak,q*1.45,1.2,side*1.08)
        box(2,.17,.086,0xa96b39,q*.855,2.84,side*1.46,-q*.52)
      }
      box(.085,.72,.08,pine,q*1.17,2.02,1.12,q*.79)
      box(.09,.5,.1,oak,q*1.06,.79,1.24,q*.18)
    }
    const trim=[0x21513b,0x8b2632,0x234959][i%3]
    for(const v of [-1.12,1.12]){
      for(let j=0;j<7;j++)box(3.1-.435*j,.13,.075,j%2?pine:0xaa6840,0,2.455+j*.134,v)
      box(3.23,.18,.16,trim,0,2.34,v)
    }
    box(3.14,.16,.12,oak,0,.1,1.11)
    box(3.32,.105,.58,0xc8915c,0,1.01,1.18)
    // Woven runner over the counter, with paired narrow borders.
    const runner=i%2?-.73:.73
    box(.88,.01,.56,trim,runner,1.066,1.18)
    box(.88,.32,.022,trim,runner,.91,1.476)
    for(const q of [-1,1]){
      for(const d of [.338,.39])box(.019,.32,.009,0xffd48c,runner+q*d,.91,1.49)
      for(let j=0;j<6;j++)for(const side of [-1,1]){
        extra(.081,.014,.01,0xffe3a6,runner+(j-2.5)*.109+side*.027,.89+q*.028,1.494,-side*q*.79)
      }
    }
    for(let j=0;j<16;j++)extra(.02,.068+r()*.026,.016,0xdac4a1,runner+(j-7.5)*.055,.733,1.483)
    box(3.32,.05,.03,brass,0,1,1.445)
    box(2.83,.055,.38,pine,0,1.5,-.79)
    box(2.83,.055,.38,pine,0,1.91,-.79)
    // Lamps under the eaves, painted bottles on the shelves and enamel cups.
    for(const q of [-1,1]){
      const u=q*.82
      pot(.026,.026,.17,oak,u,2.15,.65)
      pot(.05,.135,.09,brass,u,2.07,.65)
      lights.add(...at(u,2.05,.65),festive.gold,.58)
    }
    for(let j=0;j<14;j++){
      const u=(j%7-3)*.38+.11*(r()-.5),y=j<7?1.528:1.938
      const colour=[0x2d6443,0xc36626,0x9d2625,0xffebc9][Math.floor(r()*4)]
      const b=.095+.128*r()
      if((i+j)%5===0){
        const w=.13+.09*r()
        extra(w,b,.16,colour,u,y+b/2,-.75)
        extra(w+.01,.027,.17,brass,u,y+b,-.75)
        extra(.026,b+.015,.171,0xf7da97,u,y+b/2,-.75)
        continue
      }
      pot(.065,.068,b,colour,u,y,-.74)
      pot(.071,.07,.024,brass,u,y+b,-.74)
      pot(.067,.068,.046,0xf4d9a2,u,y+.035,-.74)
    }
    for(let j=0;j<8;j++){
      const u=(j-3.5)*.34+.097*(r()-.5),v=1.12+.235*r(),y=Math.abs(u-runner)<.44?1.071:1.063
      stock.rod(.087,.09,.003,0x261909,...at(u,y+.001,v),yaw,0,0,10)
      if(i%3===2&&j%2===0){
        const w=.17+.042*r(),b=.14+.13*r()
        extra(w,b,.16,j%4?0x2d6954:0xbb1820,u,y+b/2,v)
        extra(w+.01,.032,.17,brass,u,y+b,v)
        extra(.029,b+.02,.18,0xffdb96,u,y+b/2,v)
        continue
      }
      if((j+i)%3===0){
        const profile=[[.064,0],[.074,.008],[.093,.061],[.096,.105],[.078,.145],[.037,.174],[.033,.212],[.043,.218],[.043,.235],[.034,.235]]
        const jug=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),device.mobile?10:16)
        stock.put(jug,i%2?0xad5429:0xcf832f,...at(u,y,v))
        pot(.092,.094,.009,0xfae8c6,u,y+.116,v)
        pot(.033,.031,.036,0x643a1d,u,y+.219,v)
        stock.put(new T.TorusGeometry(.048,.011,5,12).scale(.86,1.35,1),0xac592c,...at(u-.077,y+.145,v),yaw)
      }else{
        pot(.071,.059,.117,[0xd63927,0xe9dcb8,0x275446][(i+j*2)%3],u,y,v)
        pot(.074,.074,.01,0xffe2bd,u,y+.117,v)
        pot(.062,.062,.004,0x381d0f,u,y+.127,v)
        const turn=r()*1.6-.8
        stock.put(new T.TorusGeometry(.04,.009,5,10),0xf8d598,...at(u+.071*Math.cos(turn),y+.067,v-.071*Math.sin(turn)),yaw+turn)
      }
    }
    for(const q of [-1,1])lights.swag(at(q*1.7,2.36,1.515),at(0,3.34,1.515),.015,.18,[festive.gold,festive.white],.3)
    for(let j=-8;j<=8;j++){
      const u=j*.18,y=2.16+.16*(j/8)**2
      // Crossed evergreen sprays share the tree atlas and one draw for the row.
      for(let b=0;b<7;b++){
        const a=r()*Math.PI*2,l=.17+.18*r(),dx=Math.cos(a),dy=Math.sin(a),start=branches.length/3
        const v=1.225+r()*.1
        for(const t of [0,1])for(const side of [-1,1]){
          const off=side*l*.27
          branches.push(...at(u+l*t*dx-off*dy,y+.56*l*t*dy+off*dx,v+.052*t+.42*off))
          uv.push(t,(side+1)/2)
          colours.push(.64+.46*t,.64+.46*t,.62+.45*t)
          glow.push(.45,.26,.08,.12)
        }
        indices.push(start,start+2,start+1,start+1,start+2,start+3)
      }
      if(j%3===0)stock.put(new T.IcosahedronGeometry(.055,1),j%2?brass:0xa31415,...at(u,y-.075,1.37))
      lights.add(...at(u,y-.045,1.374),j%4?festive.gold:festive.red,.24)
    }
  }
  boards.name='Market timber';boards.castShadow=boards.receiveShadow=true
  boards.computeBoundingSphere()
  const goods=stock.mesh('Market wares')
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.52})
  paint.customProgramCacheKey=()=>'market-wares'
  paint.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflection=reflect(-normalize(vViewPosition),normal);
      float glaze=pow(max(0.,dot(reflection,vec3(-.43,.68,.59))),24.);
      outgoingLight+=diffuseColor.rgb*vec3(.82,.52,.31)*(.49+.36*normal.y+.19*normal.x)+vec3(.68,.4,.21)*glaze;
      #include <opaque_fragment>`)
  }
  goods.material=paint
  const fir=new T.BufferGeometry()
  fir.setAttribute('position',new T.Float32BufferAttribute(branches,3))
  fir.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  fir.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  fir.setAttribute('glow',new T.Float32BufferAttribute(glow,4))
  fir.setIndex(indices);fir.computeVertexNormals()
  shadows.computeBoundingSphere()
  detail.add(goods,new T.Mesh(fir,foliage()))
  g.add(boards,shadows,detail)
  return detail
}
