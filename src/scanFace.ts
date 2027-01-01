import {Vector3,Vector4,type WebGLProgramParametersWithUniforms} from 'three'
import {blink,glance} from './portrait.ts'

/** Measured by data/scan_eyes.py, in metres of the standing body. A lid is a
 * plane of colour: its middle and the change over half an eye sideways and up. */
export type ScanFace={eyes:{at:number[];half:number[];tilt:number;lid:number[][]}[];mouth:number[][]}
/** x: how far the lids are down, y: where the eyes look, -1 to 1, z: smile. */
export type Living=Vector3

/** Eyes never rest: they jump, hold, and reach a glance before the head does. */
export function eyesAt(seed:number,time:number){
  const at=time/(.9+(seed%37)*.021)+(seed>>>9)%311,step=Math.floor(at)
  const jump=(n:number)=>{const h=Math.imul(n^seed,0x5bd1e995)>>>0;return h%5<2?0:((h>>>7)%200-100)/100}
  const ahead=glance(seed,time+.22)-glance(seed,time)
  const k=Math.min(1,(at-step)*14)
  return Math.max(-1,Math.min(1,.42*(jump(step-1)*(1-k)+jump(step)*k)+4*ahead))
}
const steps=32
/** The crowd sends its eyes as the length of the vector that turns the head.
 * The lids stay clear of both ends of a step: an open eye exactly on the end
 * rounds into the step below and shuts for one frame. */
export const eyeCode=(seed:number,time:number)=>1+2*Math.round((eyesAt(seed,time)+1)*steps/2)+.3+1.4*blink(seed,time)
export const eyesOf=(length:number)=>{const told=(length-1)/2,step=Math.floor(told);return {lids:((told-step)*2-.3)/1.4,look:step/(steps/2)-1}}
export const eyesAhead=1+steps,faceSeen=12
export const turnOf='normalize(gaze.xy)'

// Lids, eyes and a smile on the photographed face of a scan.
export function scanFace(s:WebGLProgramParametersWithUniforms,{eyes,mouth}:ScanFace,own?:Living){
  s.uniforms.eyeSpots={value:eyes.map(e=>new Vector4(e.at[0],e.at[1],e.half[0],e.half[1]))}
  s.uniforms.lidSkins={value:eyes.flatMap(e=>e.lid.map(c=>new Vector4(c[0],c[1],c[2],e.tilt)))}
  if(own){
    s.uniforms.living={value:own}
    s.uniforms.mouthEnds={value:new Vector4(mouth[0][0],mouth[0][1],mouth[1][0],mouth[1][1])}
  }
  const head=own?'uniform vec3 living;\n':'flat varying vec2 living;\n'
  s.vertexShader=head+(own?'uniform vec4 mouthEnds;\n':'')+s.vertexShader.replace('#include <skinning_vertex>',own?`
    if(living.z>0.){
      // The corners of the mouth go out and up and the cheeks swell above them.
      vec3 face=(bindMatrix*vec4(transformed,1.)).xyz,pull=vec3(0.);
      for(int i=0;i<2;i++){
        vec2 from=face.xy-(i==0?mouthEnds.xy:mouthEnds.zw);
        float out_=i==0?-1.:1.,near=exp(-dot(from,from)/.00022),cheek=exp(-dot(from-vec2(out_*.012,.026),from-vec2(out_*.012,.026))/.0003);
        pull+=near*vec3(out_*.006,.0085,-.002)+cheek*vec3(out_*.001,.002,.003);
      }
      transformed+=(inverse(bindMatrix)*vec4(pull*living.z*step(.05,face.z),0.)).xyz;
    }
    #include <skinning_vertex>`:`
    float told=length(gaze.xy)-1.;
    living=vec2(clamp((fract(told*.5)*2.-.3)/1.4,0.,1.),floor(told*.5)/${steps/2}.-1.);
    #include <skinning_vertex>`)
  s.fragmentShader=head+s.fragmentShader.replace('#include <map_pars_fragment>',`
    #include <map_pars_fragment>
    uniform vec4 eyeSpots[2],lidSkins[6];
    float wetEye=0.,lidded=0.;
    vec3 beside(vec3 skin,vec2 move,vec2 px,vec2 py,vec2 ux,vec2 uy,float det){
      vec2 shift=(ux*(move.x*py.y-move.y*py.x)+uy*(px.x*move.y-px.y*move.x))/det;
      // Past a seam of the photograph there is something else.
      return dot(shift,shift)<1e-4?textureGrad(map,vMapUv+shift,ux,uy).rgb:skin;
    }
    vec3 livingEyes(vec3 skin,vec3 at){
      for(int i=0;i<2;i++){
        vec2 q=at.xy-eyeSpots[i].xy;
        q.y-=lidSkins[i*3].w*q.x;q/=eyeSpots[i].zw;
        float bow=1.-q.x*q.x;
        if(bow<-.45||abs(q.y)>3.5)continue;
        float fine=fwidth(q.y);
        // Smaller than a few pixels an eye is a dark spot, and is left alone.
        float seen=1.-smoothstep(.7,1.4,fine);
        if(seen<=0.)continue;
        float inside=smoothstep(0.,.35,bow)*(1.-smoothstep(.55,1.,abs(q.y)/max(bow,.01)));
        // A glance reads the photograph a little to the side.
        vec2 px=dFdx(at.xy),py=dFdy(at.xy),ux=dFdx(vMapUv),uy=dFdy(vMapUv);
        float det=px.x*py.y-px.y*py.x;
        if(abs(det)<1e-12)continue;
        if(inside>0.)skin=beside(skin,vec2(-living.y*.2*eyeSpots[i].z*inside,0.),px,py,ux,uy,det);
        if(living.x>0.){
          // A lid is smooth skin. Reading it from the photograph does not work:
          // the picture of a face is cut up into small pieces.
          float open_=max(bow,0.),top=1.02*open_+.12,soft=max(.08,fine);
          float metre=1./eyeSpots[i].w,wide=.25*eyeSpots[i].z*metre,high=q.y*eyeSpots[i].w/eyeSpots[i].z;
          // The upper lid comes down most of the way, the lower one rises to meet it.
          float meet=-min(.62,.0026*metre)*open_,line=mix(top,meet,living.x),low=mix(-1.1*open_,meet+.16,living.x);
          float shut=max(smoothstep(line-soft,line+soft,q.y),(1.-smoothstep(low-soft,low+soft,q.y))*smoothstep(-1.05*open_-.35,-1.05*open_,q.y));
          float lid=shut*(1.-smoothstep(top+wide*.4,top+wide*1.5,q.y))*smoothstep(-.42,-.1,bow)*smoothstep(0.,.12,living.x);
          // It is round over the eye, and the crease stays above it.
          float round_=1.+.07*sin(3.14*clamp((q.y-line)/max(top-line,.1),0.,1.))*open_-.16*exp(-pow((q.y-top)/(.0011*metre),2.))*open_;
          vec3 cover=max(lidSkins[i*3].rgb+lidSkins[i*3+1].rgb*q.x+lidSkins[i*3+2].rgb*high,vec3(0.))*round_;
          skin=mix(skin,cover,lid*seen);lidded=lid*seen;
          wetEye=inside*seen*(1.-smoothstep(.2,.7,lid));
          // The lashes ride on the edge of the lid.
          float lash=(1.-smoothstep(.0003*metre,.0013*metre+fine,abs(q.y-line)))*smoothstep(0.,.4,bow)*smoothstep(.05,.3,living.x);
          skin*=1.-.5*lash*seen;
        }else wetEye=inside*seen;
      }
      return skin;
    }
  `)
}
