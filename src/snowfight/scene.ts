import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {arenaGrass,arenaPoint,arenaTilt} from '../arenaPlan.ts'
import {device} from '../deviceProfile.ts'
import {nameTags} from '../modes/tags.ts'
import {arena,blocks,frozen,side} from './rules.ts'
import type {Sight} from './mirror.ts'

// The snow on the arena's grass: a trodden floor, a low bank round it, walls of
// snow bricks to hide behind, and ice round whoever is frozen. All of it is
// invented; the real stadium never had it.

/** Words on the stadium's own screen, in Ukrainian like every sign in the city. */
export const screen={homeName:'ЗЕЛЕНІ',awayName:'ЖОВТІ',subtitle:'СНІГОВИЙ БІЙ'}
export const screenClock=(round:number,over:boolean)=>over?'КІНЕЦЬ':round+' РАУНД'

/** Trodden snow for the floor, courses of bricks for the walls. */
function snow(bricks:boolean){
  const size=Math.min(512,device.textureSize),canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const g=canvas.getContext('2d')!,k=size/512
  g.scale(k,k)
  g.fillStyle='#d9e6f6';g.fillRect(0,0,512,512)
  for(let i=0;i<700;i++){
    g.fillStyle=i%3?'rgba(255,255,255,.35)':'rgba(150,172,198,.13)'
    g.beginPath();g.ellipse(Math.random()*512,Math.random()*512,3+Math.random()*16,2+Math.random()*8,Math.random()*3,0,7);g.fill()
  }
  if(bricks){
    g.strokeStyle='rgba(120,146,178,.6)';g.lineWidth=5
    for(let y=0;y<4;y++){
      g.beginPath();g.moveTo(0,y*128);g.lineTo(512,y*128)
      for(let x=0;x<3;x++){g.moveTo((x+y%2/2)*256,y*128);g.lineTo((x+y%2/2)*256,y*128+128)}
      g.stroke()
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
/** A box with rounded, uneven edges, its picture laid on by metres. */
function heap(u:number,v:number,a:number,b:number,h:number){
  const g=new T.BoxGeometry(a*2,h,b*2,Math.ceil(a*3),Math.ceil(h*3),Math.ceil(b*3)).translate(0,h/2,0)
  const at=g.getAttribute('position'),uv=g.getAttribute('uv'),n=g.getAttribute('normal')
  for(let i=0;i<at.count;i++){
    const x=at.getX(i),y=at.getY(i),z=at.getZ(i),up=y/h
    uv.setXY(i,(Math.abs(n.getX(i))>.5?z:x)*.5,(Math.abs(n.getY(i))>.5?z:y)*.5)
    const lean=1-.14*up*up+.03*Math.sin((u+x)*5+z*3+y*4)
    at.setXYZ(i,x*(a>.8?1-(1-lean)*.5/a:lean),y-.05*up*(1+Math.sin((u+x)*3.1+(v+z)*2.3)),z*(b>.8?1-(1-lean)*.5/b:lean))
  }
  g.computeVertexNormals()
  return g.translate(u,0,v)
}
export function snowfightScene(){
  const group=new T.Group()
  group.name='Snow fight'
  const [x,z]=arenaPoint(0,0)
  // Inside the group x is u and z is v.
  group.position.set(x,arenaGrass,z);group.rotation.y=arenaTilt
  const add=(g:T.BufferGeometry,m:T.Material,y=0)=>{
    const mesh=new T.Mesh(g,m)
    mesh.position.y=y;mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  const {half,side:wide}=arena,floor=snow(false),wall=snow(true)
  floor.repeat.set(4,6)
  add(new T.PlaneGeometry(wide*2+1,half*2+1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:floor,roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),.012)
  // The bank and every wall are one mesh.
  const bank=[[wide+.35,0,.35,half+.7],[-wide-.35,0,.35,half+.7],[0,half+.35,wide,.35],[0,-half-.35,wide,.35]].map(([u,v,a,b])=>heap(u,v,a,b,.55))
  add(mergeGeometries([...bank,...blocks.map(b=>heap(b.u,b.v,b.a,b.b,b.h))])!,new T.MeshStandardMaterial({map:wall,roughness:.9}))
  const ice=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0x8fcdf2,transparent:true,opacity:.55,roughness:.12,flatShading:true,depthWrite:false}),side*2)
  ice.name='Snow fight ice';ice.frustumCulled=true;ice.count=0
  ice.boundingSphere=new T.Sphere(new T.Vector3(),half+wide)
  ice.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(ice)
  const ring=(color:number,inner:number,outer:number)=>{
    const mesh=add(new T.RingGeometry(inner,outer,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color,transparent:true,opacity:.95,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:false}),.035)
    mesh.receiveShadow=false;mesh.renderOrder=2;mesh.visible=false
    return mesh
  }
  const me=ring(0xe89a00,.46,.6),aim=ring(0xd8262c,.62,.74),help=ring(0x1d8fe0,1.55,1.7)
  const put=(mesh:T.Mesh,at:{u:number,v:number}|undefined)=>{mesh.visible=!!at;if(at){mesh.position.x=at.u;mesh.position.z=at.v}}
  const tags=nameTags(group,side),m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3()
  return {
    group,names:tags.show,
    /** Rings under me, under whoever a throw would go to, and round a frozen man of my side. */
    draw(men:Sight['men'],mine?:number,target?:number){
      let n=0
      for(const o of men)if(frozen(o)){
        // It melts from the top.
        const tall=1.12*(1-.6*o.thaw)
        ice.setMatrixAt(n++,m.compose(p.set(o.u,tall*.86,o.v),q,s.set(.62,tall,.62)))
      }
      ice.count=n;ice.visible=n>0;ice.instanceMatrix.needsUpdate=true
      const own=mine===undefined?undefined:men[mine]
      put(me,own);put(aim,target===undefined||target<0?undefined:men[target])
      put(help,own&&!frozen(own)?men.filter(o=>o.team===own.team&&frozen(o)).sort((a,b)=>Math.hypot(a.u-own.u,a.v-own.v)-Math.hypot(b.u-own.u,b.v-own.v))[0]:undefined)
    },
    dispose(){
      group.removeFromParent()
      tags.dispose()
      group.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        o.geometry.dispose();(o.material as T.Material).dispose()
      })
      ice.dispose();floor.dispose();wall.dispose()
    }
  }
}
