// Reconstruct the three-colour embroidery strip in the October 2016 photos.
// Use the administration facade as the coordinate frame across page seams.
export const festivalPaving=`
 vec2 deltaSquare=st-vec2(2265.835,1170.165);
 vec2 uvSquare=vec2(dot(deltaSquare,vec2(.777,.629)),dot(deltaSquare,vec2(-.629,.777)));
 vec2 slabSquare=uvSquare/.245;
 float cutSquare=max(abs(uvSquare.x+2.)-76.,abs(uvSquare.y-33.4)-33.5);
 float fieldSquare=1.-smoothstep(.0,.29,cutSquare);
 vec2 cellSquare=floor(slabSquare);
 vec2 lineSquare=abs(fract(slabSquare)-.5);
 vec2 unitSquare=abs(mod(floor(uvSquare/.735)+vec2(6.,-71.),12.)-5.5);
 float ringSquare=unitSquare.x+unitSquare.y;
 float vividSquare=1.-step(1.1,abs(ringSquare-4.));
 vividSquare=max(vividSquare,1.-step(2.,ringSquare));
 vividSquare=max(vividSquare,step(4.,max(unitSquare.x,unitSquare.y))*(1.-step(1.,min(unitSquare.x,unitSquare.y))));
 float darkSquare=step(4.,unitSquare.x)*step(4.,unitSquare.y)*(1.-step(11.,ringSquare))+1.-step(2.,ringSquare);
 float stripSquare=1.-step(4.41,abs(uvSquare.y-56.595));
 float lightSquare=.89+.19*fract(52.982*fract(dot(cellSquare,vec2(.06711,.00583))));
 float aaSquare=clamp(max(fwidth(slabSquare.x),fwidth(slabSquare.y)),.002,.49);
 float edgeSquare=smoothstep(.47-aaSquare,.5,max(lineSquare.x,lineSquare.y));
 vec3 dyeSquare=mix(vec3(.467,.448,.404),vec3(.359,.155,.143),vividSquare*stripSquare);
 dyeSquare=mix(dyeSquare,vec3(.133,.139,.14),min(1.,darkSquare)*stripSquare);
 float surfaceSquare=.87+.65*dot(foot,vec3(.35,.55,.1))+.28*noiseVal.g;
 foot=mix(foot,dyeSquare*surfaceSquare*lightSquare*(1.-.34*edgeSquare*(1.-2.*aaSquare)),fieldSquare);
`
