import * as T from 'three'
import {device} from '../deviceProfile.ts'
import type {World} from '../geography.ts'
import {tr} from '../i18n.ts'
import {base,bunkers,field,fieldCentre,fieldPoint,fieldTurn} from './field.ts'
import {figures,teamColour,type Body,type Figures} from './figures.ts'
import {blot,inflatable,merge} from './shapes.ts'
import type {Ball,Stop} from './rules.ts'

// What stands on the grass during a match and leaves with it: the net, the air
// bunkers, two mats, the flag, the players and the paint. Inside the group x is
// u and z is v, and the ground follows the real one of the stadium.

const flagColour=0xff3f96
export const flagTone='#ff3f96'
const grid=2,netHeight=3.4
const cols=Math.ceil((field.half+2)*2/grid)+1,rows=Math.ceil((field.side+2)*2/grid)+1

function carpet(){
  const k=Math.min(28,device.textureSize/(field.half*2+2)),canvas=document.createElement('canvas')
  canvas.width=Math.round((field.half*2+2)*k);canvas.height=Math.round((field.side*2+2)*k)
  const g=canvas.getContext('2d')!
  g.scale(k,k);g.translate(field.half+1,field.side+1)
  const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0')
  // Tape on the ground, to be seen on grass and on snow. Everything else stays the ground of the stadium.
  g.strokeStyle='rgba(255,122,47,.95)';g.lineWidth=.12
  g.strokeRect(-field.half,-field.side,field.half*2,field.side*2)
  g.setLineDash([.8,.6]);g.beginPath();g.moveTo(0,-field.side);g.lineTo(0,field.side);g.stroke();g.setLineDash([])
  g.beginPath();g.arc(0,0,1.5,0,7);g.stroke()
  for(const t of [0,1]){
    const u=(t?1:-1)*base.u
    g.fillStyle=hex(teamColour[t]);g.globalAlpha=.92;g.fillRect(u-base.a,-base.b,base.a*2,base.b*2);g.globalAlpha=1
    g.strokeStyle='#f4f5f7';g.lineWidth=.14;g.strokeRect(u-base.a+.2,-base.b+.2,base.a*2-.4,base.b*2-.4)
    g.fillStyle='#f4f5f7';g.beginPath()
    if(t){g.moveTo(u+1,0);g.lineTo(u-.8,-1);g.lineTo(u-.8,1)}else g.arc(u,0,.95,0,7)
    g.fill()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  return map
}
function mesh(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const g=canvas.getContext('2d')!
  g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(0,0,64,64)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function label(name:string,team:number){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=48
  const g=canvas.getContext('2d')!
  g.font='600 28px sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.lineJoin='round'
  g.strokeStyle='#000b';g.strokeText(name,128,25,248);g.fillStyle=team?'#ffd27a':'#b5d2ff';g.fillText(name,128,25,248)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
  sprite.scale.set(1.7,.32,1)
  return sprite
}
type Mark={team:number,body:number,u:number,v:number,h:number,n:T.Vector3,size:number,spin:number,long:number}
type Drop={team:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,left:number,size:number}

export function paintScene(world:World){
  const group=new T.Group(),mobile=device.mobile
  group.name='Paintball'
  const heights=new Float32Array(cols*rows)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const [x,z]=fieldPoint(i*grid-(field.half+2),j*grid-(field.side+2))
    heights[j*cols+i]=world.ground(x,z)
  }
  const level=heights[Math.floor(rows/2)*cols+Math.floor(cols/2)]
  group.position.set(fieldCentre[0],level,fieldCentre[1]);group.rotation.y=-fieldTurn
  /** Height of the ground inside the group. */
  const ground=(u:number,v:number)=>{
    const x=Math.max(0,Math.min(cols-1.001,(u+field.half+2)/grid)),y=Math.max(0,Math.min(rows-1.001,(v+field.side+2)/grid)),i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=j*cols+i
    return (heights[k]*(1-a)+heights[k+1]*a)*(1-b)+(heights[k+cols]*(1-a)+heights[k+cols+1]*a)*b-level
  }
  const add=<O extends T.Object3D>(o:O)=>{group.add(o);return o}
  const lay=new T.PlaneGeometry(field.half*2+2,field.side*2+2,44,26).rotateX(-Math.PI/2),p=lay.getAttribute('position')
  for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i))+.03)
  lay.computeVertexNormals()
  const chalk=add(new T.Mesh(lay,new T.MeshStandardMaterial({map:carpet(),transparent:true,roughness:.9,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})))
  chalk.receiveShadow=true

  // Posts and the net between them.
  const post=new T.CylinderGeometry(.045,.045,netHeight+.1,8).translate(0,(netHeight+.1)/2,0),along=6,across=4
  const edge:[number,number][]=[]
  for(let i=0;i<=along;i++)for(const s of [-1,1])edge.push([(i/along*2-1)*(field.half+.5),s*(field.side+.5)])
  for(let i=1;i<across;i++)for(const s of [-1,1])edge.push([s*(field.half+.5),(i/across*2-1)*(field.side+.5)])
  const posts=merge(edge.map(([u,v])=>[post.clone().translate(u,ground(u,v)-.05,v),0x3a4048] as const))
  post.dispose()
  const cushions=bunkers.map(k=>{
    const tone=Math.abs(k.u)<.01?0xff7a2f:k.u<0?0x3d8bf2:0xffb52e
    return [inflatable(k.a,k.b,k.h,tone).translate(k.u,ground(k.u,k.v)-.02,k.v),0] as const
  })
  const plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.42})
  const solid=add(new T.Mesh(merge([...cushions,[posts,0]]),plastic))
  solid.castShadow=solid.receiveShadow=true
  const netMap=mesh(),sides=[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]].map(([a,b,c,d])=>{
    const u1=a*(field.half+.5),v1=b*(field.side+.5),u2=c*(field.half+.5),v2=d*(field.side+.5),n=12,g=new T.PlaneGeometry(1,1,n,1),q=g.getAttribute('position'),uv=g.getAttribute('uv'),long=Math.hypot(u2-u1,v2-v1)
    for(let i=0;i<q.count;i++){
      const t=q.getX(i)+.5,up=q.getY(i)+.5,u=u1+(u2-u1)*t,v=v1+(v2-v1)*t
      q.setXYZ(i,u,ground(u,v)+up*netHeight,v);uv.setXY(i,t*long/.22,up*netHeight/.22)
    }
    return g
  })
  const net=new T.MeshBasicMaterial({alphaMap:netMap,color:0x20262c,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false})
  for(const g of sides){const o=add(new T.Mesh(g,net));o.renderOrder=3}

  // The flag: a pole with a cloth that moves in the wind.
  const flag=add(new T.Group()),pole=new T.Mesh(merge([[new T.CylinderGeometry(.022,.026,2.1,8).translate(0,1.05,0),0xf4f5f7],[new T.SphereGeometry(.045,10,8).translate(0,2.12,0),0xffd23c]]),plastic)
  const clothShape=new T.PlaneGeometry(.95,.6,10,4).translate(.475,0,0),still=Float32Array.from(clothShape.getAttribute('position').array)
  const cloth=new T.Mesh(clothShape,new T.MeshStandardMaterial({color:flagColour,roughness:.7,side:T.DoubleSide,emissive:flagColour,emissiveIntensity:.25}))
  cloth.position.y=1.76
  flag.add(pole,cloth)
  const ring=add(new T.Mesh(new T.RingGeometry(.75,.95,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:flagColour,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})))
  ring.renderOrder=2

  // Paint. Each team has its instances in one mesh: the oldest mark makes room for a new one.
  const most=mobile?80:160,marks:Mark[]=[],drops:Drop[]=[],ballsMost=48
  const many=(g:T.BufferGeometry,m:T.Material,n:number)=>{const o=add(new T.InstancedMesh(g,m,n));o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.boundingSphere=new T.Sphere(new T.Vector3(),42);o.count=0;o.setColorAt(0,new T.Color(1,1,1));return o}
  const blots=many(blot(),new T.MeshStandardMaterial({roughness:.22,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}),most)
  const wet=new T.MeshStandardMaterial({roughness:.3}),round=new T.IcosahedronGeometry(1,1)
  const spray=many(round,wet,160),shells=many(round.clone(),new T.MeshBasicMaterial({toneMapped:false}),ballsMost)
  blots.receiveShadow=true
  const inks=teamColour.map(c=>new T.Color(c)),m=new T.Matrix4(),q=new T.Quaternion(),spin=new T.Quaternion(),at=new T.Vector3(),size=new T.Vector3(),front=new T.Vector3(0,0,1),dir=new T.Vector3()
  let time=0,dirty=true,men:Figures|undefined,gone=false
  const ready=figures(10).then(f=>{if(gone)return f.dispose();men=f;group.add(f.group)})
  const tags=new Map<number,{who:string,sprite:T.Sprite}>()
  const project=new T.Vector3()
  return {
    group,ready,ground,
    get drawn(){return {marks:marks.length,drops:drops.length,men:!!men}},
    /** A burst where a ball ends, and a mark that stays. `body` is who wears it, -1 for the field. */
    splash(team:number,s:Pick<Stop,'u'|'v'|'h'|'what'|'who'|'top'>,du:number,dv:number,body=-1,big=1){
      const n=new T.Vector3(-du,0,-dv).normalize(),y=ground(s.u,s.v)+s.h
      if(s.what==='ground'||s.top)n.set(0,1,0)
      else if(s.what==='bunker'){
        const k=bunkers[s.who],x=s.u-k.u,z=s.v-k.v
        if(k.b===undefined)n.set(x,0,z).normalize()
        else if(Math.abs(Math.abs(x)-k.a)<Math.abs(Math.abs(z)-k.b))n.set(Math.sign(x),0,0);else n.set(0,0,Math.sign(z))
      }
      if(s.what!=='net'){
        if(marks.length>=most)marks.shift()
        const wall=s.what==='bunker'&&!s.top
        marks.push({team,body,u:s.u-n.x*.035,v:s.v-n.z*.035,h:s.h-(s.top?.02:0),n,size:(.13+Math.random()*.08)*big,spin:wall?0:Math.random()*6.3,long:wall?1.25+Math.random()*.5:1})
        dirty=true
      }
      for(let i=0,c=Math.round((mobile?7:12)*big);i<c&&drops.length<160;i++){
        const a=Math.random()*6.3,w=.5+Math.random()*1.9
        drops.push({team,x:s.u,y,z:s.v,vx:n.x*1.9+Math.cos(a)*w,vy:n.y*2+.6+Math.random()*2.2,vz:n.z*1.9+Math.sin(a)*w,left:.35+Math.random()*.35,size:.012+Math.random()*.022*big})
      }
    },
    clean(body:number){for(let i=marks.length;i--;)if(marks[i].body===body){marks.splice(i,1);dirty=true}},
    clear(){marks.length=drops.length=0;dirty=true},
    frame(dt:number,bodies:readonly Body[],balls:readonly Ball[],f:{u:number,v:number,holder:number},camera:T.Camera){
      time+=dt
      men?.frame(bodies,dt,camera.position)
      for(let i=drops.length;i--;){
        const d=drops[i]
        d.left-=dt;d.vy-=9.8*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt
        if(d.left<=0||d.y<ground(d.x,d.z))drops.splice(i,1)
      }
      drops.forEach((d,i)=>{spray.setMatrixAt(i,m.compose(at.set(d.x,d.y,d.z),q.identity(),size.setScalar(d.size)));spray.setColorAt(i,inks[d.team])})
      spray.count=drops.length
      balls.slice(0,ballsMost).forEach((b,i)=>{
        dir.set(b.du,b.dh,b.dv).normalize()
        shells.setMatrixAt(i,m.compose(at.set(b.u,ground(b.u,b.v)+b.h,b.v),q.setFromUnitVectors(front,dir),size.set(.055,.055,.2)));shells.setColorAt(i,inks[b.team])
      })
      shells.count=Math.min(ballsMost,balls.length)
      // Marks move only on a player, and there only while he stands painted.
      if(dirty||marks.some(k=>k.body>=0)){
        dirty=false
        marks.forEach((k,i)=>{
          q.setFromUnitVectors(front,k.n).multiply(spin.setFromAxisAngle(front,k.spin))
          blots.setMatrixAt(i,m.compose(at.set(k.u,ground(k.u,k.v)+k.h,k.v).addScaledVector(k.n,.045),q,size.set(k.size,k.size*k.long,1)));blots.setColorAt(i,inks[k.team])
        })
        blots.count=marks.length;blots.instanceMatrix.needsUpdate=true;blots.instanceColor!.needsUpdate=true
      }
      for(const o of [spray,shells]){o.visible=o.count>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
      const carrier=bodies[f.holder],y=ground(f.u,f.v)
      flag.position.set(f.u-(carrier?Math.cos(carrier.yaw)*.26:0),y+(carrier?.55:0),f.v-(carrier?Math.sin(carrier.yaw)*.26:0))
      flag.rotation.y=.5
      const c=clothShape.getAttribute('position') as T.BufferAttribute
      for(let i=0;i<c.count;i++)c.setZ(i,Math.sin(still[i*3]*7-time*7)*.09*still[i*3]/.95)
      c.needsUpdate=true
      ring.visible=!carrier;ring.position.set(f.u,y+.04,f.v);ring.scale.setScalar(1+.08*Math.sin(time*4))
    },
    /** Names over the heads of people; bots have none. */
    names(list:readonly {u:number,v:number,state:string}[],people:readonly [number,string][],name:(name:string)=>string){
      for(const [i,tag] of tags)if(!people.some(([j,who])=>i===j&&who===tag.who)){group.remove(tag.sprite);tag.sprite.material.map?.dispose();tag.sprite.material.dispose();tags.delete(i)}
      for(const [i,who] of people){
        let tag=tags.get(i)
        if(!tag){tags.set(i,tag={who,sprite:label(name(who),i<5?0:1)});group.add(tag.sprite)}
        tag.sprite.visible=list[i].state!=='out'&&list[i].state!=='bench'
        tag.sprite.position.set(list[i].u,ground(list[i].u,list[i].v)+2.12,list[i].v)
      }
    },
    /** A point of the field in the city. */
    world(u:number,v:number,h:number,out:T.Vector3){const [x,z]=fieldPoint(u,v);return out.set(x,level+ground(u,v)+h,z)},
    /** Where a place is on the screen, kept inside its edges. */
    screen(camera:T.Camera,u:number,v:number,h:number){
      this.world(u,v,h,project).project(camera)
      const behind=project.z>1,x=behind?-project.x:project.x,y=behind?-Math.abs(project.y)-1:project.y
      const w=innerWidth,tall=innerHeight
      return {x:Math.max(44,Math.min(w-44,(x+1)/2*w)),y:Math.max(Math.min(130,tall*.3),Math.min(tall*.62,(1-y)/2*tall))}
    },
    dispose(){
      gone=true
      group.removeFromParent();men?.dispose()
      for(const {sprite} of tags.values()){sprite.material.map?.dispose();sprite.material.dispose()}
      group.traverse(o=>{
        if(!(o instanceof T.Mesh))return
        o.geometry.dispose()
        for(const m of [o.material].flat() as T.MeshStandardMaterial[]){m.map?.dispose();m.alphaMap?.dispose();m.dispose()}
        if(o instanceof T.InstancedMesh)o.dispose()
      })
    }
  }
}
export type PaintScene=ReturnType<typeof paintScene>
export const word=(team:0|1)=>team?tr('Жовті'):tr('Сині')
