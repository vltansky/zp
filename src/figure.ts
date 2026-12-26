import {features,garb,hemline} from './portrait.ts'

// Sam's bind pose is one broad man with his arms held away from the body.
// Everything here is worked out from the person's number, so nobody changes
// between waiting, boarding and the distance levels.

const share=(seed:number,salt:number)=>(Math.imul(seed^(seed>>>15),salt)>>>0)/2**32

type Figure={
  // Width of shoulders and arms outside the chest, against Sam's.
  frame:number
  // Tightness of the clothes, -1 to 1 for most and about 2 for heavy people.
  fit:number
  stoop:number
  tone:number
  // How far each arm swings, against the baked walk.
  left:number;right:number
  bag:number
  sleeveless:boolean
  // 0 plain, 1 flowers, 2 sailor stripes, 3 check, 4 chest print.
  print:number
  skirt:number;dress:boolean
  hem:number
  // Extra length of loose hair below the shoulders.
  hair:number
}
const known=new Map<number,Figure>()
export function figure(seed:number):Figure{
  let made=known.get(seed)
  if(made)return made
  const f=features(seed),cut=garb(seed),soft=f.tile<4,old=f.tile%4===3
  const wear=share(seed,0x6c8e9cf5),cloth=share(seed,0x3f5d2c1b)
  // Skirts and summer dresses, over the same trouser mesh.
  const robe=soft&&cut>=3&&(old||f.cut==='bob02'||f.cut==='ponytail01')&&wear<(old?.62:.5),dress=robe&&wear<(old?.3:.32)
  const length=share(seed,0x51ab4c5d)
  const skirt=robe?old?.34+.1*length:length<.45?.6-.08*length:length<.85?.46+.06*length:.33:0
  const bag=share(seed,0x1f83d9ab)<(soft?.5:.2)&&(seed>>>6)%6!==0?1+(seed>>>9)%2:0
  const lazy=share(seed,0x2545f491)
  const heavy=share(seed,0x0a54ff53)<(old?.36:soft?.13:.17),slack=((seed>>>11)%101)/50-1
  let left=lazy<.5?1:.35+lazy*.6,right=lazy<.5?1:1.25-lazy*.6
  if(bag)right=.12
  made={
    fit:heavy?1.55+.4*slack:slack,
    frame:heavy?.92+.1*share(seed,0x9b05688c):soft?.6+.1*share(seed,0x9b05688c):.7+.15*share(seed,0x9b05688c),
    stoop:old?.18+.4*share(seed,0x5be0cd19):.12*share(seed,0x5be0cd19),
    tone:share(seed,0x7b2f8e4d),
    left,right,bag,
    sleeveless:cut>=3&&share(seed,0x4cf5ad43)<(soft?(old?.12:.48):.07),
    print:cut<3?0:dress?cloth<.45?1:cloth<.6?2:cloth<.7?3:0:
      soft?cloth<.2?1:cloth<.36?2:cloth<.42?3:cloth<.55?4:0:cloth<.14?2:cloth<.32?3:cloth<.56?4:0,
    skirt,dress,
    hem:robe?skirt:hemline(seed,cut,f.tile),
    hair:f.cut==='bob02'&&!old?Math.max(0,share(seed,0x68e31da4)*1.7-.5):0,
  }
  if(known.size>4000)known.clear()
  known.set(seed,made)
  return made
}

// Shared by every batch, and by the bags and hats in JS below. It works on the
// posed body, so neighbouring meshes agree wherever they touch.
const chest=.135,waist=1,collar=1.45
export const figureShader=`
  {
    float side=abs(transformed.x);
    float limb=smoothstep(.52,.72,transformed.y)*(1.-smoothstep(1.47,1.53,transformed.y));
    float body=floor(walkSlope.z)/64.;
    transformed.x-=sign(transformed.x)*max(0.,side-${chest})*(1.-body)*limb;
    // Sam carries his shoulders high and square. Let them fall.
    transformed.y-=.3*max(0.,side-.105)*smoothstep(1.2,1.4,transformed.y)*limb;
    float lean=clamp(transformed.y-${waist.toFixed(1)},0.,${collar-waist});
    transformed.z+=walkSlope.w*lean*lean;
    transformed.y-=walkSlope.w*lean*lean*.3;
  }
`
export function figurePoint(e:number[],frame:number,stoop:number,limb:boolean){
  if(limb){
    const over=Math.max(0,Math.abs(e[12])-chest)
    e[12]-=Math.sign(e[12])*over*(1-frame)
  }
  const lean=Math.max(0,Math.min(collar-waist,e[13]-waist))
  e[14]+=stoop*lean*lean
  e[13]-=stoop*lean*lean*.3
}

