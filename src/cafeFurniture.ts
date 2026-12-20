import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {pair,tableTop,type TablePlan} from './cafeTable.ts'

const board=new RoundedBoxGeometry(1,1,1,1,.034)
const disc=new T.CylinderGeometry(.5,.5,1,36)
const wood=new T.MeshStandardMaterial({roughness:.49})

// Grain follows the boards through instance transforms. Derivatives fade
// the thin seams in the distance without another texture or window probe.
wood.onBeforeCompile=s=>{
  const varying='varying vec2 grain; varying vec2 boardUV;\n'
  s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    boardUV=position.xz;
    grain=vec2(position.x,position.z+position.y*.04);
    #ifdef USE_INSTANCING
      grain*=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
      grain.x+=mod(instanceMatrix[3].x,8.);
    #endif
  `)
  s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=grain;
    float lane=p.y*8.;
    float seed=fract(sin(floor(lane)*13.7)*256.);
    float wave=p.y+.002*sin(p.x*18.+seed*18.)+.004*sin(6.*p.x+lane);
    float knot=length(vec2(fract(p.x*.8+seed)-.5,3.*(fract(lane)-.5)));
    wave+=.009*exp(-knot*7.);
    float fine=sin(2950.*wave+3.*sin(440.*wave)+2.*sin(p.x*31.));
    float detail=1.-smoothstep(.00045,.0028,fwidth(wave));
    float joint=min(fract(lane),1.-fract(lane));
    float seam=(1.-smoothstep(.002,.005+fwidth(lane),joint))*(1.-smoothstep(.02,.08,fwidth(lane)));
    float shade=1.-smoothstep(.022,.1,length(boardUV*vec2(1.65,.79)));
    diffuseColor.rgb*=1.-shade*.56;
    diffuseColor.rgb*=(.88+.16*seed+.069*sin(wave*310.+seed*9.)+.084*fine*detail)*(1.-.64*seam);
  `)
}

const up=new T.Vector3(0,1,0)
export function tableSurface(batch:Batch,p:Point,y:number,angle:number,plan:TablePlan,tone:number){
  batch.stamp(plan===pair?disc:board,wood,p[0],y+tableTop-.032,p[1],plan.width,.064,plan.depth,
    new T.Quaternion().setFromAxisAngle(up,-angle),tone)
}

const leaf=new T.SphereGeometry(.5,7,4).translate(0,.43,0)
const pot=new T.LatheGeometry([[0,0],[.043,0],[.047,.005],[.057,.077],[.063,.078],
  [.063,.093],[.054,.093],[.054,.085],[0,.085]].map(([r,h])=>new T.Vector2(r,h)),24)
const leafPaint=new T.MeshStandardMaterial({roughness:.68})
export function herbPot(batch:Batch,[x,z]:Point,y:number,seed:number,lod:number){
  batch.block(x,y+tableTop,z,1,1,1,0xb55b39,0,pot)
  batch.block(x,y+tableTop+.087,z,.109,.005,.109,0x39291d,0,disc)
  for(let i=0;i<(lod?9:27);i++){
    const a=seed+i*2.4,t=.28+(i*7%13)*.093
    const q=new T.Quaternion().setFromEuler(new T.Euler(t,a,0,'YXZ'))
    batch.stamp(leaf,leafPaint,x,y+tableTop+.084,z,.045,.15-.044*t,.013,q,
      [0x598332,0x859c42,0x41622a,0x657c2c][i%4])
  }
}
