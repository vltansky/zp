// Runs in Chrome (bake.mjs). Grows each species with EZ-Tree, lights it,
// and renders a 512 × 512 side view: colour with alpha, then view-space
// normals for the leaf shading in src/foliage.ts.
import * as T from 'three'
import {Tree} from '@dgreenheck/ez-tree'
import {species} from './species.mjs'

const size=512

// Deterministic noise so a rebake gives identical files.
function rng(seed){
  let s=seed>>>0
  return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}
}

// One sprig per billboard, stem at the bottom centre like EZ-Tree's own.
function leafSprig(kind,seed){
  const c=document.createElement('canvas');c.width=c.height=1024
  const g=c.getContext('2d'),r=rng(seed)
  const shade=(base,light)=>{
    const k=.82+r()*.3
    return `rgb(${Math.round(base[0]*k)},${Math.round(base[1]*k)},${Math.round(base[2]*k)})`+(light?'':'')
  }
  const stem=(x0,y0,x1,y1,w,col)=>{g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo((x0+x1)/2+20,(y0+y1)/2,x1,y1);g.stroke()}
  // A leaf blade from (x,y) along angle a: outline from a width profile.
  const blade=(x,y,a,len,wid,profile,base,teeth=0,lobes=0)=>{
    g.save();g.translate(x,y);g.rotate(a)
    g.beginPath()
    const n=40
    for(let i=0;i<=n;i++){
      const t=i/n
      let w=profile(t)*wid
      if(teeth)w*=1-.07*Math.abs(Math.sin(t*teeth*Math.PI))
      if(lobes)w*=.55+.45*Math.pow(Math.abs(Math.cos(t*lobes*Math.PI)),.6)
      i?g.lineTo(-t*len,w):g.moveTo(0,0)
    }
    for(let i=n;i>=0;i--){
      const t=i/n
      let w=profile(t)*wid
      if(teeth)w*=1-.07*Math.abs(Math.sin(t*teeth*Math.PI+.5))
      if(lobes)w*=.55+.45*Math.pow(Math.abs(Math.cos(t*lobes*Math.PI)),.6)
      g.lineTo(-t*len,-w)
    }
    g.closePath()
    const fill=g.createLinearGradient(0,-wid,0,wid)
    fill.addColorStop(0,shade(base));fill.addColorStop(.5,shade(base.map(v=>v*1.12)));fill.addColorStop(1,shade(base.map(v=>v*.86)))
    g.fillStyle=fill;g.fill()
    // Midrib and a few lateral veins, lighter than the blade.
    g.strokeStyle='rgba(205,220,160,.45)';g.lineWidth=Math.max(2,wid*.06)
    g.beginPath();g.moveTo(0,0);g.lineTo(-len*.95,0);g.stroke()
    g.lineWidth=Math.max(1,wid*.025)
    for(let k=1;k<6;k++){const t=k/6;g.beginPath();g.moveTo(-t*len,0);g.lineTo(-t*len-len*.12,wid*profile(t)*.8);g.moveTo(-t*len,0);g.lineTo(-t*len-len*.12,-wid*profile(t)*.8);g.stroke()}
    g.restore()
  }
  const obovate=t=>Math.pow(Math.sin(Math.PI*Math.pow(t,.8)),.9)*(.4+.6*t)
  const ovate=t=>Math.sin(Math.PI*Math.pow(t,1.25))
  const up=-Math.PI/2
  if(kind==='chestnut'){
    // Two palmate leaves of five to seven obovate leaflets.
    const green=[86,124,58]
    for(const [x,y,len,petiole] of [[512,1010,1,380],[470,700,.75,250]]){
      const hx=x+(r()-.5)*40,hy=y-petiole
      stem(x,y,hx,hy,10,'#5b6a3a')
      const n=r()<.5?7:5
      for(let i=0;i<n;i++){
        const a=up+(i-(n-1)/2)*.42+(r()-.5)*.1
        const l=(i===(n-1)/2?330:i===0||i===n-1?190:270)*len
        blade(hx,hy,a+Math.PI,l,l*.22,obovate,green,9)
      }
    }
  }else if(kind==='maple'){
    const green=[96,132,62]
    for(const [x,y,s,a] of [[512,1010,1,0],[430,720,.7,-.5],[600,640,.72,.45],[515,450,.62,.05]]){
      const hx=x+Math.sin(a)*120*s,hy=y-200*s
      stem(x,y,hx,hy,8,'#6d6a3c')
      // Five pointed lobes from one point: blades with sharp tips.
      for(let i=0;i<5;i++){
        const la=up+a+(i-2)*.62
        const l=(i===2?260:i===0||i===4?150:230)*s
        blade(hx,hy,la+Math.PI,l,l*.3,t=>Math.pow(Math.sin(Math.PI*Math.pow(t,.7)),1.4),green,5)
      }
    }
  }else if(kind==='elm'){
    // A zigzag twig with two ranks of small, toothed, asymmetric leaves.
    const green=[90,126,56]
    stem(512,1010,500,120,7,'#5e5a3a')
    for(let k=0;k<10;k++){
      const t=k/10,y=980-t*800,x=512-t*12+(k%2?8:-8)
      const side=k%2?1:-1
      const l=(200+r()*50)*(1-.3*t)
      blade(x,y,up+side*(.95+r()*.25)+Math.PI,l,l*.32,ovate,green,8)
    }
  }else if(kind==='poplar'){
    // Populus nigra: rhombic-deltoid leaves on long flat petioles.
    const green=[84,112,50]
    stem(512,1010,505,140,7,'#61613d')
    for(let k=0;k<12;k++){
      const t=k/12,y=960-t*780,x=510-t*6
      const side=k%2?1:-1,l=(150+r()*30)*(1-.3*t)
      const a=up+side*(.7+r()*.3)
      const px=x+Math.cos(a)*l*.35,py=y+Math.sin(a)*l*.35
      stem(x,y,px,py,4,'#6e6c44')
      blade(px,py,a+Math.PI,l,l*.42,t=>t<.35?Math.pow(t/.35,.6):Math.pow((1-t)/.65,1.1),green,10)
    }
  }else if(kind==='birch'){
    // Hanging twigs of small triangular-ovate, double-toothed leaves.
    const green=[98,132,60]
    for(const [x0,x1,len] of [[512,470,1],[512,600,.8],[512,420,.7]]){
      const y1=1010-760*len
      stem(x0,1010,x1,y1,5,'#6a5a40')
      for(let k=0;k<9;k++){
        const t=(k+1)/10,x=x0+(x1-x0)*t,y=1010-(1010-y1)*t
        const side=k%2?1:-1,l=(105+r()*30)*(1-.3*t)*len**.3
        blade(x,y,up+side*(.8+r()*.3)+Math.PI,l,l*.4,t=>t<.3?Math.pow(t/.3,.5):Math.pow((1-t)/.7,1.2),green,14)
      }
    }
  }else if(kind==='mulberry'){
    // Alternate broad cordate leaves, a few with deep side lobes.
    const green=[80,120,50]
    stem(512,1010,505,160,7,'#635c3c')
    for(let k=0;k<8;k++){
      const t=k/8,y=960-t*760,x=510-t*6
      const side=k%2?1:-1,l=(250+r()*50)*(1-.3*t)
      const a=up+side*(.75+r()*.3)
      const px=x+Math.cos(a)*l*.2,py=y+Math.sin(a)*l*.2
      stem(x,y,px,py,4,'#6a6640')
      blade(px,py,a+Math.PI,l,l*.4,t=>Math.pow(Math.sin(Math.PI*Math.pow(t,.75)),.8),green,12,k%3===1?1.5:0)
    }
  }
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setSize(size,size,false)
renderer.setPixelRatio(1)
renderer.setClearColor(0x000000,0)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.outputColorSpace=T.SRGBColorSpace
document.body.appendChild(renderer.domElement)

// Bleed opaque colour into transparent texels so mipmaps and linear
// filtering in the game do not darken leaf edges.
function dilate(data){
  const {width:w,height:h}=data,px=data.data
  for(let pass=0;pass<6;pass++){
    const src=new Uint8ClampedArray(px)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4
      if(src[i+3]>0)continue
      let r=0,g=0,b=0,n=0
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const u=x+dx,v=y+dy
        if(u<0||v<0||u>=w||v>=h)continue
        const j=(v*w+u)*4
        if(src[j+3]>0||(src[j]|src[j+1]|src[j+2])){r+=src[j];g+=src[j+1];b+=src[j+2];n++}
      }
      if(n){px[i]=r/n;px[i+1]=g/n;px[i+2]=b/n}
    }
  }
}

