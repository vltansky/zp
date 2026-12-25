import * as T from 'three'
import type {Drink} from './cafeSeats.ts'

// The half-litre pub mug: a plain band under the rim, ten arched flutes
// pressed into the wall below it and a thick, heavy base. The flutes are
// real geometry on the outer wall. The beer shader repeats their slope, so
// each one bends the light through the beer like a small lens.
const mug={r:.043,inner:.0388,h:.15,bottom:.014,flutes:10,crest:.106,foot:.013,press:.003}
const cup={r:.04,inner:.0378,h:.072,bottom:.006}

const flute=(angle:number,y:number)=>{
  const u=Math.abs(angle*mug.flutes/(2*Math.PI)-Math.round(angle*mug.flutes/(2*Math.PI)))*2
  // The top of a flute is an arch, the bottom runs out into the foot.
  const top=mug.crest-.021*(1-Math.sqrt(Math.max(0,1-u*u)))
  const along=T.MathUtils.smoothstep(y,mug.foot-.004,mug.foot+.008)*(1-T.MathUtils.smoothstep(y,top-.007,top))
  return along*(1-u*u*u*u)
}

// What a bent ray sees. The street is already in the sky light map, so
// neither the glass nor the beer needs a second pass over the scene.
const surroundings=`
  vec3 street(vec3 ray,float blur){
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
      return textureLod(envMap,envMapRotation*ray,roughnessToMip(blur)).rgb*envMapIntensity;
    #elif NUM_HEMI_LIGHTS > 0
      return mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5+.5*ray.y)*.32;
    #else
      return ambientLightColor*.32;
    #endif
  }
  // Pale walls and paving wash the blue out of the light at table height.
  vec3 around(vec3 ray,float blur){
    vec3 c=street(ray,blur);
    return mix(dot(c,vec3(.3,.55,.15))*vec3(1.03,1.,.95),c,.15);
  }
`
const noise=`
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float cloud(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
`
// Object space carries the ray, so patterns stay put while the glass tips.
const inside='varying vec3 brew; varying vec3 brewEye;\n'
function carry(shader:T.WebGLProgramParametersWithUniforms,extra=''){
  shader.vertexShader=inside+(extra?'attribute float solid; varying float body;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    brew=position;
    brewEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
    ${extra}
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n uniform mat4 modelMatrix;')
}
type Shared={
  // Seconds for the rising bubbles, the level in the glass and the plane of
  // the beer below its head, all in the glass's own space.
  time:{value:number};level:{value:number};surface:{value:T.Vector4}
}

// Clear glass adds its reflections at full strength and hides little of what
// is behind it. Blending multiplies by alpha, so divide the light by it first.
function glassMaterial(shared:Shared){
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.05,transparent:true,depthWrite:false,side:T.DoubleSide})
  material.name='Beer glass'
  material.customProgramCacheKey=()=>'cafe-glass'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    carry(shader,'body=solid;')
    shader.fragmentShader=inside+'varying float body; uniform float level;\n'+shader.fragmentShader
      .replace('void main() {',surroundings+noise+`
      // Cold glass gathers dew where the beer still chills it.
      vec3 bead(vec2 p,float size){
        vec2 cell=floor(p/size),d=p/size-cell-.5;
        float seed=hash(cell);
        d-=(vec2(hash(cell+7.),hash(cell+19.))-.5)*.5;
        float r=.12+.2*seed*seed,k=length(d)/r;
        float shown=step(.48,hash(cell+3.))*(1.-smoothstep(.18,.6,length(fwidth(p))/size));
        return vec3(d/r,1.)*shown*(1.-smoothstep(.8,1.,k));
      }
      void main() {`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 wall=vec2(atan(brew.z,brew.x)*${mug.r},brew.y);
      // Only the near side shows its dew.
      float cold=float(gl_FrontFacing)*(1.-body)*(1.-smoothstep(level-.012,level+.004,brew.y))*smoothstep(.008,.02,brew.y);
      vec3 dew=cold>.01?bead(wall,.0052)+bead(wall+.013,.0027):vec3(0.);
      dew*=cold;
      {
        vec3 round=normalize(vec3(brew.x,0.,brew.z)),along=vec3(-round.z,0.,round.x);
        vec3 slope=(viewMatrix*modelMatrix*vec4(along*dew.x+vec3(0.,dew.y,0.),0.)).xyz;
        normal=normalize(normal+slope*.75);
      }
      `)
      .replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float facing=clamp(abs(dot(normal,eye)),0.,1.);
      vec3 shine=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
      shine=min(shine,vec3(4.));
      shine=mix(vec3(dot(shine,vec3(.35,.5,.15))),shine,.25);
      // Seen edge-on a wall is centimetres thick: it bends the street hard
      // and turns a faint bottle green. The handle and base always do.
      vec3 bent=transformDirectionByInverseViewMatrix(refract(-eye,faceforward(normal,-eye,normal),.66),viewMatrix);
      float edge=pow(1.-facing,2.6);
      float thick=clamp(edge*.6+body*(.14+.3*(1.-facing)),0.,.8);
      vec3 seen=around(bent,.06)*mix(vec3(1.),vec3(.80,.90,.85),edge)*(1.25+.9*smoothstep(.55,.95,edge));
      // Light piles up along the ridge between two flutes and in their arches.
      float u=(fract(atan(brew.z,brew.x)*${(mug.flutes/(2*Math.PI)).toFixed(5)}+.5)-.5)*2.,au=abs(u);
      float arch=${mug.crest}-.021*(1.-sqrt(max(0.,1.-u*u))),outerWall=step(.0395,length(brew.xz))*(1.-body);
      float pressed=smoothstep(.013,.02,brew.y)*(1.-smoothstep(arch-.001,arch+.0015,brew.y))*outerWall;
      float line=smoothstep(.80,.93,au)*pressed+(1.-smoothstep(.0,.0022,abs(brew.y-arch+.001)))*outerWall*.8;
      float hollow=smoothstep(.45,.85,au)*(1.-smoothstep(.85,.95,au))*pressed;
      float mist=cold*(.045+.05*cloud(wall*420.))*(1.-min(1.,dew.z));
      vec3 light=shine+seen*thick+around(vec3(0.,1.,0.),.9)*(mist*.8+.04*min(1.,dew.z)+.13*line);
      float cover=clamp(thick+mist+max(shine.r,max(shine.g,shine.b))*.25+.10*line+.13*hollow,.004,1.);
      outgoingLight=light/cover;
      diffuseColor.a=cover;
      #include <opaque_fragment>
    `)
  }
  return material
}

