// Light and surface. The room is worked out, not drawn: a window with bars on the left, a pale ceiling, a dim wall behind the visitor.
export const SUN = [0.8, -0.22, -0.5];                                        // the way the light travels
export const WIN = { x: -1.55, z0: 0.36, z1: 1.4, y0: -0.12, y1: 0.76, cols: 3, rows: 3, bar: 0.012, edge: 0.03 };
export const WALL = { x0: -1.1, x1: 1.1, y0: -0.95, y1: 0.4 };                // the piece of wall that is kept as a live picture
export const SPREAD = 0.0075;                                                 // half-width of the sun, radians (real 0.0047, wider through old glass)
const f = (v) => { const s = String(v), t = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${t})` : t; };
const v3 = (a) => `vec3(${a.map(f).join(',')})`;
const len = Math.hypot(...SUN);

export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0,1);
  return mix(mix(mix(h31(i),h31(i+e.yxx),f.x),mix(h31(i+e.xyx),h31(i+e.yyx),f.x),f.y),mix(mix(h31(i+e.xxy),h31(i+e.yxy),f.x),mix(h31(i+e.xyy),h31(i+e.yyy),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
float fb3(vec3 p){ return vn3(p)*.55+vn3(p*2.1+5.1)*.29+vn3(p*4.3+9.7)*.16; }`;

export const glass = /* glsl */`varying vec2 vUv; ${NOISE} void main(){ vec2 q=vUv*2.-1.; gl_FragColor=vec4(.86+.56*vn(q*vec2(7.,3.)+3.)*vn(q*vec2(15.,5.)+9.)); }`;
export const COUNT = 16;
const LIGHT = /* glsl */`
#define N_L ${COUNT}
#ifndef TAPS
#define TAPS 4
#endif
uniform vec4 uL[N_L]; uniform vec3 uLN[N_L]; uniform vec3 uLC[N_L]; uniform mat4 uLM[N_L];
uniform highp sampler2DShadow uSky; uniform sampler2D uSunMap; uniform mat4 uSunMat; uniform float uTurn; uniform vec2 uSunSize;
uniform sampler2D uGlint, uGlass;
const vec3 S=${v3(SUN.map((v) => v / len))};
const vec3 SUNC=vec3(1.,.74,.46)*${f(12.5)};
float panes(float v,float a,float b,float n,float w){
  float e=smoothstep(a+${f(WIN.edge)}-w,a+${f(WIN.edge)}+w,v)*(1.-smoothstep(b-${f(WIN.edge)}-w,b-${f(WIN.edge)}+w,v));
  float c=(v-a)/(b-a)*n, k=round(c); if(k<.5||k>n-.5) return e; float g=(b-a)/n; 
  float d=abs(c-k)*g; return e*(1.-(smoothstep(-${f(WIN.bar)}-w,-${f(WIN.bar)}+w,d)-smoothstep(${f(WIN.bar)}-w,${f(WIN.bar)}+w,d))); }
// how much of the sun gets through the window to this place; old glass is never even
float windowSun(vec3 p){
  float t=(p.x-${f(WIN.x)})/S.x; vec3 q=p-S*t; float w=.004+t*${f(SPREAD)}*1.15;
  float g=textureLod(uGlass,q.zy*.5+.5,0.).r;
  return panes(q.z,${f(WIN.z0)},${f(WIN.z1)},${f(WIN.cols)},w)*panes(q.y,${f(WIN.y0)},${f(WIN.y1)},${f(WIN.rows)},w)*g; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// shadow of the things: looks how far away they are, and is softer the further
float thingSun(vec3 p,vec3 n,int count,float turn){
  vec3 q=(uSunMat*vec4(p+n*.0006,1.)).xyz*.5+.5; if(any(lessThan(q.xy,vec2(.004)))||any(greaterThan(q.xy,vec2(.996)))) return 1.;
  float reach=.0013, sum=0., hits=0.; // search
  for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.), a=float(i)*2.4+turn; float d=textureLod(uSunMap,q.xy+vec2(cos(a),sin(a))*r*reach*uSunSize.xy*2.2,0.).r; if(d<q.z-.0004){ sum+=d; hits++; } }
  if(hits<.5) return 1.;
  float gap=(q.z-sum/hits)*${f(3)}; float R=max(.00035,gap*${f(SPREAD)}*1.25), s=0.;
  for(int i=0;i<count;i++){ float r=sqrt((float(i)+.5)/float(count)), a=float(i)*2.39996+turn; vec2 u=q.xy+vec2(cos(a),sin(a))*r*R*uSunSize; 
    vec2 px=u*vec2(textureSize(uSunMap,0))-.5, w=fract(px); ivec2 b=ivec2(floor(px)); vec4 d=vec4(texelFetch(uSunMap,b,0).r,texelFetch(uSunMap,b+ivec2(1,0),0).r,texelFetch(uSunMap,b+ivec2(0,1),0).r,texelFetch(uSunMap,b+ivec2(1,1),0).r);
    vec4 k=step(q.z-.00035,d); s+=mix(mix(k.x,k.y,w.x),mix(k.z,k.w,w.x),w.y); }
  return s/float(count); }
// soft light: ten places in the window, six in the room, each with its own shadow
float seen(int i,vec3 p,float b,float turn){
  vec4 c=uLM[i]*vec4(p,1.); vec3 q=c.xyz/c.w*.5+.5; if(c.w<=0.||any(lessThan(q.xy,vec2(.012)))||any(greaterThan(q.xy,vec2(.988)))) return 1.;
  vec2 cell=vec2(float(i%4),float(i/4)); float s=0.; vec2 e=vec2(cos(turn),sin(turn))*b;
  vec2 o[4]; o[0]=e; o[1]=vec2(-e.y,e.x); o[2]=-e; o[3]=-o[1];
  for(int k=0;k<TAPS;k++) s+=texture(uSky,vec3((cell+clamp(q.xy+o[k]*(TAPS<2?0.:k<2?1.:.45),vec2(.004),vec2(.996)))*.25,q.z-.0009));
  return s/float(TAPS); }
vec3 skyLight(vec3 p,vec3 n,float turn){ vec3 e=vec3(0); 
  for(int i=0;i<N_L;i++){ vec3 d=uL[i].xyz-p; float r2=dot(d,d); d*=inversesqrt(r2); float c=dot(n,d); if(c<=0.) continue; float s=max(0.,-dot(uLN[i],d)); e+=uLC[i]*(c*s/r2*seen(i,p+n*.0012,.0075,turn)); }
  return e; }`;