// Box-blurred alpha coverage, 0–1, radius r texels (two passes).
function blur(data,r){
  let a=new Float32Array(size*size)
  for(let i=0;i<a.length;i++)a[i]=data.data[i*4+3]/255
  for(const [dx,dy] of [[1,0],[0,1]]){
    const b=new Float32Array(a.length)
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      let s=0,n=0
      for(let k=-r;k<=r;k+=2){
        const u=x+dx*k,v=y+dy*k
        if(u<0||v<0||u>=size||v>=size){n++;continue}
        s+=a[v*size+u];n++
      }
      b[y*size+x]=s/n
    }
    a=b
  }
  return a
}

function read(){
  const c=document.createElement('canvas');c.width=c.height=size
  const g=c.getContext('2d')
  g.drawImage(renderer.domElement,0,0)
  return g
}

// Crown hull for src/crownGeometry.ts: per row, the half widths of
// alpha > 71 measured from the trunk at u = .5.
function rows(data){
  const out=[]
  for(let y=0;y<size;y++){
    let left=-1,right=-1
    for(let x=0;x<size;x++)if(data.data[(y*size+x)*4+3]>71){if(left<0)left=x;right=x}
    const v=1-(y+.5)/size
    out.push(left<0?[v,0,0]:[v,.5-left/size,(right+1)/size-.5])
  }
  return out.reverse()
}

