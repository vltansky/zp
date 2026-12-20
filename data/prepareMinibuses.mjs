import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
// Run from apps/zp with a directory containing sprinter.glb and gazelle.glb.
// The files and attribution are listed in assets/garage-CREDITS.txt.
global.self=global
async function source(file){
 const b=fs.readFileSync(file==='bogdan'?'assets/bogdan.glb':process.argv[2]+'/'+file+'.glb'),n=b.readInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n))
 // Discard the baked liveries before parsing. The game supplies glazing and paint.
 j.materials=j.materials.map(({name})=>({name}));b.fill(32,20,20+n);b.write(JSON.stringify(j),20)
 const {scene}=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 const gaz=file==='gazelle',coach=file==='bogdan'
 if(gaz)scene.getObjectByName('Object_15').removeFromParent()
 scene.rotateOnWorldAxis(new T.Vector3(0,1,0),gaz?Math.PI:Math.PI/2)
 const a=new T.Box3().setFromObject(scene,true),c=a.getCenter(new T.Vector3()),size=a.getSize(new T.Vector3())
 c.y=a.min.y
 const k=(coach?7.2:5.8)/size.x
 const parts=[]
 scene.traverse(o=>{if(o.isMesh){
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-c.x,-c.y,-c.z).scale(k,k,k)
 g.computeBoundingBox()
 parts.push({g,id:+o.name.split('_')[1],mat:o.material.name,box:g.boundingBox})
 }})
 return parts
}

