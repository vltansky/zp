// OSM 36577543, from Sobornyi to former Pravdy. World coordinates keep the
// same repair and runoff paths across terrain pages, LODs and probe cameras.
export const aprilBlockTile=(i:number,j:number)=>i>=-1&&i<=0&&j>=-4&&j<=-2

export const aprilBlockAxis=`
vec2 aprilBlockUV(vec2 world){
  vec2 p=world-vec2(69.09,-426.61);
  return vec2(dot(p,vec2(-.61063,.79191)),dot(p,vec2(-.79191,-.61063)));
}
`

export const aprilRoadFinish=`
// RGB carries newer binder, sealed cuts and kerb sediment.
vec3 aprilRoadLayer(vec2 p,float stone,float footprint){
  float limits=smoothstep(4.,12.,p.x)*(1.-smoothstep(212.,225.,p.x));
  if(limits<=0.||abs(p.y)>4.25)return vec3(0.);
  float fray=(stone-.15)*.26;
  float join=.63+clamp((p.x-71.)*.034,0.,.25)-clamp((p.x-142.)*.069,0.,.36)+fray;
  float section=smoothstep(12.,15.,p.x)*(1.-smoothstep(197.,204.,p.x));
  float shoulder=smoothstep(join-.10,join+.12,p.y)*(1.-smoothstep(3.27,3.5,p.y))*section;
  // Service cuts cross the carriageway and meet the newer strip at angles.
  // Widths are in metres, including the dark seal.
  vec3 breakAt=abs(vec3(p.x)-vec3(39.2,115.9,176.8)+p.y*vec3(.11,-.07,.10)+fray);
  float cut=min(breakAt.x,min(breakAt.y,breakAt.z));
  float trench=1.-smoothstep(.48,.55+footprint,cut);
  float seal=1.-smoothstep(.017,.051+footprint,abs(cut-.51));
  float joint=1.-smoothstep(.013,.055+footprint,abs(p.y-join));
  vec2 patchBase=abs((p-vec2(134.2,-.94))*mat2(.999,.045,-.045,.999))-vec2(3.7,.83);
  vec2 edgeBase=abs((p-vec2(58.4,-2.49))*mat2(.999,-.039,.039,.999))-vec2(5.3,.69);
  float patchEdge=min(max(patchBase.x,patchBase.y),max(edgeBase.x,edgeBase.y))+fray*.32;
  float repair=1.-smoothstep(-.06,.06+footprint,patchEdge);
  float repairSeal=1.-smoothstep(.026,.063+footprint,abs(patchEdge));
  float branch=abs(p.y+.55+.12*sin(p.x*.69)*sin(p.x*1.64));
  float sealedCrack=(1.-smoothstep(.019,.06+footprint,branch))
    *smoothstep(.01,.30,sin(p.x*.51))*(1.-shoulder);
  float kerb=smoothstep(2.85,3.45,abs(p.y));
  float silt=kerb*clamp(.4+.23*sin(p.x*.42)+.22*sin(p.x*1.51)+fray,0.,1.);
  return limits*vec3(max(max(shoulder*.79,trench),repair),max(max(joint*section,seal),max(repairSeal,sealedCrack))*.82,silt);
}
`

export const aprilFacadeFinish=`
// Street fronts of the Sobornyi 173 return and the corner block at 1/5.
// Grade, frontage intervals and setback are derived from their footprints.
vec2 aprilFront(vec2 p){
  float lower=smoothstep(15.,17.,p.x)*(1.-smoothstep(64.,66.,p.x))
    *(1.-smoothstep(.32,1.3,abs(p.y+12.49+.0205*(p.x-16.))));
  float upper=smoothstep(119.,122.,p.x)*(1.-smoothstep(209.,211.,p.x))
    *(1.-smoothstep(.32,1.3,abs(p.y+6.4-.0123*(p.x-121.))));
  return vec2(lower,upper);
}

// Strongest variation is where the wall meets the pavement. Higher up,
// pale skim-coat repairs and narrow runoff paths follow the window bays.
void aprilWallFinish(vec2 p,float height,float wall,float wet,float footprint,inout vec3 color,inout float roughness){
  vec2 front=aprilFront(p);
  float strength=(front.x*.56+front.y)*wall;
  if(strength<=0.)return;
  float grade=mix(76.42+clamp(p.x-20.,0.,44.)*.024,77.29+.32*sin(clamp((p.x-121.)/89.,0.,1.)*3.14),front.y);
  float h=height-grade;
  float close=1.-smoothstep(.048,.26,footprint);
  float field=facadeNoise(vec2(p.x*.91,h*.88));
  float flakes=mix(facadeNoise(vec2(p.x*17.,h*22.)),.5,smoothstep(.024,.072,footprint));
  float chip=smoothstep(.60,.86,field*.72+flakes*.39)*close;
  float base=1.-smoothstep(.46,.89,h+.19*(field-.5));
  float cap=1.-smoothstep(1.2,1.74,h);
  float salt=smoothstep(.47,.75,field*.83+.18*flakes)*cap;
  float splash=(1.-smoothstep(.09,.64,h+.41*(field-.5)))*(.46+.54*field);
  float bays=front.y>.5?4.39:4.05;
  float bay=floor((p.x+.43)/bays);
  float joint=(fract((p.x+.43)/bays)-.5)*bays;
  float runSeed=facadeHash(vec2(bay,8.));
  float runoff=(1.-smoothstep(.11,.27+footprint,abs(joint+.38*(runSeed-.5))))
    *(1.-smoothstep(.18,1.28,mod(max(h+.74,0.),3.05)))*smoothstep(.19,.63,runSeed);
  float plinthRepair=(1.-smoothstep(.68,1.10,abs(joint)))*smoothstep(.52,.82,runSeed)*base;
  vec3 render=color*mix(vec3(1.15,1.27,1.41),vec3(1.42,1.46,1.51),field);
  render=mix(render,color*vec3(.81,.86,.89)+vec3(.021,.021,.020),chip*.76);
  vec3 plinth=color*vec3(1.47,1.67,1.89)+vec3(.022,.027,.033);
  plinth*=mix(.84,1.15,field);
  plinth=mix(plinth,color*vec3(.82,.89,1.03)+vec3(.022,.018,.016),plinthRepair*.76);
  render=mix(render,plinth,base*.88);
  render+=salt*vec3(.073,.076,.074)*(1.-wet*.47);
  render*=1.-splash*(.27+.28*wet)-runoff*(.36+.18*wet);
  color=mix(color,render,strength);
  roughness=clamp(roughness+strength*(.12*salt+.13*chip-.16*wet*splash-.08*wet*runoff),.30,1.);
}
`
