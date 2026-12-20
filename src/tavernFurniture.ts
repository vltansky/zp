import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {detailFrame} from './detailPlay.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {tableTop} from './cafeTable.ts'

const rail=(x:number,y:number,w:number,h:number)=>new T.BoxGeometry(w,h,.76).translate(x,y,0)
export const ladderBack=mergeGeometries([
  rail(0,.38,1,.24),rail(0,-.42,.8,.16),
  ...[-.39,-.19,0,.19,.39].map(x=>rail(x,-.04,Math.abs(x)>.3?.1:.068,.62))
])
ladderBack.name='ladder-back'
const pos=ladderBack.attributes.position
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i)
  pos.setZ(i,pos.getZ(i)+.37*y-1.25*x*x)
  if(y>.45)pos.setY(i,y-.21*x*x)
}
ladderBack.computeVertexNormals()

// The centre strip stays inside the cup and cutlery lanes. Bend the ends
// around the table edge instead of letting the cloth float over the apron.
const runner=new T.PlaneGeometry(1,1,64,12).rotateX(-Math.PI/2)
runner.name='woven-runner'
const cloth=runner.attributes.position
for(let i=0;i<cloth.count;i++){
  const x=cloth.getX(i),z=cloth.getZ(i),u=Math.abs(x)*2.32
  const drop=Math.max(0,u-.98)
  cloth.setXYZ(i,Math.sign(x)*(Math.min(u,.98)+drop*(.13+.05*Math.sin(z*21))),
    .002-drop+.00055*Math.sin(x*59+z*3),z*.204)
}
runner.computeVertexNormals()
const linen=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide})
linen.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    weave=(uv-.5)*vec2(2.32,.204);
  `)
  s.fragmentShader='varying vec2 weave;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float edge=abs(weave.y);
    float px=max(.00015,fwidth(edge));
    float band=1.-smoothstep(.001,.001+px,abs(abs(edge-.073)-.017));
    vec2 tile=vec2(fract(weave.x/.054)-.5,(edge-.073)/.054);
    float r=abs(tile.x)+abs(tile.y);
    float motif=1.-smoothstep(.05,.05+fwidth(r),abs(r-.205));
    float dotInk=1.-smoothstep(.045,.045+fwidth(r),r);
    float fade=1.-smoothstep(.002,.009,px);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.025,.017),max(band,motif)*fade);
    diffuseColor.rgb*=1.-.89*dotInk*fade;
    diffuseColor.rgb*=1.+.047*(sin(weave.x*2500.)+sin(weave.y*2400.))*
      (1.-smoothstep(.00045,.0014,max(fwidth(weave.x),px)));
  `)
}
const up=new T.Vector3(0,1,0)
const shaker=new T.CylinderGeometry(.36,.5,1,12)
const tray=new T.CylinderGeometry(.5,.46,1,24)
export function tavernTable(batch:Batch,p:Point,y:number,angle:number,frame:ReturnType<typeof detailFrame>,lod:number){
  const {block}=frame
  batch.stamp(runner,linen,p[0],y+tableTop,p[1],1,1,1,new T.Quaternion().setFromAxisAngle(up,-angle),0xf1dfb9)
  for(const side of [-1,1]){
    block([0,tableTop-.113,.31*side],1.81,.11,.047,0x61331d)
    block([.6*side,.39,0],.112,.73,.15,0x552f1f)
    block([.6*side,.063,0],.154,.095,.619,0x643722)
  }
  block([0,.225,0],1.16,.078,.062,0x5e331d)
  if(lod===2)return
  block([0,tableTop+.011,0],.184,.018,.151,0x633620,0,tray)
  for(const side of [-1,1]){
    block([side*.035,tableTop+.057,.015],.049,.074,.049,side<0?0xfff2d5:0x553928,0,shaker)
    block([side*.035,tableTop+.099,.015],.039,.014,.039,0xb6a58a,0,tray)
    if(!lod)for(let i=0;i<(side<0?3:1);i++){
      const a=i*2*Math.PI/3,r=side<0?.008:0
      block([side*.035+r*Math.cos(a),tableTop+.1062,.015+r*Math.sin(a)],.003,.0006,.003,0x37281b,0,shaker)
    }
  }
}