// the wall once: which way it faces, how pale, how rubbed
export const wallSkin = /* glsl */`
varying vec2 vUv; uniform float uXs[7]; uniform vec4 uRub[7];
${NOISE}
float high(vec2 p){
  float trowel=fbm(vec2(p.x*3.1+p.y*1.3,p.y*5.2-p.x*.7)+2.), lumps=fbm(p*11.+31.), brush=vn(vec2(p.x*46.+fbm(p*9.)*7.,p.y*420.+vn(p*16.)*18.))*.5+vn(vec2(p.x*380.+vn(p*14.)*16.,p.y*52.+fbm(p*8.)*7.))*.5;
  float grain=vn(p*1500.)*.6+vn(p*800.)*.4, h=trowel*.0042+lumps*.0017+brush*.000045+grain*.00006;
  vec2 q=p*vec2(3.,2.4); float ridge=abs(vn(q*2.1+4.)-.5); h+=.0004*smoothstep(.05,0.,ridge)*smoothstep(.45,.7,vn(q+8.));      // edges left by the trowel
  float flake=smoothstep(.785,.797,fbm(p*vec2(15.,13.)+43.)+.06*fbm(p*90.)); h-=flake*.00032;                                             // paint that has come off
  float c=1.; for(int i=0;i<2;i++){ float k=float(i); vec2 w=p+vec2(fbm(p*5.+k*9.)-.5,fbm(p*5.+20.+k)-.5)*.11; float a=i==0?1.18:2.5; float d=abs(dot(w-vec2(.42-.95*k,-.52+.5*k),vec2(sin(a),-cos(a)))); c=min(c,mix(1.,smoothstep(0.,.0006,d),smoothstep(.34,.2,length(p-vec2(.5-1.02*k,-.6+.72*k))))); }
  h-=(1.-c)*.0007; return h; }
void main(){
  vec2 p=mix(vec2(${f(WALL.x0)},${f(WALL.y0)}),vec2(${f(WALL.x1)},${f(WALL.y1)}),vUv); vec2 e=vec2(${((WALL.x1 - WALL.x0) / 4096).toFixed(6)},0.);
  float h=high(p); vec2 g=vec2(high(p+e.xy)-high(p-e.xy),high(p+e.yx)-high(p-e.yx))/(2.*e.x);
  float cloud=fbm(p*vec2(2.6,2.1)+11.), cloth=fbm(p*vec2(13.,9.)+3.), fine=vn(vec2(p.x*60.+fbm(p*9.)*7.,p.y*420.+vn(p*16.)*18.));
  float flake=smoothstep(.785,.797,fbm(p*vec2(15.,13.)+43.)+.06*fbm(p*90.));
  float tone=.5+.55*(cloud-.5)+.42*(cloth-.5)+.05*(fine-.5), rub=0.;
  for(int i=0;i<7;i++){ vec2 d=p-vec2(uXs[i],0.); float r=length(d), a=atan(d.x,-d.y); // arcs scratched by whatever hangs here
    float in1=smoothstep(uRub[i].y*1.6,uRub[i].y*.2,abs(a+.05*sin(r*90.))); float band=exp(-pow((r-uRub[i].x)/uRub[i].z,2.)); float line=smoothstep(.62,.9,vn(vec2(r*1500.,a*2.+float(i)*9.)))*smoothstep(.3,.7,vn(vec2(r*220.,a*7.+float(i))));
    rub=max(rub,in1*(band*(.22+.35*vn(p*60.))+line*.75*smoothstep(uRub[i].z*2.6,0.,abs(r-uRub[i].x)))*uRub[i].w); }
  gl_FragColor=vec4(.5+g*.9,clamp(tone,0.,1.)*.98,clamp(max(rub*.6,flake*(.62+.38*vn(p*90.))),0.,1.)); }`;
