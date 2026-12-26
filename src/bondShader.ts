import type * as T from 'three'

type Program=Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0]

const functions=`
  varying vec4 vBond;

  float blockSeed(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }

  // Integrate a line across the footprint of a screen pixel. A narrow
  // joint then loses contrast smoothly rather than aliasing at a distance.
  vec2 recess(vec2 q,vec2 halfWidth,vec2 pixel) {
    vec2 delta=abs(fract(q+.5)-.5);
    vec2 span=max(pixel,vec2(.00001));
    return clamp((halfWidth+.5*span-delta)/span,vec2(0.),min(2.*halfWidth/span,vec2(1.)));
  }

  void wallBond(inout vec3 colour,inout float rough,inout vec3 n,float dist){
    vec2 p=vBond.xy;
    vec2 pixel=fwidth(p);
    if(vBond.z<.5)return;
    bool banded=vBond.z>3.5;
    bool stone=vBond.z>2.5;
    bool ceramic=!stone&&vBond.z>1.5;
    vec2 start=p;
    if(banded)p.x=.5;
    else if(stone)p.x+=.5*mod(floor(p.y),2.);
    float distFade=1.-smoothstep(140.,190.,dist);
    float fade=(1.-smoothstep(.26,.82,max(pixel.x,pixel.y)))*distFade;
    if(fade<=.001)return;
    vec2 cell=floor(p);
    float grain=blockSeed(cell+vec2(29.,.5));
    vec2 halfWidth=banded?vec2(.0001,.042):stone?vec2(.0074,.014):ceramic?vec2(.008,.009):vec2(.0052,.011);
    // Patchy sealant follows the seam, without moving the panel grid.
    float wear=0.;
    if(ceramic){
      vec2 along=abs(fract(p+.5)-.5);
      float s=along.x<along.y?p.y:p.x;
      // Interpolate along the edge to avoid rectangular noise patches
      // on close views, then fade sub-pixel defects at street distance.
      float strip=floor(s*7.);
      float slow=mix(blockSeed(vec2(strip,11.)),blockSeed(vec2(strip+1.,11.)),
                     smoothstep(.0,1.,fract(s*7.)));
      float local=blockSeed(floor(start*98.));
      wear=(1.-smoothstep(.01,.055,min(along.x,along.y)))*
        (1.-smoothstep(.009,.045,max(pixel.x,pixel.y)))*
        (.62*slow+.38*mix(local,.5,smoothstep(.004,.012,max(pixel.x,pixel.y))));
      halfWidth*=.93+.62*wear;
    }
    vec2 amount=recess(p,halfWidth,pixel);
    if(banded){
      amount.x=0.;
      if(p.y<.5)amount.y=0.;
    }
    if(!stone){
      if(start.x<.25||start.x>vBond.w-.25)amount.x=0.;
      if(start.y<.5)amount.y=0.;
    }
    float seam=max(amount.x,amount.y)*fade;
    vec2 signedEdge=fract(p+.5)-.5;
    vec2 footprint=max(halfWidth,pixel);
    float edge=max(0.,1.-min(abs(signedEdge.x)/footprint.x,abs(signedEdge.y)/footprint.y)*.31);
    float variation=(grain-.5)*fade;
    if(stone){
      colour*=1.+vec3(.167,.201,.241)*variation;
      colour*=mix(1.,.961+.091*fract(p.y),fade);
    }else{
      colour*=1.+(ceramic?.16:.087)*variation;
      // Faded cement repairs follow the slab joint. Use both adjoining
      // panels' shared edge as the seed so the patch crosses the crack.
      vec2 joint=vec2(floor(p.x+.5),cell.y);
      if(joint.x>0.&&joint.x<vBond.w){
        float paint=blockSeed(joint+vec2(vBond.w,17.));
        float strip=1.-smoothstep(.008,.026,abs(signedEdge.x));
        float ends=smoothstep(.0,.1,min(fract(p.y),1.-fract(p.y)));
        float repair=strip*ends*smoothstep(.73,.87,paint)*(1.-smoothstep(.008,.04,pixel.x));
        colour=mix(colour,vec3(.46,.425,.36),repair*.52);
        rough=mix(rough,.94,repair);
      }
      // A narrow, faded lip above each floor is discoloured by rain.
      colour*=1.-.072*fade*(1.-smoothstep(.0,.057,fract(p.y)));
    }
    if(ceramic){
      vec2 tile=start*64.;
      vec2 texel=pixel*64.;
      float close=1.-smoothstep(.29,.82,max(texel.x,texel.y));
      vec2 grout=recess(tile,vec2(.027),texel);
      colour*=1.+close*(.104*(blockSeed(floor(tile))-.5)-.27*max(grout.x,grout.y));
      colour*=1.-.59*wear*wear;
      rough-=.105*close;
    }
    // Seams were resealed one by one: some are a pale line, some black mastic.
    float mastic=stone||ceramic?1.:.75+.75*blockSeed(floor(p+.5)+vec2(vBond.w,5.));
    colour*=1.-seam*(stone?.46:ceramic?.5:.33*mastic);
    rough=mix(rough,.97,seam);
    // Perturb toward the inside of the bevel. Work in the same view
    // frame as Three's light evaluation and the courtyard lamps.
    vec2 slope=-sign(signedEdge)*amount*edge*fade;
    vec3 up=mat3(viewMatrix)[1];
    n=normalize(n+(cross(up,n)*slope.x+up*slope.y)*.395);
  }
`
export function bondShader(program:Program){
  program.vertexShader='attribute vec4 bond; varying vec4 vBond;\n'+program.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\n vBond=bond;')
  program.fragmentShader=functions+program.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    wallBond(diffuseColor.rgb,roughnessFactor,normal,length(vViewPosition));
  `)
}
