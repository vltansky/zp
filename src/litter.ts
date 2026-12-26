import * as T from 'three'
import {device} from './deviceProfile.ts'
import {key,random,size,type World} from './geography.ts'
import {columns,litterOf} from './litterPlan.ts'
import {uploadFrom0} from './instanceTint.ts'
import {uploadOnce} from './uploadOnce.ts'

function skipStaticMatrixWorld(this:T.Object3D,force?:boolean){
  if(force)T.Object3D.prototype.updateMatrixWorld.call(this,true)
}

// Rubbish within a short walk of the camera, all in one draw call. Pieces
// come from litterPlan.ts, which runs while a near page is built.
const reach=device.mobile?24:36,capacity=device.mobile?220:900,step=5

// Sixteen sprites seen from above, drawn here instead of shipping a photo.
function sprites(){
  const cell=device.mobile?64:128,canvas=document.createElement('canvas')
  canvas.width=canvas.height=cell*4
  const g=canvas.getContext('2d')!,r=random(90117)
  const shape=(points:number[][],fill:string,shade='#0003')=>{
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath()
    g.fillStyle=fill;g.fill();g.strokeStyle=shade;g.lineWidth=1.5;g.stroke()
  }
  const line=(a:number,b:number,c:number,d:number,color:string,width:number)=>{
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()
  }
  const blob=(rx:number,ry:number,n:number,rough:number)=>Array.from({length:n},(_,i)=>{
    const a=i/n*6.283,k=1-rough*r();return [Math.cos(a)*rx*k,Math.sin(a)*ry*k]})
  const creases=(n:number,span:number)=>{for(let i=0;i<n;i++)line((r()-.5)*span,(r()-.5)*span,(r()-.5)*span,(r()-.5)*span,i%2?'#0002':'#fff5',2)}
  const leaf=(x:number,y:number,a:number,s:number,color:string)=>{
    g.save();g.translate(x,y);g.rotate(a)
    g.fillStyle=color;g.beginPath();g.moveTo(-s,0);g.quadraticCurveTo(0,-s*.75,s,0);g.quadraticCurveTo(0,s*.75,-s,0);g.fill()
    line(-s*1.25,0,s*.9,0,'#3a2c1a99',1.6);g.restore()
  }
  const draw:(()=>void)[]=[
    ()=>{for(let i=0;i<4;i++){g.save();g.translate((r()-.5)*70,(r()-.5)*70);g.rotate(r()*6);g.fillStyle='#e9e5da';g.fillRect(-13,-3,16,6);g.fillStyle='#c98a45';g.fillRect(3,-3,10,6);g.fillStyle='#4a4642';g.fillRect(-16,-3,4,6);g.restore()}},
    ()=>{shape(blob(42,36,13,.3),'#e6e3da');creases(9,56)},
    ()=>{shape([[-18,-44],[16,-46],[19,42],[-15,45]],'#efece4');for(let y=-34;y<34;y+=8)line(-10,y,8+r()*5,y,'#7774',2)},
    ()=>{shape([[-26,-40],[25,-42],[28,38],[-24,41]],'#ded9cf');g.fillStyle=['#a3262b','#2b4c8c'][0];g.fillRect(-25,-40,51,34);g.fillStyle='#efe9d8';g.fillRect(-14,-28,28,9)},
    ()=>{shape(blob(40,40,9,.35),'#8b857a');creases(6,50)},
    ()=>{shape([[-46,-32],[44,-36],[47,30],[-42,35]],'#f0eee6');g.fillStyle='#c9342c';g.fillRect(-38,-26,76,16);g.fillStyle='#e8bd36';g.fillRect(-36,-4,30,28);for(let y=0;y<26;y+=7)line(4,y,36,y,'#5556',2.5)},
    ()=>{shape([[-40,-13],[-24,-9],[24,-11],[42,-15],[40,14],[24,9],[-24,11],[-42,15]],'#d18b2c');line(-22,0,22,0,'#7a2a1c',7)},
    ()=>{shape([[-32,-42],[-10,-37],[12,-43],[34,-38],[31,2],[35,40],[8,37],[-14,42],[-34,36],[-29,0]],'#bd2f2a');g.fillStyle='#f2d14b';g.beginPath();g.ellipse(0,0,20,13,.2,0,7);g.fill();creases(7,60)},
    ()=>{g.fillStyle='#9fc0c6';g.beginPath();g.roundRect(-46,-14,66,28,9);g.fill();g.fillStyle='#b9d3d6';g.fillRect(-40,-9,52,6);shape([[20,-12],[36,-6],[36,6],[20,12]],'#a9c8cc');g.fillStyle='#2b62a8';g.fillRect(36,-7,10,14);g.fillStyle='#d9e4e4';g.fillRect(-22,-14,26,28);g.fillStyle='#2f7a45';g.fillRect(-22,-8,26,12)},
    ()=>{shape([[-34,-19],[-6,-23],[4,-17],[34,-20],[35,18],[6,21],[-4,16],[-34,20]],'#b9bdbd');g.fillStyle='#c89a2e';g.fillRect(-24,-17,46,32);creases(6,44)},
    ()=>{shape([[-30,-20],[32,-27],[32,27],[-30,20]],'#ece8de');g.fillStyle='#8a4a2a';g.fillRect(-6,-22,20,44);g.strokeStyle='#cfc8b8';g.lineWidth=5;g.strokeRect(29,-28,6,56)},
    ()=>{for(let i=0;i<8;i++)leaf((r()-.5)*84,(r()-.5)*84,r()*6,11+r()*6,['#8f6c2e','#a7852f','#7a5426','#6f7434'][i%4])},
    ()=>{for(let i=0;i<14;i++)leaf((r()-.5)*96,(r()-.5)*60,r()*6,9+r()*6,['#7d6230','#94762f','#64502a','#5e6a35'][i%4])},
    ()=>{shape([[-44,-30],[-8,-41],[20,-33],[46,-37],[38,6],[46,34],[6,30],[-22,40],[-46,24],[-36,-4]],'#dfe3e2');creases(11,72)},
    ()=>{shape([[-48,-34],[46,-40],[44,12],[30,14],[33,38],[-45,34]],'#a98455');for(let x=-40;x<44;x+=9)line(x,-33,x-1,31,'#6b4f2b44',2)},
    ()=>{for(let i=0;i<26;i++){g.save();g.translate((r()-.5)*92,(r()-.5)*92);g.rotate(r()*6);g.fillStyle=i%3?'#35302a':'#d3ccba';g.beginPath();g.ellipse(0,0,4.6,2.3,0,0,7);g.fill();g.restore()}},
  ]
  draw.forEach((paint,i)=>{
    g.save()
    g.translate((i%4+.5)*cell,(Math.floor(i/4)+.5)*cell);g.scale(cell/128,cell/128)
    paint();g.restore()
  })
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=device.anisotropy
  return map
}