export const WALL_COLOUR = /* glsl */`
uniform sampler2D uSkin;
vec3 wallPaint(vec4 k){ vec3 c=mix(vec3(.15,.25,.29),vec3(.305,.425,.455),k.b); return mix(c,vec3(.55,.53,.46),k.a*.8); }
vec2 onWall(vec2 p){ return (p-vec2(${f(WALL.x0)},${f(WALL.y0)}))/vec2(${(WALL.x1 - WALL.x0).toFixed(4)},${(WALL.y1 - WALL.y0).toFixed(4)}); }`;

export const roomPicture = /* glsl */`varying vec2 vUv; ${NOISE}
float in1(float v,float a,float b,float w){ return smoothstep(a-w,a+w,v)-smoothstep(b-w,b+w,v); }
float panes(float v,float a,float b,float n,float w){
  float e=smoothstep(a+${f(WIN.edge)}-w,a+${f(WIN.edge)}+w,v)*(1.-smoothstep(b-${f(WIN.edge)}-w,b-${f(WIN.edge)}+w,v));
  float c=(v-a)/(b-a)*n, k=round(c); if(k<.5||k>n-.5) return e; float g=(b-a)/n; 
  float d=abs(c-k)*g; return e*(1.-(smoothstep(-${f(WIN.bar)}-w,-${f(WIN.bar)}+w,d)-smoothstep(${f(WIN.bar)}-w,${f(WIN.bar)}+w,d))); }
vec3 outside(vec2 p,float w){ float t=mix(vn(p*7.)*.6+vn(p*17.)*.4,.5,smoothstep(.02,.22,w)); float tree=smoothstep(-.22-w,.22+w,t*.7+.12-p.y*1.1-.12*sin(p.x*3.)); return mix(vec3(5.4,5.3,5.1),vec3(1.25,1.2,.62)*(.5+t),tree*.85); }
vec3 room(vec3 o,vec3 d,float w){
  vec3 far=vec3(d.x<0.?${f(WIN.x)}:1.95, d.y<0.?-1.7:.98, d.z<0.?0.:2.9), t3=(far-o)/(d+sign(d)*1e-5+1e-7*step(abs(d),vec3(1e-7))); float t=min(t3.x,min(t3.y,t3.z)); vec3 p=o+d*t; float b=w*t+.004;
  vec3 left=vec3(.11,.105,.1)*(1.+.6*exp(-3.*length(p.zy-vec2(.9,.2))));
  { float open=in1(p.z,${f(WIN.z0)}-.1,${f(WIN.z1)}+.1,b)*in1(p.y,${f(WIN.y0)}-.09,${f(WIN.y1)}+.1,b); left=mix(left,vec3(.95,.9,.8),open*.8);
    float g=panes(p.z,${f(WIN.z0)},${f(WIN.z1)},${f(WIN.cols)},b)*panes(p.y,${f(WIN.y0)},${f(WIN.y1)},${f(WIN.rows)},b), all=in1(p.z,${f(WIN.z0)},${f(WIN.z1)},b)*in1(p.y,${f(WIN.y0)},${f(WIN.y1)},b);
    left=mix(left,vec3(.16,.15,.14),all); left=mix(left,outside(p.zy,b),g); }
  vec3 ceil_=vec3(.52,.47,.4)*(.3+1.25/(1.+1.2*dot(p.xz-vec2(-1.3,.9),p.xz-vec2(-1.3,.9))));
  vec3 floor_=vec3(.075,.05,.036); { float tab=in1(p.x,-1.1,1.2,b)*in1(p.z,.95,1.9,b); floor_=mix(floor_,vec3(.36,.27,.18)*(1.1-.35*p.x),tab*.9); }
  vec3 back=vec3(.36,.31,.25)*(1.05-.2*p.x); back=mix(back,vec3(1.5,1.5,1.45),in1(p.x,.42,.86,b)*in1(p.y,-.35,.42,b)*(1.-.75*in1(p.x,.625,.655,b))*(1.-.75*in1(p.y,.02,.05,b)));   // a second, small window onto the yard back=mix(back,vec3(.016,.014,.013),in1(p.x,1.15,1.8,b)*in1(p.y,-1.8,.35,b));                         // an open door to a dark passage
  back=mix(back,vec3(.075,.048,.03),in1(p.x,-1.15,.2,b)*in1(p.y,-1.8,.28,b)); for(int i=0;i<3;i++){ float y=-.72+.36*float(i); back=mix(back,vec3(.3,.25,.19),.8*in1(p.y,y-.012,y+.012,b)*in1(p.x,-1.1,.15,b)); back=mix(back,vec3(.42,.4,.36),.75*in1(p.y,y+.02,y+.17,b)*in1(fract(p.x*4.3+float(i)*.37),.2,.75,b*4.3)*in1(p.x,-1.08,.13,b)); } // a dresser with plates
  vec3 right=vec3(.24,.185,.13)*(1.+.5*in1(p.z,.3,1.3,.3+b));
  vec3 a=abs(t3-t); float e=b*.9+.002; vec3 k=vec3(1.)-smoothstep(vec3(0),vec3(e*1.2+.01),a); k/=k.x+k.y+k.z;
  return k.x*(d.x<0.?left:right)+k.y*(d.y<0.?floor_:ceil_)+k.z*back; }
void main(){ vec2 p=vUv*2.-1., v=vec2(p.x+p.y,p.x-p.y)*.5; vec3 d=normalize(vec3(v,max(1e-4,1.-abs(v.x)-abs(v.y)))); gl_FragColor=vec4(room(vec3(0,0,.0005),d,.0012),1.); }`;

