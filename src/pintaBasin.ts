import * as T from 'three'
import {roughGranite} from './fountainWater.ts'
import type {Site} from './landmarks.ts'
import {fountainRadius as r,yawU} from './pintaPlan.ts'

// Turned stone profiles traced from the winter photograph in ZaBor.
// The lower pool has a recessed water plane, the two cups stay dry.
// V follows the surface length. Staining collects in undercuts and at
// the water line, with continuous runoff streaks across the seam.
function turn(points:number[][],repeats:number,wet:boolean,flutes=0){
  const segments=96
  const g=new T.LatheGeometry(points.map(([radius,y])=>new T.Vector2(radius,y)),segments)
  const colors:number[]=[]
  for(let j=0;j<=segments;j++){
    const a=2*Math.PI*j/segments
    const drip=Math.pow(.5+.5*Math.sin(13*a+1.4*Math.sin(7*a)),5)
    let v=0
    for(let i=0;i<points.length;i++){
      const [r,h]=points[i],index=j*points.length+i
      // Shallow vertical cuts fade out before the bead at either end.
      const relief=(points[i][2]??0)*(.5-.5*Math.cos(flutes*a))
      if(relief){
        g.attributes.position.setXYZ(index,(r-relief)*Math.sin(a),h,(r-relief)*Math.cos(a))
      }
      if(i)v+=Math.hypot(r-points[i-1][0],h-points[i-1][1])
      g.attributes.uv.setXY(index,repeats*j/segments,v*1.64)
      const damp=wet?Math.max(0,1-Math.abs(h-.395)*12):0
      const lip=Math.max(0,-g.attributes.normal.getY(index))
      const light=(1-.26*lip-.33*damp-9*relief)*(1-.13*drip+.045*Math.sin(29*a+h*52))
      colors.push(light*(1-.22*damp),light,light*(1-.12*damp))
    }
  }
  if(flutes){
    g.computeVertexNormals()
    // The UV seam splits the first and last vertex columns.
    const normals=g.attributes.normal
    for(let i=0;i<points.length;i++){
      const j=i+segments*points.length
      const n=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,j)).normalize()
      normals.setXYZ(i,n.x,n.y,n.z)
      normals.setXYZ(j,n.x,n.y,n.z)
    }
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
const rim=turn([[r-.12,.13],[r-.12,.19],[r,.2],[r,.27],[r-.045,.3],
  [r-.045,.38],[r-.025,.4],[r-.025,.414],[r-.045,.425],
  [r-.045,.43],[r+.036,.46],[r+.046,.478],[r+.046,.52],[r+.033,.54],[r,.56],[r-.19,.56],[r-.21,.52],[r-.21,.32]],9,true)
const spindle=turn([[.36,.32],[.36,.49],[.32,.54],[.27,.56],[.27,.63],
  [.215,.7,.005],[.18,.75,.012],[.16,.86,.014],[.203,1,.017],
  [.25,1.09,.015],[.25,1.16],[.27,1.175],[.27,1.19],[.245,1.2],[.2,1.23],[.16,1.24],[.14,1.46],
  [.23,1.53],[.24,1.6],[.18,1.67],[.13,1.88,.009],[.11,2.13],[.16,2.22],[.1,2.34],[0,2.39]],2,true,12)
const cup=turn([[.13,-.3],[.31,-.26,.011],[.47,-.17,.015],[.54,-.08],
  [.575,-.077],[.58,-.068],[.613,-.063],
  [.63,-.025],[.61,0],[.54,0],[.5,-.07],[.38,-.14],[.13,-.2]],4,false,16)

export function pintaBasin(b:Site,x:number,y:number,z:number,stone:T.Material,water:T.Material,drum:T.BufferGeometry){
  b.at(x,y,z,yawU)
  const size=r*2
  const carved=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,
    map:roughGranite.map,bumpMap:roughGranite.map,bumpScale:.00085})
  // Worn limestone has less contrast than the polished granite scan.
  carved.customProgramCacheKey=()=>'pinta-carved-stone'
  carved.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb *= .29 + .34 * texture2D(map, vMapUv).r;')
  }
  b.put(0,-.13,0,size+1,.42,size+1,0x8c8172,undefined,stone)
  b.put(0,.115,0,size+.51,.07,size+.51,0x75695c,undefined,stone)
  // The upper tread is laid in individual slabs, with recessed joints.
  const pitch=(size+.53)/6
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const tint=[0xb5a894,0xc2b5a1,0xbeb09e,0xb7ab99][(i*5+j*3+i*j)%4]
    b.put((i-2.5)*pitch,.167,(j-2.5)*pitch,pitch-.007,.046,pitch-.007,tint,undefined,stone)
  }
  b.put(0,.27,0,size-.2,.17,size-.2,0x756f61,drum,stone)
  b.put(0,.378,0,size-.4,.04,size-.4,0x425557,drum,water)
  b.put(0,0,0,1,1,1,0xc4b59e,rim,carved)
  b.put(0,0,0,1,1,1,0xad9e84,spindle,carved)
  b.put(0,1.78,0,1,1,1,0xcabb9e,cup,carved)
  b.put(0,2.24,0,.57,.61,.57,0xcabb9e,cup,carved)
}
