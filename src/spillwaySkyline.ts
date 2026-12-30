import {spillwayLight} from './spillwayLight.ts'
import {appendHalls,hallGlazing} from './powerhouseSkyline.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import {spillwayFace} from './damSilhouette.ts'
import {project} from './horizonShader.ts'

// At 1.5 km several metres can quantize to the same depth. Paint the gate,
// concrete pier and lifted water on one surface, with pixel-width filtering.
export function spillwaySkyline(w:World,uniforms:Record<string,T.IUniform>,atmosphere:string){
  const vertices:number[]=[],coords:number[]=[],indices:number[]=[]
  const downstream:number[]=[]
  const bays:number[]=[]
  for(const [bay,{left,right,flow}] of spillwayFace(w).entries()){
    // Use the crest direction through the whole profile. The apron and
    // overhang would otherwise reverse the pier shadow at the folds.
    const dx=right[3][0]-left[3][0],dz=right[3][2]-left[3][2]
    const length=Math.hypot(dx,dz)
    const x=dz/length,z=-dx/length
    for(let i=0;i<left.length;i++){
      bays.push(bay,bay+1)
      downstream.push(x,z,x,z)
      const j=vertices.length/3
      vertices.push(...left[i],...right[i])
      coords.push(0,i,Number(flow),1,i,Number(flow))
      if(i>0)indices.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  appendHalls(w,vertices,coords,indices)
  // Halls share the draw but use their own glazing shader.
  while(downstream.length<vertices.length/3*2)downstream.push(0,0)
  const geometry=new T.BufferGeometry()
  while(bays.length<vertices.length/3)bays.push(-1)
  geometry.setAttribute('lightBay',new T.Float32BufferAttribute(bays,1))
  geometry.setAttribute('downstream',new T.Float32BufferAttribute(downstream,2))
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('station',new T.Float32BufferAttribute(coords,3))
  geometry.setIndex(indices)
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,
    vertexShader:project+`
      uniform vec3 sunVector;
      attribute vec3 station;
      attribute float lightBay;
      attribute vec2 downstream;
      varying vec2 exposure;
      varying float bayCoord;
      varying vec3 bay,location;
      void main(){
        bay=station;
        bayCoord=lightBay;
        exposure=vec2(dot(downstream,sunVector.xz),dot(vec2(-downstream.y,downstream.x),sunVector.xz));
        location=position;
        gl_Position=projectBank(location,length(location.xz-cameraPosition.xz));
      }`,
    fragmentShader:atmosphere+hallGlazing+spillwayLight+`
      uniform float seconds;
      varying vec3 bay;
      varying vec2 exposure;
      varying float bayCoord;
      vec3 gateColor(){
        float across=abs(bay.x-.5)*2.;
        float aa=clamp(fwidth(bay.x),.012,.45);
        float pier=smoothstep(.79-aa,.79+aa,across);
        float underside=3.52+.54*(1.-across*across);
        float dy=max(.01,fwidth(bay.y)*.5);
        float recess=smoothstep(3.-dy,3.+dy,bay.y)*(1.-smoothstep(underside-dy,underside+dy,bay.y));
        vec3 concrete=mix(vec3(.19,.17,.16),vec3(.49,.44,.38),smoothstep(.1,1.32,bay.y));
        float side=exposure.y>0.?1.-bay.x:bay.x;
        float reach=.1+.62*abs(exposure.y);
        float shade=1.-smoothstep(reach-aa,reach+aa,side);
        float sun=max(0.,exposure.x)*(1.-rain);
        vec3 ambient=mix(vec3(.21,.26,.34),vec3(.68),rain);
        vec3 light=ambient+vec3(1.48,1.34,1.17)*sun;
        vec3 color=concrete*(ambient+(light-ambient)*(1.-.86*shade));
        color*=1.-.52*smoothstep(2.4,3.,bay.y);
        color=mix(color,vec3(.028,.041,.058),recess);
        float water=bay.z*(1.-smoothstep(3.13-dy,3.13+dy,bay.y));
        float fine=1.-smoothstep(.07,.2,aa);
        float fall=bay.y*8.+seconds*3.8;
        float spray=.71+.12*fine*sin(fall+sin(bay.x*31.))*sin(43.*bay.x);
        spray+=.42*(1.-smoothstep(.4,1.54,bay.y));
        water*=1.-smoothstep(.53-aa,.8+aa,across);
        color=mix(color,vec3(.84,.94,1.)*spray,water);
        color=mix(color,concrete*(light+.42*abs(exposure.y)*(1.-rain))*1.45,pier);
        return color*.26;
      }
      void main(){
        if(bay.z<0.&&!gl_FrontFacing)discard;
        vec3 color=bay.z<0.?hallColor(bay.xy,bay.z> -1.5)*.32:gateColor();
        gl_FragColor=crossingAir(color);
        float night=pow(1.-daylight,1.4)*exp(-.00042*distance(location,cameraPosition));
        if(bayCoord>=0.)gl_FragColor.rgb+=night*floodlight(bayCoord,location.y)*(.72+.82*color);
        else if(bay.y<4.){
          float glazing=smoothstep(.055,.1,abs(fract(bay.x+.5)-.5));
          float west=step(-1.5,bay.z);
          float windowBand=smoothstep(1.92,2.04,bay.y)*(1.-smoothstep(2.36,2.52,bay.y));
          float pane=.78+.22*sin(39.*bay.x);
          float apron=exp(-18.*(bay.y-.64)*(bay.y-.64));
          vec3 wall=vec3(.76,.19,.018)*(1.36-.91*west)*smoothstep(1.,2.,bay.y);
          vec3 windows=mix(vec3(5.,3.,1.8),vec3(3.,1.58,.29),west);
          gl_FragColor.rgb+=night*(wall+windows*windowBand*pane*glazing+
            vec3(.125,.15,.91)*apron*glazing);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  const face=new T.Mesh(geometry,material)
  face.name='distant-gates'
  face.renderOrder=-197
  return face
}