// what a mirror would show: ray against the room, blurred by how rough the metal is
const ROOM = /* glsl */`
uniform sampler2D uLive, uRoom; uniform vec4 uPA[14], uPB[14], uPC[14]; uniform mat4 uMat[16];
vec3 roomWall(vec3 o,vec3 d,float w){ // the painted wall behind, with its light and shadows as they are right now
  float t=o.z/max(1e-4,-d.z); vec2 p=o.xy+d.xy*t, u=onWall(p); float l=log2(max(1.,w*t*2.*${(704 / (WALL.x1 - WALL.x0)).toFixed(1)}));
  vec2 c=clamp(u,vec2(.01),vec2(.99)); float off=length((u-c)*vec2(2.2,1.35)); return textureLod(uLive,c,min(l,8.)).rgb*exp(-off*.8); }
// the rest of the room was drawn once, as seen from the middle of the wall; the ray is followed to the side of the room it meets, so near things shift as they should
vec3 roomBox(vec3 o,vec3 d,float w){
  vec3 e=d+1e-5*(step(0.,d)*2.-1.), t3=(vec3(d.x<0.?${f(WIN.x)}:1.95,d.y<0.?-1.7:.98,d.z<0.?0.:2.9)-o)/e; float t=min(t3.x,min(t3.y,t3.z)); vec3 q=o+d*t; q.z=max(q.z,.001); float l=length(q);
  q/=abs(q.x)+abs(q.y)+q.z; vec2 u=vec2(q.x+q.y,q.x-q.y)*.5+.5; return textureLod(uRoom,u,log2(max(1.,w*t/l*${f(700)}))).rgb; }
// the neighbours, as simple solids: enough for a mirror to notice them
vec4 others(vec3 o,vec3 d,float w,float me){ vec4 r=vec4(0,0,0,1);
  int k0=int(me)*2; for(int j=0;j<4;j++){ int i=k0+(j<2?j-2:j); if(me>6.5||i<0||i>13) continue; vec4 A=uPA[i]; int m=int(uPC[i].w); 
    vec3 q=o-uMat[m][3].xyz; mat3 R=mat3(uMat[m]); vec3 oo=(q*R)-A.xyz, dd=d*R; vec3 ax=uPB[i].xyz; float cover, t;
    if(uPB[i].w>.5){ vec3 a=oo/ax, b=dd/ax; float bb=dot(b,b); t=-dot(a,b)/bb; if(t<=0.) continue; float m1=min(ax.x,min(ax.y,ax.z)); float n=length(a+b*t), ww=w*t/mix(m1,max(ax.x,ax.y),.4)+.02; cover=1.-smoothstep(1.-ww,1.+ww,n); }
    else { vec3 u=ax; float uu=dot(u,u), ud=dot(u,dd), uo=dot(u,oo), D=uu-ud*ud; float s=clamp((uo-ud*dot(dd,oo))/max(D,1e-7),0.,1.); t=dot(u*s-oo,dd); if(t<=0.) continue; float n=length(oo+dd*t-u*s), ww=w*t+.0008; cover=1.-smoothstep(A.w-ww,A.w+ww,n); }
    if(o.z+d.z*t<0.) cover=0.; if(cover>0.){ float lit=smoothstep(-.5,.9,d.x); r.rgb+=r.a*cover*uPC[i].rgb*(.09+.42*lit); r.a*=1.-cover; } }
  return r; }
vec3 look(vec3 o,vec3 d,float w,float me){ vec4 n=others(o,d,w,me); vec3 c; float k=smoothstep(-w-.01,w*.6+.01,d.z);
  c=k<=0.?roomWall(o,d,w):k>=1.?roomBox(o,vec3(d.x,d.y,max(d.z,.002)),w):mix(roomWall(o,vec3(d.xy,min(d.z,-.02)),w),roomBox(o,vec3(d.xy,max(d.z,.02)),w),k); return n.rgb+n.a*c; }`;

const TONE = /* glsl */`
vec3 tone(vec3 c){ c*=uExposure; c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c; return clamp(c,0.,1.); }
vec4 show(vec3 c){ float l=max(c.r,max(c.g,c.b))*uExposure; return vec4(pow(tone(c),vec3(1./2.2))+(fract(ign(gl_FragCoord.xy)*7.3+uTurn)-.5)/255.,clamp((l-1.6)*.12,0.,1.)); }`;