export function litter(world:World){
  const g=new T.PlaneGeometry().rotateX(-Math.PI/2)
  const sprite=new T.InstancedBufferAttribute(new Float32Array(capacity),1)
  sprite.setUsage(T.DynamicDrawUsage)
  g.setAttribute('sprite',sprite)
  const material=new T.MeshLambertMaterial({map:sprites(),alphaTest:.42,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  material.customProgramCacheKey=()=>'litter'
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute float sprite;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      // Row zero is the top of the canvas.
      vMapUv=(vec2(mod(sprite,4.),3.-floor(sprite/4.))+.02+uv*.96)*.25;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed*=1.-smoothstep(${(reach*.7).toFixed(1)},${reach.toFixed(1)},distance(cameraPosition.xz,instanceMatrix[3].xz));
    `)
  }
  const mesh=new T.InstancedMesh(g,material,capacity)
  mesh.name='litter'
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  mesh.updateMatrixWorld=skipStaticMatrixWorld
  mesh.count=0
  const matrices=mesh.instanceMatrix.array as Float32Array
  const spriteIds=sprite.array as Float32Array
  const plans:Float32Array[]=[]
  const far=reach+step,far2=far*far
  let lastX=Infinity,lastZ=Infinity,pages=-1
  function frame(eye:T.Vector3){
    const cx=Math.round(eye.x/step),cz=Math.round(eye.z/step)
    plans.length=0
    const i0=Math.floor((eye.x-far)/size),i1=Math.floor((eye.x+far)/size)
    const j0=Math.floor((eye.z-far)/size),j1=Math.floor((eye.z+far)/size)
    for(let i=i0;i<=i1;i++)
      for(let j=j0;j<=j1;j++){
        const cell=world.cells.get(key(i,j)),plan=cell&&litterOf(cell)
        if(plan)plans.push(plan)
      }
    if(cx===lastX&&cz===lastZ&&pages===plans.length)return
    lastX=cx;lastZ=cz;pages=plans.length
    let n=0
    for(const p of plans)for(let k=0;k<p.length&&n<capacity;k+=columns){
      const px=p[k],pz=p[k+2],dx=px-eye.x,dz=pz-eye.z
      if(dx*dx+dz*dz>far2)continue
      const scale=p[k+4],c=Math.cos(p[k+3])*scale,s=Math.sin(p[k+3])*scale,gx=p[k+6]*2,gz=p[k+7]*2
      // Shear onto the slope, so the outline keeps its shape from above.
      const o=n<<4
      matrices[o]=c;matrices[o+1]=c*gx-s*gz;matrices[o+2]=-s;matrices[o+3]=0
      matrices[o+4]=0;matrices[o+5]=scale;matrices[o+6]=0;matrices[o+7]=0
      matrices[o+8]=s;matrices[o+9]=s*gx+c*gz;matrices[o+10]=c;matrices[o+11]=0
      matrices[o+12]=px;matrices[o+13]=p[k+1];matrices[o+14]=pz;matrices[o+15]=1
      spriteIds[n++]=p[k+5]
    }
    mesh.count=n
    mesh.visible=n>0
    if(n){
      uploadFrom0(mesh.instanceMatrix,n*16)
      uploadFrom0(sprite,n)
    }
  }
  return {mesh,frame}
}
