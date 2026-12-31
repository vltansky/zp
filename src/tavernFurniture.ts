import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {detailFrame} from './detailPlay.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {tableTop} from './cafeTable.ts'

const cushion=new RoundedBoxGeometry(1,1,1,2,.12)
const sofaBack=new RoundedBoxGeometry(1,1,1,2,.09)
sofaBack.name='sofa-back'

// The centre strip stays inside the cup and cutlery lanes. Bend the ends
// around the table edge instead of letting the cloth float over the apron.
const runner=new T.PlaneGeometry(1,1,64,12).rotateX(-Math.PI/2)
runner.name='woven-runner'
const cloth=runner.attributes.position
for(let i=0;i<cloth.count;i++){
  const x=cloth.getX(i),z=cloth.getZ(i),u=Math.abs(x)*1.48
  const drop=Math.max(0,u-.59)
  cloth.setXYZ(i,Math.sign(x)*(Math.min(u,.59)+drop*(.13+.05*Math.sin(z*21))),
    .002-drop+.00055*Math.sin(x*59+z*3),z*.16)
}
runner.computeVertexNormals()
const linen=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide})
linen.customProgramCacheKey=()=>'tavern-runner'
linen.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 weave;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    weave=(uv-.5)*vec2(1.48,.16);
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
  block([0,.38,0],.15,.74,.15,0x552f1f,0,tray)
  block([0,.055,0],.54,.08,.54,0x44342b,0,tray)
  for(const side of [-1,1]){
    const v=.78*side,h=frame.ground(0,v)
    block([0,h+.22,v],1.22,.39,.5,0x532c23)
    block([0,h+.72,v+side*.217],1.24,.55,.14,0x743e31,0,sofaBack)
    for(const u of [-.31,.31]){
      block([u,h+.445,v],.615,.1,.46,0x97513b,0,cushion)
      if(!lod)block([u,h+.72,v+side*.14],.61,.42,.071,0x884931,0,cushion)
    }
  }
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