// Follow the refracted ray through the beer. Its length gives the colour
// (Beer's own law), and its far end is the street, the base or the head.
function lagerMaterial(shared:Shared){
  const material=new T.MeshStandardMaterial({color:0xd98a1c,roughness:.3,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'cafe-lager'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    carry(shader)
    shader.fragmentShader=inside+'uniform float time; uniform vec4 surface;\n'+shader.fragmentShader
      .replace('void main() {',surroundings+noise+`
      const float R=${mug.inner-.0008};
      float exitWall(vec3 p,vec3 d,float r){
        float a=max(dot(d.xz,d.xz),1e-5),b=dot(p.xz,d.xz),c=dot(p.xz,p.xz)-r*r;
        float h=b*b-a*c;
        return h<0.?-1.:(-b+sqrt(h))/a;
      }
      // Strings of bubbles climb from a few spots and swell on the way up.
      float strings(vec3 p,float r,float columns,float salt){
        float a=atan(p.z,p.x)/6.2831853*columns,column=floor(a);
        float seed=hash(vec2(column,salt));
        if(seed>.62)return 0.;
        float gap=.0035+.008*hash(vec2(column,salt+5.)),speed=.028+.03*seed;
        float v=(p.y-time*speed)/gap,cell=floor(v),pick=hash(vec2(cell,column+salt*17.));
        if(pick>.8)return 0.;
        vec2 d=vec2((fract(a)-.5-.3*(seed-.3)+.02*sin(p.y*230.+seed*40.))/columns*6.2831853*r,(fract(v)-.5-.4*(pick-.4))*gap);
        float size=(.00018+.00026*pick)*(1.+p.y*7.),aa=max(fwidth(p.y),.00004);
        float k=length(d);
        float disc=1.-smoothstep(size-aa,size+aa,k);
        return disc*(.35+.65*smoothstep(size*.25,size*.9,k))*min(1.,size/aa);
      }
      void main() {`)
      .replace('#include <opaque_fragment>',`
      vec3 ray=normalize(brew-brewEye);
      vec3 n=normalize(vec3(brew.x,0.,brew.z));
      vec3 up=surface.xyz;
      if(dot(up,brew)>surface.w-.0004)n=up;
      else{
        // Slope of the arched flute in front of this point of the beer.
        float u=(fract(atan(brew.z,brew.x)*${(mug.flutes/(2*Math.PI)).toFixed(5)}+.5)-.5)*2.;
        float arch=${mug.crest}-.021*(1.-sqrt(max(0.,1.-u*u)));
        float on=smoothstep(${mug.foot},${mug.foot+.006},brew.y)*(1.-smoothstep(arch-.006,arch,brew.y));
        float lip=smoothstep(arch-.009,arch-.004,brew.y)*(1.-smoothstep(arch-.002,arch+.001,brew.y));
        n=normalize(n+vec3(-n.z,0.,n.x)*u*(.34+.55*abs(u*u*u))*on+vec3(0.,.42*lip-.34*on*smoothstep(${mug.foot+.010},${mug.foot},brew.y),0.));
      }
      if(dot(n,ray)>0.)n=-n;
      vec3 d=refract(ray,n,.746);
      float wall=max(exitWall(brew,d,R),0.);
      float base=d.y<-.001?(brew.y-${mug.bottom})/-d.y:1.;
      float climb=dot(up,d);
      float head=climb>.001?(surface.w-dot(up,brew))/climb:1.;
      float path=clamp(min(wall,min(base,head)),0.,.16);
      vec3 far=brew+d*path;
      vec3 out3=normalize(vec3(far.x,0.,far.z));
      vec3 leave=refract(d,-out3,1.34);
      if(dot(leave,leave)<.01)leave=reflect(d,-out3);
      // Diffuse light only: a grazing highlight divided by the beer's dark
      // blue would burn a coloured spark into the edge.
      vec3 lit=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(material.diffuseColor,vec3(.01));
      vec3 lamps=vec3(0.);
      #if NUM_POINT_LIGHTS > 0
        IncidentLight lamp;
        for(int i=0;i<NUM_POINT_LIGHTS;i++){
          getPointLightInfo(pointLights[i],-vViewPosition,lamp);
          lamps+=lamp.color;
        }
      #endif
      // A lamp on any side lights the whole glass from within.
      float glow=dot(lit+lamps*.16,vec3(.3,.5,.2));
      vec3 seen=around(normalize(mat3(modelMatrix)*leave),.12);
      // The base gathers light from all round, the head shines down softly.
      // Blend between the ends, or the beer shows a hard waterline inside.
      seen=mix(seen,vec3(1.,.95,.84)*glow*.62,smoothstep(-.012,.012,wall-head));
      seen=mix(seen,around(vec3(0.,1.,0.),.8)*.34+glow*.15,smoothstep(-.016,.016,min(wall,head)-base));
      seen=seen*1.35+glow*.22;
      vec3 pass=exp(-path*vec3(1.2,12.5,58.));
      vec3 beer=seen*pass;
      // A little haze scatters daylight and lamps back out of the beer.
      beer+=glow*vec3(.74,.285,.012)*(1.-exp(-path*19.));
      float sparkle=strings(brew+d*.0012,R,34.,1.);
      float back=exitWall(brew,d,R*.66);
      if(back>0.&&back<path)sparkle+=.6*strings(brew+d*back,R*.66,21.,2.);
      sparkle+=.38*strings(far,R,30.,3.);
      vec3 bubble=(around(vec3(0.,1.,0.),.5)*.5+glow*.5)*mix(vec3(1.,.72,.3),vec3(1.,.93,.74),.55);
      beer=mix(beer,bubble,clamp(sparkle,0.,1.)*.62);
      // The last millimetres under the head are cloudy with rising foam. An
      // edge pixel can lie above the surface: unclamped it turns cyan.
      float under=max(0.,surface.w-dot(up,brew)),churn=exp(-under*330.)*.75+exp(-under*95.)*.25;
      outgoingLight=clamp(mix(beer,vec3(1.,.80,.42)*glow*.85,churn*.8),0.,3.);
      #include <opaque_fragment>
    `)
  }
  return material
}

// The head: dense cream on top with a few open bubbles, coarser against the
// glass and at the bottom, where it is still draining into the beer.
function headMaterial(shared:Shared){
  const material=new T.MeshStandardMaterial({color:0xfff3da,roughness:.86,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'cafe-head'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    carry(shader)
    shader.fragmentShader=inside+'uniform vec4 surface;\n'+shader.fragmentShader
      .replace('void main() {',noise+`
      // Distance to the nearest and second nearest bubble centre: x is the
      // wall between two bubbles, y the depth inside one, z its own shade.
      vec3 cells(vec2 p){
        vec2 i=floor(p),f=fract(p);
        float a=9.,b=9.,id=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+37.));
          float d=length(g+o*.86-f);
          if(d<a){b=a;a=d;id=o.x;}else b=min(b,d);
        }
        return vec3(b-a,a,id);
      }
      float froth(vec2 p,float scale){
        float px=length(fwidth(p))*scale;
        if(px>.9)return .5;
        vec3 c=cells(p*scale);
        float open=smoothstep(.55,.95,c.z);
        return mix(.5,(1.-smoothstep(.0,.2+px,c.x))*.55+.5*(1.-open*(1.-smoothstep(.1,.5,c.y))),1.-smoothstep(.3,.9,px));
      }
      void main() {`)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float lid=smoothstep(.55,.9,abs(dot(normalize(cross(dFdx(brew),dFdy(brew))),surface.xyz)));
      vec3 skyward=normalize((viewMatrix*modelMatrix*vec4(surface.xyz,0.)).xyz);
      {
        // Foam scatters light round its own edge. Lean the side's normal up
        // and roll the top over into the glass.
        vec3 outward=normalize((viewMatrix*modelMatrix*vec4(brew.x,.0001,brew.z,0.)).xyz);
        float rim=smoothstep(.024,.0385,length(brew.xz));
        float lump=cloud(brew.xz*150.)-.5,lump2=cloud(brew.zx*150.+9.)-.5;
        vec3 crown=normalize(skyward+outward*rim*rim*.55+(viewMatrix*modelMatrix*vec4(lump,0.,lump2,0.)).xyz*.13);
        normal=normalize(mix(normalize(outward*.75+skyward*.65),crown,lid));
      }
      `)
      .replace('#include <opaque_fragment>',`
      vec2 skin=lid>.5?brew.xz:vec2(atan(brew.z,brew.x)*${mug.inner},brew.y);
      float rimWet=smoothstep(.0345,.0385,length(brew.xz));
      float fine=froth(skin,1150.),coarse=froth(skin+.3,430.);
      float drain=(1.-lid)*(1.-smoothstep(.0,.009,dot(surface.xyz,brew)-surface.w+.002*cloud(vec2(skin.x*400.,2.))));
      float open=mix(.22+.4*rimWet*lid,.75,(1.-lid)*.45+drain*.55);
      float shade=mix(fine,coarse,open);
      outgoingLight*=mix(vec3(.80,.69,.50),vec3(1.10,1.08,1.05),shade);
      outgoingLight*=mix(vec3(1.),vec3(.99,.86,.60),clamp(drain*.85+.25*(1.-lid)*(1.-shade),0.,1.));
      #include <opaque_fragment>
    `)
  }
  return material
}

// Foam that stayed on the glass. Every sip leaves a ragged ring where the
// head stood, thinning into lace and a few runs below it.
function laceMaterial(shared:Shared){
  const material=new T.MeshStandardMaterial({color:0xfff2dc,roughness:.8,transparent:true,depthWrite:false,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'cafe-lace'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared)
    carry(shader)
    shader.fragmentShader=inside+'uniform float level;\n'+shader.fragmentShader
      .replace('void main() {',noise+'void main() {')
      .replace('#include <opaque_fragment>',`
      float a=atan(brew.z,brew.x);
      // Wrap the noise on a circle: an angle would leave a seam.
      vec2 ring=vec2(cos(a),sin(a));
      float wave=.0035*(cloud(ring*3.1+7.)-.5)+.0016*(cloud(ring*9.)-.5);
      float y=${(mug.bottom+mug.h*.87).toFixed(4)}-brew.y+wave;
      float sipped=y/${(mug.h*.87*.09).toFixed(5)},row=floor(sipped),below=fract(sipped);
      float torn=cloud(vec2(a*7.+row*3.7,brew.y*330.))*.45+cloud(vec2(a*23.,brew.y*760.+row))*.55;
      float hold=.20+.26*hash(vec2(row,4.));
      float web=smoothstep(hold+below*.42,hold+below*.42+.3,torn);
      float holes=smoothstep(.25,.42,cloud(vec2(a*52.,brew.y*1300.)));
      web*=.45+.55*holes;
      float above=smoothstep(level-.0005,level+.0012,brew.y)*step(0.,y);
      diffuseColor.a=web*above*.86;
      if(diffuseColor.a<.01)discard;
      #include <opaque_fragment>
    `)
  }
  return material
}

// Two rings per layer. Project world up into the vessel and intersect the
// level plane with its inner wall. Near empty, only a circular segment is wet.
function layer(material:T.MeshStandardMaterial){
  const n=64,geometry=new T.BufferGeometry(),indices:number[]=[]
  const points=new T.BufferAttribute(new Float32Array(n*6),3).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    indices.push(i,i+n,j,j,i+n,j+n)
    if(i>0&&j)indices.push(0,i,j,n,n+j,n+i)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',points)
  const mesh=new T.Mesh(geometry,material)
  // The first frame may contain just a sliver. Bound all later refills too.
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.075,0),.1)
  function update(up:T.Vector3,r:number,bottom:number,low:number,high:number){
    const slope=Math.hypot(up.x,up.z),angle=Math.atan2(up.z,up.x)
    const arc=Math.acos(T.MathUtils.clamp((bottom*up.y-high)/Math.max(1e-8,slope*r),-1,1))
    for(let i=0;i<n;i++){
      const a=angle+Math.PI+arc*(2*i/(arc===Math.PI?n:n-1)-1)
      const x=r*Math.cos(a),z=r*Math.sin(a),d=x*up.x+z*up.z
      points.setXYZ(i,x,Math.max(bottom,(low-d)/up.y),z)
      points.setXYZ(i+n,x,Math.max(bottom,(high-d)/up.y),z)
    }
    points.needsUpdate=true
    geometry.computeVertexNormals()
  }
  return {mesh,update}
}

// Joins the parts of a vessel into one draw. `solid` marks thick glass.
function join(parts:[T.BufferGeometry,number][]){
  const position:number[]=[],normal:number[]=[],solid:number[]=[],index:number[]=[]
  for(const [g,thick] of parts){
    const start=position.length/3,p=g.attributes.position,n=g.attributes.normal
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i),p.getY(i),p.getZ(i))
      normal.push(n.getX(i),n.getY(i),n.getZ(i))
      solid.push(thick)
    }
    for(const i of g.index!.array)index.push(start+i)
    g.dispose()
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('solid',new T.Float32BufferAttribute(solid,1))
  g.setIndex(index)
  return g
}

// A handle swept along its curve with an oval section, flattened where the
// fingers lie. It ends just inside the wall.
function handle(points:[number,number][],width:number,depth:number){
  const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)),false,'centripetal')
  const n=36,m=14,position:number[]=[],index:number[]=[]
  for(let i=0;i<=n;i++){
    const t=i/n,p=curve.getPointAt(t),d=curve.getTangentAt(t)
    const flare=1+.45*Math.pow(Math.abs(2*t-1),6)
    for(let j=0;j<m;j++){
      const a=j/m*2*Math.PI,u=Math.cos(a)*depth*flare,v=Math.sin(a)*width*flare
      position.push(p.x+d.y*u,p.y-d.x*u,v)
      if(i<n){
        const k=(j+1)%m,q=i*m
        index.push(q+j,q+k,q+m+j,q+k,q+m+k,q+m+j)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function mugWall(){
  const across=mug.flutes*12,rows=[.0004,.0012,.004,.008,.0105,.013,.016,.02,.03,.042,.054,.066,.076,.083,.088,.092,.096,.1,.104,.108,.114,.13,.144,.148,.1495]
  const position:number[]=[],index:number[]=[]
  for(const [i,y] of rows.entries())for(let j=0;j<across;j++){
    const a=j/across*2*Math.PI
    const foot=y<.004?.0022*(1-y/.004)**2:0,lip=y>.147?.0009*((y-.147)/.0025)**2:0
    const r=mug.r-foot-lip-mug.press*flute(a,y)
    position.push(r*Math.cos(a),y,r*Math.sin(a))
    if(i){
      const k=(j+1)%across,q=(i-1)*across
      index.push(q+j,q+across+j,q+k,q+k,q+across+j,q+across+k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const lathe=(points:[number,number][])=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),56)

function beerMug(group:T.Group,shared:Shared){
  const glass=new T.Mesh(join([
    [mugWall(),0],
    // Rounded lip and the inner wall above and behind the beer.
    [lathe([[mug.r-.0009,.1495],[mug.r-.002,mug.h],[mug.inner+.0008,.1494],[mug.inner,.147],[mug.inner,.08],[mug.inner,mug.bottom+.003]]),0],
    // The punt under the base catches a bright ring of light.
    [lathe([[mug.inner-.001,mug.bottom+.0005],[.02,mug.bottom-.001],[0,mug.bottom-.0015]]),1],
    [lathe([[0,.005],[.018,.0044],[.032,.002],[.037,.0007],[mug.r-.0022,.0004]]),1],
    [handle([[mug.r-.003,.121],[.055,.1225],[.0715,.1155],[.0785,.099],[.0785,.066],[.073,.046],[.058,.034],[mug.r-.003,.031]],.0068,.0046),1]
  ]),glassMaterial(shared))
  glass.name='Glass'
  // The beer and its head are opaque; lace lies between them and the glass.
  glass.renderOrder=2
  const lace=new T.Mesh(new T.CylinderGeometry(mug.inner-.0002,mug.inner-.0002,mug.h-.02,64,1,true).translate(0,mug.h/2+.004,0),laceMaterial(shared))
  lace.name='Lace'
  lace.renderOrder=1
  group.add(lace,glass)
  return {lace}
}

function coffeeCup(group:T.Group){
  const china=new T.MeshStandardMaterial({color:0xf6f2e9,roughness:.17,side:T.DoubleSide})
  const body=new T.Mesh(join([
    [lathe([[0,.003],[.022,.003],[.0235,0],[.0255,0],[.0265,.003],[.0335,.012],[.0383,.027],[.0398,.045],[.04,cup.h-.001],[.0394,cup.h],[.0384,cup.h],[cup.inner,cup.h-.0012],[.0376,.045],[.036,.028],[.031,.014],[.024,cup.bottom],[0,cup.bottom]]),0],
    [handle([[.0375,.058],[.05,.0605],[.0592,.053],[.0588,.038],[.05,.0265],[.036,.0245]],.0046,.0029),0]
  ]),china)
  group.add(body)
}

function crema(){
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.36,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'cafe-crema'
  material.onBeforeCompile=shader=>{
    carry(shader)
    shader.fragmentShader=inside+shader.fragmentShader
      .replace('void main() {',noise+'void main() {')
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=brew.xz*31.;
      float turn=length(p)*2.2;
      p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
      p+=1.4*vec2(cloud(p*2.1),cloud(p*2.1+8.));
      float veil=cloud(p*2.6)*.6+cloud(p*7.)*.4,edge=smoothstep(.029,.0365,length(brew.xz));
      diffuseColor.rgb=mix(vec3(.17,.066,.021),vec3(.47,.245,.092),smoothstep(.28,.7,veil));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.34,.15),edge*.75);
      diffuseColor.rgb*=.84+.3*hash(floor(brew.xz*2600.));
    `)
  }
  return material
}

export function vessel(drink:Drink){
  const group=new T.Group(),beer=drink==='beer',{h,r,bottom,inner}=beer?mug:cup
  const shared:Shared={time:{value:0},level:{value:h},surface:{value:new T.Vector4(0,1,0,h)}}
  const liquid=layer(beer?lagerMaterial(shared):new T.MeshStandardMaterial({color:0x2a160b,roughness:.2,side:T.DoubleSide}))
  const foam=layer(beer?headMaterial(shared):crema())
  foam.mesh.name='Foam'
  group.add(liquid.mesh,foam.mesh)
  const lace=beer?beerMug(group,shared).lace:undefined
  if(!beer)coffeeCup(group)
  const up=new T.Vector3(),inverse=new T.Quaternion()
  let last=-1,tilt=-1
  function fill(level:number,q:T.Quaternion){
    up.set(0,1,0).applyQuaternion(inverse.copy(q).invert())
    // Yaw alone leaves an upright surface unchanged.
    if(last===level&&tilt===1&&up.y===1)return
    last=level;tilt=up.y
    // The straight column would stick out of the cup's narrow foot, and
    // under the crema nobody sees it.
    liquid.mesh.visible=beer&&level>0
    foam.mesh.visible=level>.02
    // The cup narrows to its foot, so its surface shrinks as it empties.
    const radius=beer?inner-.0008:Math.min(inner-.0003,.024+.0145*Math.sqrt(level)),edge=radius*Math.hypot(up.x,up.z)
    const top=Math.min((bottom+h*.87*level)*up.y,h*up.y-edge-.001)
    // A fresh head stands two centimetres and settles while you drink.
    const head=Math.min(beer?.008+.013*level*level:.002,h*level*.35)
    liquid.update(up,radius,bottom,-1,top-head)
    foam.update(up,radius,bottom,top-head,top)
    shared.surface.value.set(up.x,up.y,up.z,top-head)
    shared.level.value=bottom+h*.87*level
    if(lace)lace.visible=level<.99
  }
  // Bubbles stop when the last of the beer is gone, or in a paused game.
  const fizz=(dt:number)=>{shared.time.value=(shared.time.value+dt)%600}
  return {group,fill,fizz,h,r,grip:new T.Vector3(beer?.078:.059,h*.55,0)}
}