import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {doorOpenings,shuttleDoor} from '../src/busDoors.ts'
await MeshoptSimplifier.ready
// GLTFExporter normally reads its binary blob through a browser FileReader.
global.FileReader=class{
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
const scene=new T.Group()
const paint=0xeae8de,black=0x212429,chrome=0xa6aab0,red=0xa11b15
const paintwork=new Map(Object.entries({
 Color_A01:0xcb5d14,Color_A11:0x373a3e,Color_A10:black,Color_F19:red,Color_A01_1:paint,Color_A23:red,
 Color_A18:0x3a3835,FrontColor:0x343537,Color_C12:red,material:chrome,Color_002:black,Color_007:0xc1c3bc,
 Color_B02:0x242323,Color_B01:black,Color_A25:chrome,Color_000:0xdad3c2,Color_A07:0xdddddb,Color_004:chrome,
 Color_A13:0x303132,Color_B04:black
}))
// Clip the actual donor triangles. The same cut leaves a clear aperture
// in both faces of a double wall, independent of tessellation.
function split(poly,axis,level){
  const lo=[],hi=[]
  let a=poly.at(-1)
  for(const b of poly){
    if((a[axis]<level)!==(b[axis]<level)){
      const f=(level-a[axis])/(b[axis]-a[axis])
      const v=a.map((x,i)=>x+f*(b[i]-x))
      lo.push(v);hi.push(v)
    }
    if(b[axis]<level)lo.push(b)
    else hi.push(b)
    a=b
  }
  return [lo,hi]
}
// Trim is baked with the donor so window gaskets, lights, badges and
// handrails do not consume a separate draw call per component or passenger.
function finish(draw,name){
  const coach=name==='Bogdan',gaz=name==='Ruta'
  const steel=0x878988,amber=0xe48724,rubber=0x202426,lens=0xb71315
  function part(shape,col,x,y,z,rx,ry,rz){
    const g=shape.index?shape.toNonIndexed():shape
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const a=g.attributes.position,n=g.attributes.normal
    for(let i=0;i<a.count;i+=3){
      draw('trim',[i,i+1,i+2].map(k=>[a.getX(k),a.getY(k),a.getZ(k),n.getX(k),n.getY(k),n.getZ(k)]),col)
    }
  }
  const box=(col,x,y,z,l,h,w,rz=0,ry=0,rx=0)=>part(new T.BoxGeometry(l,h,w),col,x,y,z,rx,ry,rz)
  const disc=(col,x,y,z,r)=>part(new T.CylinderGeometry(r,r,.022,24),col,x,y,z,0,0,Math.PI/2)
  const stripe=coach?0x413732:gaz?0x2e3030:0x292a2a
  for(const s of [-1,1]){
    if(coach){
      // Split the trim at each doorway and stop short of the wheel arches.
      for(const [x,w] of s>0?[[.08,5.06]]:[[0,6.96]]){
        box(rubber,x,1.35,s*1.119,w,.052,.026)
        box(stripe,x,1.274,s*1.119,w,.045,.019)
        box(0xd7790e,x,1.209,s*1.119,w,.065,.021)
        box(steel,x,1.01,s*1.12,w,.014,.017)
      }
      for(const [x,w] of [[.41,2.54],[-2.13,.55]]){
        box(rubber,x,.416,s*1.119,w,.052,.023)
        box(0xb87b22,x,.525,s*1.119,w,.014,.018)
      }
      for(const x of [-2.22,-.71,.49,1.55]){
        box(0xa37225,x,.766,s*1.121,.012,.471,.018)
        box(amber,x,.613,s*1.138,.129,.046,.025)
      }
      // Headlights, marker lights, fluted intake and rear combination lamps.
      box(0x302e26,3.598,.611,s*.726,.047,.241,.583)
      for(const z of [.573,.779]){
        disc(0x918e7f,3.63,.616,s*z,.096)
        disc(0xc7c7bb,3.645,.616,s*z,.078)
        disc(0xe7e0d2,3.661,.631,s*z,.044)
      }
      box(amber,3.638,.619,s*.949,.028,.129,.102)
      box(rubber,-3.605,.838,s*.894,.04,.546,.239)
      for(const [y,c] of [[.66,lens],[.79,0xd3c8a5],[.92,lens],[1.05,amber]])box(c,-3.627,y,s*.894,.025,.102,.181)
      box(rubber,3.563,1.355,s*.45,.022,.026,.787,.39,0,s*.09)
      box(0x292c29,3.415,2.255,s*1.128,.079,.042,.52)
      box(0x292c29,3.415,2.115,s*1.353,.05,.312,.052)
      box(rubber,3.42,1.949,s*1.352,.101,.398,.19,.035,s*.2)
      box(steel,3.36,1.949,s*1.34,.012,.346,.144,.035,s*.2)
      for(const [x,w] of doorOpenings){
        box(black,x,.433,1.052,w,.065,.22)
        box(0xce8e29,x+s*w*.408,1.399,.813,.029,1.482,.029)
      }
    }else{
      const z=s*(gaz?.94:.973)
      const end=gaz?2.862:2.855
      if(gaz){
        // Local +X is forward. Both corner assemblies must recede towards the wings.
        box(rubber,2.758,.881,s*.708,.078,.233,.431,0,-s*.32)
        box(0xdddcc7,2.793,.889,s*.665,.056,.169,.281,0,-s*.32)
        box(amber,2.727,.888,s*.861,.058,.167,.092,0,-s*.32)
        box(rubber,-2.848,1.016,s*.838,.062,.488,.152,0,-s*.18)
        for(const [y,c] of [[.871,lens],[1.002,0xe4cfc2],[1.121,lens],[1.213,amber]])box(c,-2.889,y,s*.838,.034,.093,.13)
        box(black,1.58,1.562,s*1.054,.071,.328,.166,0,s*.14)
        box(steel,1.54,1.562,s*1.05,.021,.273,.13,0,s*.14)
        box(black,1.604,1.427,s*.97,.065,.052,.182)
        box(black,2.206,1.335,s*.381,.032,.029,.684,.7,s*.13,s*.103)
        box(black,2.804,.555,s*.687,.135,.188,.487,0,-s*.3)
        box(stripe,-1.407,1.29,z,2.638,.109,.016)
        box(0x676860,-1.407,1.19,z,2.638,.031,.016)
        box(black,-1.39,.823,z,2.685,.075,.032)
        box(black,-.86,.507,z,.789,.06,.028)
        box(0x393e41,1.327,1.217,z,.183,.045,.032)
        box(rubber,-end,.537,0,.136,.164,1.917)
      }
      box(rubber,-end,1.339,0,.023,1.86,.022)
      box(0x8c1714,-end+.075,2.258,0,.057,.05,.315)
      box(amber,1.54,1.056,z,.118,.052,.023)
      box(black,-2.784,1.23,z*.97,.076,.043,.019)
      box(0xe4a633,.08,1.352,.773,.028,1.61,.028)
    }
  }
  if(coach){
    box(black,3.534,1.071,0,.065,.269,.97)
    for(let i=0;i<5;i++)box(0x656664,3.573,.969+i*.049,0,.016,.013,.953)
    box(0x267098,3.587,1.083,0,.038,.096,.176)
    box(rubber,3.587,.364,0,.057,.065,1.98)
    box(rubber,-3.59,.493,0,.055,.067,2.04)
    for(let i=0;i<6;i++)box(0x3a3b39,-3.571,1.181+i*.035,-.494,.046,.021,.55)
  }else if(gaz){
    box(black,2.892,.844,0,.042,.244,1.031)
    for(let i=0;i<4;i++)box(0x77797a,2.924,.749+i*.061,0,.021,.014,1.009)
    box(0x893324,2.943,.836,0,.024,.126,.103)
    box(rubber,2.902,.556,0,.063,.186,.92)
  }
}

function bake(parts,name){
  const coach=name==='Bogdan',gaz=name==='Ruta',merc=name==='Sprinter'
  const buckets=new Map()
  const group=new T.Group()
  group.name=name
  scene.add(group)
  const color=new T.Color()
  function draw(key,poly,hex){
    if(poly.length<3)return
    if(!buckets.has(key))buckets.set(key,{positions:[],normals:[],colors:[]})
    const b=buckets.get(key)
    color.setHex(hex)
    for(let i=2;i<poly.length;i++)for(const v of [poly[0],poly[i-1],poly[i]]){
      b.positions.push(...v.slice(0,3))
      b.normals.push(...v.slice(3,6))
      b.colors.push(color.r,color.g,color.b)
    }
  }
  const boxes=[]
  function cut(x,y,z,w,h,d,key){
    boxes.push({low:[x-w/2,y-h/2,z-d/2],high:[x+w/2,y+h/2,z+d/2],key})
  }
  // Side glazing is cut before the sliding panel so that its window
  // travels with the metal, not with the roof.
  const windows=coach?[[-2.84,.82],[-1.76,1.20],[-.42,1.32],[.99,1.33],[2.24,.99],[3.05,.50]]:
    [[-2.10,1.04],[-.966,1.04],[.089,.91],[1.211,.89]]
  for(const side of [-1,1]){
    const z=side*(coach?1.09:.925)
    for(const [x,w] of windows){
      if(side===1&&(coach?(x<-2.4||x>1.9):x>-.48))continue
      if(!coach&&x>1)continue
      cut(x,coach?1.847:1.747,z,w,coach?.86:.716,.50,'glass')
    }
    if(coach&&side>0)cut(2.157,1.847,z,.836,.86,.5,'glass')
    if(!coach)cut(side>0?1.443:1.238,1.702,z,side>0?.62:.98,.615,.39,'glass')
  }
  if(coach){
    for(const [x,w] of doorOpenings)cut(x,1.42,1.08,w,1.94,.434,'skip')
    cut(3.48,1.89,0,.91,1.04,1.902,'glass')
    cut(-3.53,1.85,0,.62,.874,1.69,'glass')
  }else{
    cut(shuttleDoor,1.753,.925,.891,.687,.61,'doorGlass')
    cut(shuttleDoor,1.404,.925,1.038,1.868,.73,'door')
    if(gaz){
      cut(2.18,1.665,0,1.02,.649,1.57,'glass')
      cut(-2.78,1.722,0,.43,.608,1.48,'glass')
    }
  }
  // Wrap the cut panes in a bonded seal, following the donor curvature.
  const holes=boxes.splice(0)
  for(const h of holes){
    boxes.push(h)
    if(h.key==='glass'||h.key==='doorGlass'||h.key==='door'){
      const pad=h.key==='door'?.017:.042
      boxes.push({low:h.low.map(x=>x-pad),high:h.high.map(x=>x+pad),key:h.key==='doorGlass'?'movingSeal':'seal'})
    }
  }
  for(const {g,id,mat,box} of parts){
    const center=box.getCenter(new T.Vector3())
    if(gaz&&[6,12,13].includes(id))continue
    if(merc&&id!==96&&Math.abs(center.z)>.9&&center.y>1.11&&center.y<1.38&&center.x>-.96&&center.x<1.02)continue
    if(merc&&[116,445,102,56,148,269,67,366,567,682].includes(id))continue
    const wheel=merc&&Math.abs(center.y-.36)<.06&&Math.abs(center.x)>1.5&&Math.abs(center.x)<2.1&&Math.abs(center.z)>.6
    if(coach&&mat!=='Material'||wheel)continue
    let hex=merc?paintwork.get(mat)??0xbbc2c8:gaz&&id!==4&&id!==5?id===10?0xdee0dd:black:paint
    const window=merc&&([692,44,213,283,441,247,469,96].includes(id))
    let key=window?'glass':hex===paint?'paint':'trim'
    if(gaz&&id===5)key='paint'
    const a=g.attributes.position,n=g.attributes.normal
    let indices=g.index.array
    if(indices.length>6000&&merc)[indices]=MeshoptSimplifier.simplify(indices,a.array,3,Math.floor(indices.length/9)*3,.0018)
    const vertices=[]
    for(let i=0;i<a.count;i++){
      let x=a.getX(i),y=a.getY(i),z=a.getZ(i)
      if(coach){
        // Move the axle centres to the simulator's collision and wheel rig.
        x=x>2.47?2.17+(x-2.47)*1.265:x< -1.24?-1.35+(x+1.24)*.953:-1.35+(x+1.24)*3.52/3.71
        y=y*1.104+.06
      }
      if(gaz){
        x=x< -1.245?-1.78+(x+1.245)*.677:x<1.85?-1.78+(x+1.245)*3.56/3.095:1.78+(x-1.85)*1.066
        const rise=T.MathUtils.smoothstep(y,1,2.15)*(1-T.MathUtils.smoothstep(x,.97,1.82))
        y+=.265*rise
        z*=1+.047*rise
      }
      vertices.push([x,y,z,n.getX(i),n.getY(i),n.getZ(i)])
    }
    for(let i=0;i<indices.length;i+=3){
      const tri=[vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]]]
      let rest=[tri]
      const min=[0,1,2].map(j=>Math.min(...tri.map(t=>t[j])))
      const max=[0,1,2].map(j=>Math.max(...tri.map(t=>t[j])))
      for(const {low,high,key:target} of boxes){
        if(min.some((v,j)=>v>high[j]||max[j]<low[j]))continue
        const remain=[]
        for(let poly of rest){
          for(let j=0;j<3&&poly.length>=3;j++){
            const [left,right]=split(poly,j,low[j])
            if(left.length>=3)remain.push(left)
            const [inside,outside]=split(right,j,high[j])
            if(outside.length>=3)remain.push(outside)
            poly=inside
          }
          if(target==='seal'||target==='movingSeal')draw(target==='seal'?'trim':'door',poly,black)
          else if(target!=='skip')draw(target,poly,target==='door'?hex:0xffffff)
        }
        rest=remain
      }
      for(const poly of rest)draw(key,poly,hex)
    }
  }
  finish(draw,name)
  for(const [key,b] of buckets){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3))
    g.normalizeNormals()
    if(key==='trim'||key==='door')g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3))
    const mesh=new T.Mesh(mergeVertices(g),new T.MeshStandardMaterial({name:key}))
    mesh.name=name+'_'+key
    group.add(mesh)
    console.log(mesh.name,b.positions.length/9)
  }
}
for(const [file,name] of [['sprinter','Sprinter'],['gazelle','Ruta'],['bogdan','Bogdan']])bake(await source(file),name)
const data=await new GLTFExporter().parseAsync(scene,{binary:true})
fs.writeFileSync('assets/minibuses.glb',Buffer.from(data))