// A skirt is made of the trouser legs above its hem: each leg's ring opens
// into one half of an ellipse and the inner side of the leg closes the gap
// between the halves. It hangs from the pelvis and the legs push it about.
// The first ring below the hem is drawn up inside, so no gap shows there.
// `below` and `above` say how far from the hem a ring of the mesh may be.
export const skirtFold=(below:number,above:number)=>`
  float robe=step(1.,mod(legStyle,2.)+.0001)*step(.02,legStyle);
  float seam=mod(legStyle,1.);
  vec3 leg=position;
  vec4 skirtAt=vec4(0.);
  if(robe>.5){
    if(leg.y<seam&&leg.y>seam-${below.toFixed(3)})transformed.y=seam+.025;
    if(leg.y>=seam){
      float y=leg.y<seam+${above.toFixed(3)}?seam:leg.y;
      float t=clamp((.93-y)/.43,0.,1.5);
      vec2 d=vec2(abs(leg.x)-mix(.105,.157,min(1.,t)),leg.z-.02);
      float bend=atan(d.y,d.x)*.86,turn=clamp(bend,-1.5708,1.5708);
      float flare=mix(.012,.075,fract(legStyle*.5*7.31));
      vec2 size=vec2(.176+.02*sin(min(1.,t)*3.14)+flare*t,.128+.025*min(1.,t)+flare*t);
      float gather=1.+.02*t*sin(turn*11.);
      // The halves cross by a few millimetres, or light shows between them.
      vec3 hang=vec3(sign(leg.x)*(size.x*cos(turn)-.003),y,.012+size.y*sin(turn))*vec3(gather,1.,gather);
      // The inner side of the leg stays well inside the cloth.
      hang.z-=(hang.z-.012)*.4*smoothstep(1.62,2.,abs(bend));
      skirtAt=vec4(hang,smoothstep(.0,.16,t));
      skirtAngle=sign(leg.x)*(1.5708-turn);
      transformed.xz=mix(transformed.xz,hang.xz,skirtAt.w);
      transformed.y=y;
    }
  }
`
// After skinning. Sitting down or climbing a step lifts the knee, and then the
// cloth follows the thighs instead.
export const skirtHang=`
  if(robe>.5&&skirtAt.w>0.){
    mat4 hip=getBoneMatrix(5.);
    vec3 hang=(hip*vec4(skirtAt.xyz,1.)).xyz;
    float y=skirtAt.y,t=clamp((.93-y)/.43,0.,1.);
    float cx=mix(.111,.157,t);
    vec3 a=y>.507?(getBoneMatrix(52.)*vec4(cx,y,.02,1.)).xyz:(getBoneMatrix(53.)*vec4(cx,y,.02,1.)).xyz;
    vec3 b=y>.507?(getBoneMatrix(54.)*vec4(-cx,y,.02,1.)).xyz:(getBoneMatrix(55.)*vec4(-cx,y,.02,1.)).xyz;
    float mid=(hip*vec4(0.,y,.02,1.)).z;
    float ahead=max(a.z,b.z)-mid,behind=min(a.z,b.z)-mid;
    float round=.5+.5*clamp((skirtAt.z-.012)/.12,-1.,1.);
    hang.z+=mix(behind,ahead,round)*.86;
    // The swinging leg pulls its own side of the hem along.
    hang.x+=.12*(a.z-b.z)*(round-.5)*t;
    vec3 knee=(getBoneMatrix(52.)*vec4(.155,.507,.023,1.)).xyz,other=(getBoneMatrix(54.)*vec4(-.155,.507,.023,1.)).xyz;
    vec3 top=(hip*vec4(0.,.935,0.,1.)).xyz;
    float standing=smoothstep(.12,.3,top.y-max(knee.y,other.y));
    transformed=mix(transformed,hang,skirtAt.w*standing);
    #ifdef FIGURE_LIT
      vec3 out_=normalize(vec3(skirtAt.x/.0324,.12,(skirtAt.z-.012)/.0196)*vec3(1.,30.,1.));
      vec3 lit=mat3(instanceMatrix)*out_;
      vNormal=normalize(mix(vNormal,normalize(normalMatrix*lit),skirtAt.w*standing));
    #endif
  }
`
// Printed cotton. \`at\` is metres on the cloth, \`w\` the size of a pixel there.
// Every print fades to its average before it can shimmer.
export const prints=`
  float speckle(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  vec3 printed(vec3 dye,float kind,vec2 at,float w){
    float light=dot(dye,vec3(.3,.6,.1));
    vec3 other=light>.3?dye*vec3(.32,.26,.4):mix(dye,vec3(.86,.83,.76),.78);
    if(kind<1.5){
      vec2 g=at*36.;
      float ink=0.,leaf=0.;
      g+=.45*vec2(sin(g.y*1.7),sin(g.x*1.3));
      for(int i=0;i<2;i++){
        vec2 q=g+float(i)*.5;vec2 c=floor(q);
        vec2 f=fract(q)-.5-.34*(vec2(speckle(c+float(i)*7.),speckle(c+3.7))-.5);
        float petal=length(f)-.1-.2*speckle(c+9.1)-.035*cos(5.*atan(f.y,f.x)+6.*speckle(c+1.3));
        float soft=.03+w*30.;
        if(i==0)ink=(1.-smoothstep(-soft,soft,petal))*step(.3,speckle(c+5.5));
        else leaf=(1.-smoothstep(-soft,soft,petal+.08))*(1.-ink);
      }
      vec3 bloom=mix(other,vec3(.72,.16,.13),step(.45,speckle(floor(at*.01)+dye.xy))*.8);
      vec3 mean=mix(dye,bloom,.16);
      return mix(mix(mix(dye,bloom,ink),dye*vec3(.55,.75,.42),leaf*.8),mean,smoothstep(.007,.018,w));
    }
    if(kind<2.5){
      float s=abs(fract(at.y*27.)-.5);
      float bar=1.-smoothstep(.17-w*27.,.17+w*27.,s);
      return mix(mix(dye,other,bar),mix(dye,other,.34),smoothstep(.012,.03,w));
    }
    if(kind<3.5){
      vec2 s=abs(fract(at*vec2(17.,17.))-.5),aa=vec2(w*17.);
      vec2 bar=1.-smoothstep(.2-aa,.2+aa,s),thin=1.-smoothstep(.02-aa*.4,.03+aa,abs(s-.36));
      float k=(bar.x+bar.y)*.36+(thin.x+thin.y)*.13;
      return mix(mix(dye,other,k),mix(dye,other,.33),smoothstep(.015,.035,w));
    }
    return dye;
  }
`
