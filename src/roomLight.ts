import * as T from 'three'
import {windowDressing} from './windowDressing.ts'
import {PatientTextures} from './patientTextures.ts'
import atlas from '../assets/window_rooms.webp'

// A shared, mipmapped strip keeps longitude repeatable at the seam.
// Its four rows use the source order in data/room_materials.mjs.
export const roomTexture=new PatientTextures().loadAsync(atlas).then(t=>{
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=T.RepeatWrapping
  t.flipY=false
  return t
})

export const roomProjection=`
  uniform sampler2D roomStrip;
  uniform float roomSeconds;
  varying vec4 roomCode;
  ${windowDressing}
  vec3 roomInterior(vec2 uv, vec3 delta, vec3 n, float metres){
    vec2 span=roomCode.xy*.025;
    float seed=floor(roomCode.z+.5);
    float slot=mod(seed,4.);
    float direction=slot<.5?.956:slot<1.5?.264:slot<2.5?.207:.167;
    vec3 right=vec3(n.z,0.,-n.x);
    vec2 slope=-vec2(dot(delta,right),delta.y)/max(.08,dot(delta,n));
    vec2 q=(uv-.5)*span;
    // Intersect the ray with a finite room, in metres. The eye looking
    // up from street level should see the ceiling, not the opposite floor.
    float depth=3.56+fract(seed*.617)*1.52;
    vec2 halfSize=max(vec2(1.72,1.44),span*.5+vec2(.53,.2));
    q.y+=.16;
    vec2 hit=(halfSize-sign(slope)*q)/max(abs(slope),vec2(.001));
    float t=min(depth,min(hit.x,hit.y));
    vec3 at=vec3(q+t*slope,t-depth*.5);
    if(mod(seed,8.)>3.5)at.x=-at.x;
    float longitude=direction+atan(at.x,at.z)*.159155;
    float latitude=.5-asin(clamp(normalize(at).y,-1.,1.))*.31831;
    float lod=clamp(log2(max(1.,metres*.17)),.15,3.8);
    float guard=exp2(ceil(lod))/256.;
    vec2 coord=vec2(longitude,(slot+clamp(latitude,guard,1.-guard))*.25);
    vec3 room=textureLod(roomStrip,coord,lod).rgb;
    room=mix(room,vec3(dot(room,vec3(.2126,.7152,.0722))),.38);
    // The curtain sits just behind the casement. Its projected edge moves
    // more slowly than the opposite wall and is independent of the frame.
    vec2 cloth=uv+slope*.154/span;
    float folds=sin(cloth.x*span.x*44.+.44*sin(cloth.y*3.7+seed)+seed);
    float gathered=curtainReach(seed)+.035*cos(cloth.y*4.+seed);
    float curtain=1.-smoothstep(-.016,.016,min(cloth.x-gathered,1.-cloth.x-gathered*.79));
    // Fade the slats and lace before they alias at street distances.
    float nearPane=1.-smoothstep(6.,15.,metres);
    float rail=.43+fract(seed*.193)*.43;
    float blind=step(.78,fract(seed*.32))*smoothstep(rail-.012,rail,cloth.y);
    float slat=fract((cloth.y-rail)*span.y*22.);
    float stripe=smoothstep(.0,.21,slat)*(1.-smoothstep(.68,1.,slat));
    float tape=1.-smoothstep(.003,.012,abs(abs(cloth.x-.5)-.29)*span.x);
    float thread=mix(.75+.14*folds+.068*folds*folds,.78, smoothstep(9.,23.,metres));
    vec3 linen=mix(vec3(.66,.6,.5),vec3(.54,.62,.64),fract(seed*.27))*thread;
    float lace=cos((cloth.y*span.y+.028*cos(cloth.x*span.x*33.))*54.);
    float sheer=step(.72,fract(seed*.458))*(.32+.125*lace*nearPane);
    vec3 inner=mix(.024+room,linen,max(sheer,.92*curtain));
    // A passer behind the net is a soft shadow on the cloth. Use the
    // opening seed for both the interval and direction, stable through LOD.
    if(metres<28.&&roomSeconds>0.&&(shopHour>17.||shopHour<6.)&&mod(seed,5.)<.5){
      float stepTime=mod(roomSeconds+seed*11.73,39.);
      if(stepTime<4.){
        vec2 person=(uv-.5)*span+slope*.58;
        person.x-=mix(-1.,1.,step(2.5,mod(seed,7.)))*(stepTime-2.)*(.7+.24*span.x);
        float head=length((person-vec2(0.,.23))*vec2(1.,.78));
        float shoulders=length(vec2(person.x,max(0.,person.y+.12)*1.35));
        float figure=1.-smoothstep(.04,.17,min(head,shoulders-.12));
        inner*=1.-figure*(.52-.19*curtain)*(1.-smoothstep(16.,28.,metres));
      }
    }
    vec3 shade=vec3(.61,.57,.51)*(.74+nearPane*(.46*stripe-.29-.24*tape));
    inner=mix(inner,shade,blind);
    vec2 reveal=min(cloth-.066,.934-cloth)*span;
    float jamb=smoothstep(-.01,.022,min(reveal.x,reveal.y));
    return mix(vec3(.163,.146,.125),inner,jamb);
  }
`