window.bake=async function(){
  const results=[]
  for(const s of species){
    const tree=new Tree()
    tree.options.seed=s.seed
    tree.options.bark.type=s.bark
    tree.options.bark.tint=s.barkTint
    tree.options.bark.textureScale={x:.5,y:4}
    Object.assign(tree.options.branch,s.branch)
    // Twice the sprigs at seven tenths the size: a closed crown of fine
    // leaves rather than a few large blobs with sky between them.
    Object.assign(tree.options.leaves,s.leaves,{count:Math.round(s.leaves.count*2.1),size:s.leaves.size*.7,type:['ash','aspen','oak','pine'].includes(s.leaf)?s.leaf:'oak',billboard:'double',tint:s.leafTint,alphaTest:.5})
    tree.generate()
    // EZ-Tree 1.1.0 writes 16-bit indices; past 65 535 vertices the dense
    // crowns wrap and drop whole limbs of leaves. Rebuild them at 32 bits.
    // Leaf normals were computed from the wrapped index, so redo them.
    tree.leavesMesh.geometry.setIndex(new T.BufferAttribute(new Uint32Array(tree.leaves.indices),1))
    tree.leavesMesh.geometry.computeVertexNormals()
    tree.branchesMesh.geometry.setIndex(new T.BufferAttribute(new Uint32Array(tree.branches.indices),1))
    if(!['ash','aspen','oak','pine'].includes(s.leaf))tree.leavesMesh.material.map=leafSprig(s.leaf,s.seed)
    // Textures from data URLs decode asynchronously.
    await new Promise(r=>setTimeout(r,300))
    for(const m of [tree.branchesMesh.material,tree.leavesMesh.material]){
      for(const key of ['map','normalMap','aoMap','roughnessMap']){
        const t=m[key]
        if(t?.image?.decode)await t.image.decode().catch(()=>{})
        if(t)t.needsUpdate=true
      }
    }
    const scene=new T.Scene()
    scene.add(tree)
    tree.updateMatrixWorld(true)
    const box=new T.Box3().setFromObject(tree)
    const half=Math.max(Math.abs(box.min.x),Math.abs(box.max.x))
    const frame=Math.max(box.max.y,2*half)*1.02
    const cam=new T.OrthographicCamera(-frame/2,frame/2,frame,0,-500,500)
    cam.position.set(0,0,200);cam.lookAt(0,0,0)
    // Soft daylight from the front and above. The game supplies its own sun;
    // this keeps self-shadow inside the crown without a hard direction.
    scene.add(new T.HemisphereLight(0xeef3ff,0x8a8a6e,2.6))
    const sun=new T.DirectionalLight(0xfff8ea,1.5)
    sun.position.set(-60,180,140);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-frame,right:frame,top:frame*1.5,bottom:-frame*.2,near:1,far:600})
    sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0005
    scene.add(sun)
    tree.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}})
    renderer.render(scene,cam)
    const color=read().getImageData(0,0,size,size)
    const hull=rows(color)
    // Match the brightness of the existing crown maps, per species.
    let sum=0,n=0
    for(let i=0;i<color.data.length;i+=4)if(color.data[i+3]>200){
      sum+=.2126*color.data[i]+.7152*color.data[i+1]+.0722*color.data[i+2];n++
    }
    const gain=s.luma/(sum/n)
    // Crown volume: texels deep inside the silhouette and on its underside
    // sit in the shade of the outer leaves. Blur the coverage, darken where
    // it stays dense, and fade the lower crown. Summer foliage in the
    // steppe city is dusty olive, so pull a third of the way to grey.
    const occ=blur(color,22),lift=hull.find(r=>r[1]+r[2]>0)?.[0]??0
    for(let i=0;i<color.data.length;i+=4){
      const d=color.data,y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
      const p=i>>2,v=1-((p/size|0)+.5)/size
      const deep=Math.min(1,Math.max(0,(occ[p]-.5)/.42))
      const under=.86+.14*Math.min(1,Math.max(0,(v-lift)/.45))
      const shade=(1-.3*deep*deep*(3-2*deep))*under
      const tint=[1.02,1,.9]
      for(let k=0;k<3;k++)d[i+k]=Math.min(255,(d[i+k]*.68+y*.32)*tint[k]*gain*shade)
    }
    dilate(color)
    // View-space normals; leaves keep their cutout.
    const leafMap=tree.leavesMesh.material.map
    const normal=new T.ShaderMaterial({
      uniforms:{map:{value:leafMap},leaf:{value:1}},side:T.DoubleSide,
      vertexShader:'varying vec3 n;varying vec2 st;void main(){st=uv;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform sampler2D map;uniform float leaf;varying vec3 n;varying vec2 st;void main(){if(leaf>.5&&texture2D(map,st).a<.5)discard;vec3 m=normalize(n);if(!gl_FrontFacing)m=-m;if(m.z<0.)m.z=-m.z;if(leaf>.5)m=normalize(m*.55+vec3(0.,.5,.62));gl_FragColor=vec4(m*.5+.5,1.);}'
    })
    const bark=normal.clone();bark.uniforms.leaf.value=0
    tree.leavesMesh.material=normal;tree.branchesMesh.material=bark
    renderer.outputColorSpace=T.LinearSRGBColorSpace
    renderer.setClearColor(new T.Color().setRGB(.5,.5,1,T.LinearSRGBColorSpace),1)
    renderer.render(scene,cam)
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.setClearColor(0x000000,0)
    const normals=read().getImageData(0,0,size,size)
    // Raw RGBA: a 2D canvas would premultiply and lose the bled colour.
    const out=c=>{let b='';const d=c.data;for(let i=0;i<d.length;i+=32768)b+=String.fromCharCode(...d.subarray(i,i+32768));return btoa(b)}
    results.push({id:s.id,diffuse:out(color),normal:out(normals),hull,box:[box.min.toArray(),box.max.toArray()],frame})
  }
  return results
}