// ---------- the live picture of the wall ----------
export const wallLive = /* glsl */`
precision highp float; in vec2 vUv; layout(location=0) out vec4 oAll; layout(location=1) out vec4 oSky;
${NOISE}${WALL_COLOUR}${LIGHT}
void main(){ vec3 p=vec3(mix(vec2(${f(WALL.x0)},${f(WALL.y0)}),vec2(${f(WALL.x1)},${f(WALL.y1)}),vUv),0.), n=vec3(0,0,1);
  vec3 e=skyLight(p,n,uTurn); vec3 g=texture(uGlint,vUv).rgb; float s=windowSun(p); if(s>.001) s*=thingSun(p,n,8,uTurn);
  vec4 k=textureLod(uSkin,vUv,2.5); oSky=vec4(e+g,1.); oAll=vec4(wallPaint(k)/3.1416*(e+g+SUNC*s*-S.z),1.); }`;

export const wallVert = /* glsl */`out vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const wallFrag = /* glsl */`
precision highp float; in vec3 vP; layout(location=0) out vec4 o; uniform float uExposure; uniform sampler2D uSkyWall;
${NOISE}${WALL_COLOUR}${LIGHT}${TONE}
void main(){ vec2 u=onWall(vP.xy); vec4 k=texture(uSkin,clamp(u,vec2(.001),vec2(.999))); vec3 n=normalize(vec3(-(k.xy-.5)/.9,1.));
  float turn=uTurn+6.283*ign(gl_FragCoord.xy); vec3 e=texture(uSkyWall,u).rgb; float s=windowSun(vP); if(s>.001) s*=thingSun(vP,vec3(0,0,1),14,turn);
  e*=1.+.55*dot(n.xy,normalize(vec2(-1.,.25))); // the soft light comes from the left too
  vec3 V=normalize(cameraPosition-vP), H=normalize(V-S); float nl=max(0.,dot(n,-S)), sheen=.035*pow(max(0.,dot(n,H)),14.);
  o=show(wallPaint(k)/3.1416*(e+SUNC*s*nl)+SUNC*s*nl*sheen); }`;

// ---------- things, hooks and rail ----------
export const thingVert = /* glsl */`
in vec3 aLocal, aTan; in float aId, aMat; uniform mat4 uMat[16]; centroid out vec3 vP, vN, vT, vL, vSoft; flat out float vM; flat out float vId;
${NOISE}
#define TAPS 1
${LIGHT}
void main(){ mat4 m=uMat[int(aId+.5)]; vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*normal; vT=mat3(m)*aTan; vL=aLocal; vM=aMat; vId=aId; vSoft=dot(vN,cameraPosition-vP)<-.35*length(vN)?vec3(0):skyLight(vP,normalize(vN),uTurn); /* corners that face away are never seen */ gl_Position=projectionMatrix*viewMatrix*p; }`;
export const depthVert = /* glsl */`in float aId; uniform mat4 uMat[16]; void main(){ gl_Position=projectionMatrix*viewMatrix*(uMat[int(aId+.5)]*vec4(position,1.)); }`;
export const depthFrag = /* glsl */`precision highp float; out vec4 o; void main(){ o=vec4(1.); }`;

export const thingFrag = /* glsl */`
precision highp float; precision highp sampler2D; centroid in vec3 vP, vN, vT, vL; flat in float vM; flat in float vId; layout(location=0) out vec4 o; uniform float uExposure; uniform vec4 uCup[8]; uniform vec2 uFrame[8];
uniform int uRays; uniform float uEdge; uniform mediump sampler3D uGrain3, uDent3; centroid in vec3 vSoft;
${NOISE}${WALL_COLOUR}${LIGHT}${ROOM}${TONE}
vec3 bend(vec3 n,vec3 g){ return normalize(n-(g-n*dot(g,n))); }
vec4 gr(vec3 p){ return texture(uGrain3,p*.03125)*2.-1.; }
vec3 slope(vec3 p,float s){ return gr(p*s).xyz; }
float cloud3(vec3 p){ return .5+.5*(gr(p).w*.55+gr(p*2.1+5.1).w*.29+gr(p*4.3+9.7).w*.16); }
// round marks of a hammer: nearest of a jittered grid
vec4 dents(vec3 p,float s){ vec4 q=texture(uDent3,p*s*.125); return vec4(q.xyz*3.-1.5,q.w*2.); }
void main(){
  int id=int(vId+.5), mat=int(vM+.5); vec3 V=normalize(cameraPosition-vP), N=normalize(vN), T=normalize(vT+1e-5), L=vL; if(dot(N,V)<0.&&mat!=9) N=normalize(N+V*(-dot(N,V)+.01));
  float px=length(fwidth(vP))*.7; // size of a pixel on the thing: finer patterns fade out
  float turn=uTurn+6.283*ign(gl_FragCoord.xy);
  vec3 F0=vec3(.6), dif=vec3(0); float rough=.3, wide=0., metal=1., dirt=0.; vec3 g=vec3(0);
  float big=cloud3(L*vec3(19.,19.,31.)+float(id)*3.), mid=cloud3(L*70.+float(id)), fine=(.5+.5*gr(L*620.).w);
  #define FADE(s) (1.-smoothstep(.25,.7,px*(s)))
  if(mat==0||mat==7||mat==8){ // copper
    F0=mix(vec3(.95,.5,.315),vec3(.86,.4,.235),big); float r=length(L.xy-vec2(0.,mat==8?-.1195:-.289));
    float old=smoothstep(.46,.72,mid*.55+big*.5); 
    if(mat==7){ rough=.17+.07*big; wide=.2; g+=slope(L,34.)*.03+slope(L,90.)*.008; float ring=vn(vec2(r*1700.,3.))-.5+(vn(vec2(r*620.,8.))-.5)*.8; g+=normalize(vec3(L.xy-vec2(0.,-.289),1e-5))*ring*.028*FADE(900.); 
      old=max(old*.8,smoothstep(.068,.0835,r)*.5*(.5+mid)); float heat=cloud3(vec3(L.xy*31.,2.))*.62+.38*cloud3(vec3(L.xy*190.,5.)); old=max(old*.6,.42*smoothstep(.42,.66,heat)*smoothstep(.084,.04,r)); }
    else if(mat==0){ F0*=vec3(1.,.86,.8); rough=.16+.08*big; wide=.12; vec4 d=dents(L,82.); g+=-d.xyz*.05*smoothstep(1.1,.0,d.w); g+=slope(L,60.)*.012; }
    else { F0*=vec3(1.,.77,.62); rough=.15+.09*big; wide=.05; vec4 d=dents(L,125.); g+=-d.xyz*.15*smoothstep(1.2,.1,d.w); }
    float scr=0.; for(int i=0;i<3;i++){ float a=float(i)*1.9+.4; vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(L.xy+L.z*.6); scr+=smoothstep(.93,.99,vn(vec2(q.x*2600.,q.y*36.+float(i)*7.)))*smoothstep(.45,.75,vn(q*90.+float(i)*3.)); }
    F0=mix(F0,vec3(.42,.17,.105),old*.62); F0=mix(F0,vec3(.98,.62,.42),scr*.35*FADE(1300.)); rough+=old*.13+.05*scr; dif=vec3(.15,.052,.026)*(.4+old); dirt=old; }
  else if(mat==1){ // forged iron, blackened, worn on the edges
    F0=mix(vec3(.1,.1,.1),vec3(.2,.195,.19),big); rough=.38+.16*mid; vec4 d=dents(L,150.); g+=-d.xyz*.07*smoothstep(1.1,0.,d.w)+slope(L,420.)*.05*FADE(420.); float rust=smoothstep(.64,.84,mid*.6+(.5+.5*gr(L*260.).w)*.4); dif=mix(vec3(.013,.012,.012),vec3(.09,.035,.014),rust*.7); F0*=1.-.6*rust; rough+=.2*rust; }
  else if(mat==2||mat==5){ // steel, inside of the pans as well
    F0=vec3(.585,.58,.57); rough=.17+.1*big; wide=.2; g+=slope(L,38.)*.014; float st=0.;
    bool cop=mat==5&&(id==2||id==6); if(cop) F0=id==2?vec3(.74,.71,.66):mix(vec3(.93,.52,.33),vec3(.8,.38,.22),mid);
    vec3 C=uCup[min(id,7)].y>0.?vec3(0.,uCup[min(id,7)].x,0.):vec3(0.); float r=length(L.xy-C.xy);
    if(mat==5||id==5||id==4){ float yy=id==4&&L.y>-.283?L.x:length(L.xy-vec2(0.,id==4?-.342:C.y)); st=vn(vec2(yy*2100.,1.))-.5+(vn(vec2(yy*760.,5.))-.5)*.7; g+=(id==4&&L.y>-.283?vec3(1,0,0):normalize(vec3(L.xy-vec2(0.,id==4?-.342:C.y),1e-5)))*st*.022*FADE(1000.); }
    else { st=vn(vec2(L.x*2300.,L.y*30.))-.5; }
    float scr=smoothstep(.9,.98,vn(vec2(dot(L.xy,vec2(.8,.6))*2400.,dot(L.xy,vec2(-.6,.8))*40.)))*smoothstep(.4,.7,vn(L.xy*80.)), film=smoothstep(.45,.75,mid*.6+big*.45); if(mat==5) film=.35*film+.5*smoothstep(.56,.62,cloud3(vec3(L.xy*52.,id))*.8+.2*gr(L*900.).w)*smoothstep(uCup[min(id,7)].y,uCup[min(id,7)].y*.55,r);
    rough+=.08*film+.06*abs(st)+.08*scr; F0*=1.-.24*film; dif=vec3(.03)*film+.012; dirt=film*.6;
    if(mat==5){ float ring=smoothstep(.003,0.,abs(L.z-mix(uCup[min(id,7)].z,uCup[min(id,7)].w,.42)-.002*sin(atan(L.x,L.y-C.y)*3.)))*smoothstep(uCup[min(id,7)].y*.9,uCup[min(id,7)].y,r); rough+=.1; F0*=1.-.28*ring; wide=.24; } }
  else if(mat==6){ F0=mix(vec3(.83,.61,.3),vec3(.6,.4,.17),smoothstep(.4,.7,mid)); rough=.24+.14*big; wide=.1; g+=slope(L,60.)*.03+slope(L,500.)*.02*FADE(500.); dif=vec3(.05,.03,.01); }
  else if(mat==3){ metal=0.; F0=vec3(.04); // beech, oiled and used
    float w=cloud3(vec3(L.x*30.,L.y*7.,L.z*30.)); float rr=length(vec2(L.x+.017+w*.006+L.y*.03,L.z*1.4+.03)); float ring=fract(rr*260.+w*.8); ring=smoothstep(0.,.75,ring)*(1.-smoothstep(.85,1.,ring));
    float fibre=vn(vec2(L.x*2100.+L.z*1500.,L.y*60.)), fleck=.6*smoothstep(.62,.95,vn(vec2(L.x*1500.+L.z*1100.,L.y*85.)))*smoothstep(.35,.7,vn(vec2(L.x*300.,L.y*40.)));
    dif=mix(vec3(.45,.28,.155),vec3(.34,.19,.095),ring*(.2+.45*w))*(.84+.24*fibre)*(1.-.35*fleck); float used=smoothstep(-.27,-.345,L.y+.02*w); dif*=mix(vec3(1.),vec3(.62,.5,.42),used*.75); dif*=.8+.45*big; float grip=exp(-pow((L.y+.13)/.04,2.)); dif*=1.-.2*grip;
    rough=.42+.16*fibre-.06*grip+.1*used; g+=vec3(1.,0.,0.)*(fibre-.5)*.1*FADE(1000.)+slope(L,45.)*.02; }
  else { metal=0.; F0=vec3(.04); float cr=cloud3(L*vec3(300.,300.,300.)); dif=mix(vec3(.2,.085,.036),vec3(.09,.036,.018),cr)*(.7+.6*mid); rough=.5+.2*cr; g+=slope(L,520.)*.12*FADE(500.); }
  // the pattern belongs to the thing: turn it with it
  { mat3 M=mat3(uMat[id]); if(id<7){ vec2 fr=uFrame[id]; g=vec3(g.x,g.y*fr.x-g.z*fr.y,g.y*fr.y+g.z*fr.x); } g=M*g; }
  vec3 G=N; N=bend(N,g); if(dot(N,V)<.02) N=normalize(N+V*(.02-dot(N,V)));
  // an edge narrower than a pixel: all the ways it faces are in there at once, so its shine is spread out instead of jumping from dot to dot
  { vec3 u=dFdx(vN), v=dFdy(vN); float turnIn=min(uEdge*(dot(u,u)+dot(v,v)),.4); rough=pow(rough*rough*rough*rough+turnIn,.25); wide=sqrt(wide*wide+turnIn); }
  float nv=max(.02,dot(N,V)); vec3 F=metal>.5?mix(F0,sqrt(F0),pow(1.-nv,7.)*.15):F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
  vec3 sun=vec3(0); float nl=dot(N,-S), gl=dot(G,-S), sh=0.; if(gl>0.){ sh=windowSun(vP); if(sh>.001) sh*=thingSun(vP,G,7,turn)*smoothstep(0.,.06,gl); }
  vec3 soft=vSoft; vec3 bounce=G.z<.3?textureLod(uLive,onWall(vP.xy-vec2(.02,0.)),4.).rgb*3.1416*(.5-.5*G.z)*.8:vec3(0); soft+=bounce;
  vec3 c=dif*(1.-F)/3.1416*(soft+SUNC*sh*max(0.,nl));
  // sun straight off the surface
  if(sh>0.&&nl>0.){ vec3 H=normalize(V-S), B=normalize(cross(N,T)), TT=cross(B,N); float nh=max(0.,dot(N,H)), ab=max(rough*rough,wide), at=rough*rough; float hb=dot(H,B)/max(ab,.006), ht=dot(H,TT)/max(at,.006), q=hb*hb+ht*ht+nh*nh; float D=1./(3.1416*max(ab,.006)*max(at,.006)*q*q); float k=rough*rough*.5+.03, vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));
    c+=SUNC*sh*nl*min(D*vis,60.)*(F0+(1.-F0)*pow(1.-max(0.,dot(H,V)),5.)); }
  // the room in it
  float a=rough*rough; vec3 R=vec3(0); float me=float(id);
  if(metal>.5){
    vec3 B=normalize(cross(N,T)); int n=wide>.01?uRays:1; float ws=0.;
    for(int i=0;i<=n;i++){ bool haze=i==n; float k=(n==1||haze)?0.:(float(i)+.5)/float(n)*2.-1.; vec3 M=normalize(N+B*k*wide*1.35), d=reflect(-V,M), p=vP, tint=vec3(1); float w=haze?a*5.+.16:a*1.5+(n>1?wide*1.1/float(n):0.); float wt=haze?.2:.8*(1.-.45*k*k)/float(n)/(n>1?.85:1.);
      if(dot(d,G)<0.) d=normalize(d-G*dot(d,G)*1.05);
      if(mat==5){ // inside a pan the light goes from side to side before it comes out
        mat3 W=mat3(uMat[id]); vec2 fr=uFrame[min(id,7)]; vec4 cup=uCup[min(id,7)]; vec3 q=(p-uMat[id][3].xyz)*W, e=d*W; q=vec3(q.x,q.y*fr.x+q.z*fr.y,-q.y*fr.y+q.z*fr.x); e=vec3(e.x,e.y*fr.x+e.z*fr.y,-e.y*fr.y+e.z*fr.x); q.y-=cup.x; float up=sign(cup.z-cup.w); q.z=up>0.?max(q.z,cup.w+.0002):min(q.z,cup.w-.0002); float qq=length(q.xy); if(qq>cup.y*.997) q.xy*=cup.y*.997/qq;
        for(int b=0;b<3;b++){ float A=dot(e.xy,e.xy)+1e-7, Bq=dot(q.xy,e.xy), tc=(-Bq+sqrt(max(0.,Bq*Bq-A*(dot(q.xy,q.xy)-cup.y*cup.y))))/A, tz=e.z*up>0.?(cup.z-q.z)/e.z:(cup.w-q.z)/min(-1e-6*1.,e.z*up)*up; if(e.z*up>0.&&tz<=tc) { q+=e*tz; break; } float th=min(tc,tz); q+=e*th*.999; vec3 m=th==tc?vec3(-q.xy/cup.y,0.):vec3(0.,0.,up); e=reflect(e,m); tint*=F0*.94; w+=a*1.2+.03; }
        q.y+=cup.x; q=vec3(q.x,q.y*fr.x-q.z*fr.y,q.y*fr.y+q.z*fr.x); e=vec3(e.x,e.y*fr.x-e.z*fr.y,e.y*fr.y+e.z*fr.x); p=W*q+uMat[id][3].xyz; d=W*e; }
      R+=wt*tint*look(p,d,w,me); ws+=wt; }
    R/=ws; float dark=mix(1.,clamp(dot(soft,vec3(.33))/.62,0.,1.),.25+.2*dirt); c+=R*F*dark;
  } else c+=look(vP,reflect(-V,N),a*1.6+.02,me)*F*.8;
  o=show(c); }`;

// ---------- sunlight thrown on the wall by the metal: rays of the sun, followed to where they land ----------
export const glintVert = /* glsl */`
in vec3 aN; in float aId, aMat; in vec2 aR; uniform mat4 uMat[16]; uniform float uArea; uniform vec2 uShift; out vec3 vC;
${NOISE}${LIGHT}
void main(){ mat4 m=uMat[int(aId+.5)]; vec3 p=(m*vec4(position,1.)).xyz, n=normalize(mat3(m)*aN); int mt=int(aMat+.5); float w=mt==1?.2:mt==0?.045:mt==8?.09:.05; vec3 t=normalize(cross(n,vec3(.31,.87,.4))), b=cross(n,t);
  vec2 k=fract(aR+uShift); float a=6.283*k.x, r=w*sqrt(-log(1.-.98*k.y)); vec3 h=normalize(n+(t*cos(a)+b*sin(a))*r); float nl=dot(n,-S); vec3 d=reflect(S,h); gl_Position=vec4(9.); vC=vec3(0); gl_PointSize=1.;
  if(nl>0.&&d.z<-.02&&dot(d,n)>0.){ float s=windowSun(p); vec3 q=(uSunMat*vec4(p+n*.0008,1.)).xyz*.5+.5; s*=step(q.z-.0006,textureLod(uSunMap,q.xy,0.).r); float l=p.z/-d.z; vec2 at=p.xy+d.xy*l; vec2 u=(at-vec2(${f(WALL.x0)},${f(WALL.y0)}))/vec2(${WALL.x1 - WALL.x0},${WALL.y1 - WALL.y0});
    vec3 F=mt==0||mt==7||mt==8?vec3(.9,.5,.3):mt==1?vec3(.16):mt==6?vec3(.8,.58,.28):vec3(.58,.56,.53); if(mt==3||mt==4) F=vec3(0);
    float size=clamp((l*(w*1.5+.09)+.004)*465.,7.,34.); gl_PointSize=size; gl_Position=vec4(u*2.-1.,0.,1.); float cell=${((WALL.x1 - WALL.x0) / 512).toFixed(6)}; vC=SUNC*F*s*nl*uArea/(cell*cell*size*size*.39)*exp(-l*1.2); } }`;
export const glintFrag = /* glsl */`precision highp float; in vec3 vC; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); o=vec4(vC*max(0.,1.-r)*max(0.,1.-r)*1.5,1.); }`;

export const last = /* glsl */`
varying vec2 vUv; uniform sampler2D uT, uGlow; uniform float uGrain;
${NOISE}
void main(){ vec4 c=texture2D(uT,vUv); vec3 b=texture2D(uGlow,vUv).rgb; b=pow(max(b,0.),vec3(1.4)); vec3 k=c.rgb+b*(1.-c.rgb); vec2 q=vUv-.5; k*=1.-.155*smoothstep(.25,.95,dot(q,q)*2.); k+=(h21(gl_FragCoord.xy)-.5)*uGrain; gl_FragColor=vec4(k,1.); }`;
