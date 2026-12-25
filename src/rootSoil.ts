import * as T from 'three'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'
import {texture} from './surface.ts'
import dirt from '../assets/park_dirt.webp'

export const earth=new T.MeshLambertMaterial({map:texture(dirt),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
earth.customProgramCacheKey=()=>'root-soil'
earth.onBeforeCompile=s=>{
  // Darken the creases at the collar and break the boundary up with soil
  // detail. Fading the outer ring leaves the underlying path visible.
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    // The park scan is orange. Under a street tree the same soil is dusty grey.
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.45);
    vec2 root=vMapUv-.5;
    float angle=atan(root.y,root.x),r=length(root);
    float ridge=.5+.5*sin(7.*angle+2.2*r+sin(3.*angle));
    float rough=.027*cos(11.*angle)+diffuseColor.g*.43-.045*ridge;
    diffuseColor.rgb*=mix(.48,1.21,smoothstep(.075,.27,r+rough*.34))*(.88+.18*ridge);
    diffuseColor.a*=.74*(1.-smoothstep(.145,.43,r+rough));
  `)
}

function collar(){
  const sides=14,shape=new T.RingGeometry(.025,.5,sides,2).rotateX(-Math.PI/2)
  const p=shape.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const a=(i%(sides+1))*Math.PI*2/sides
    const ridge=Math.max(0,Math.sin(7*a+Math.sin(3*a)))
    const ring=Math.floor(i/(sides+1))
    p.setY(i,[.114+.03*ridge,.008+.024*ridge,0][ring])
  }
  shape.computeVertexNormals()
  return shape
}
const patch=collar()
const up=new T.Vector3(0,1,0)

export function rootSoil(b:Batch,height:Elevation,x:number,z:number,girth:number,angle:number){
  const normal=new T.Vector3(height(x-.5,z)-height(x+.5,z),1,height(x,z-.5)-height(x,z+.5)).normalize()
  const q=new T.Quaternion().setFromUnitVectors(up,normal).multiply(new T.Quaternion().setFromAxisAngle(up,angle))
  const width=Math.min(2.37,.98+girth*2.86)
  b.stamp(patch,earth,x,height(x,z)+.013,z,width,Math.min(1,girth*2.3),width*.86,q,0xd8cabc)
}
