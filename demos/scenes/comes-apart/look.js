// Light and surface. The room is worked out, not drawn: one window with bars on the left, a dim kitchen all round, the table in the middle. Metres.
import { GRID, LOW } from './shapes.js';
export const WIN = { x: -0.85, z0: -0.04, z1: 0.62, y0: -0.3, y1: 1.38, cols: 2, rows: 3, bar: 0.028, edge: 0.03, roof: 0.66 };   // roof: above it is sky, below it the houses over the road, much dimmer
export const BOX = { x0: -0.85, x1: 1.7, y0: -0.78, y1: 1.6, z0: -0.95, z1: 2.4 };        // the room, table top at 0
export const TABLE = { x0: -0.78, x1: 0.78, z0: -0.4, z1: 0.3 };
export const COUNT = 25, WINDOWS = 16, TILES = 5;
const f = (v) => { const s = String(v), t = /[.e]/.test(s) ? s : s + '.'; return v < 0 ? `(${t})` : t; };

export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;

// ---------- the room, for mirrors: what is seen from the middle in a direction, already blurred by w ----------
const ROOMFN = /* glsl */`
float in1(float v,float a,float b,float w){ return smoothstep(a-w,a+w,v)-smoothstep(b-w,b+w,v); }
float panes(float v,float a,float b,float n,float w){ float e=in1(v,a+${f(WIN.edge)},b-${f(WIN.edge)},w); float c=(v-a)/(b-a)*n, k=round(c); if(k<.5||k>n-.5) return e; float d=abs(c-k)*(b-a)/n; return e*(1.-(smoothstep(-${f(WIN.bar)}-w,-${f(WIN.bar)}+w,d)-smoothstep(${f(WIN.bar)}-w,${f(WIN.bar)}+w,d))); }
vec3 outside(vec2 p,float w){ float t=vn(p*6.)*.6+vn(p*15.)*.4; float low=smoothstep(-.09-w,.09+w,${f(WIN.roof)}-.06+.05*sin(p.x*5.)+.12*t-p.y); return mix(vec3(6.6,7.,7.6),vec3(2.1,2.1,2.05)*(.7+.6*t),low); }
vec3 paint(vec2 p){ // the far wall: dark red gloss paint below, old cream above
  float n=fbm(p*3.), line=.46+.004*vn(p*30.); vec3 low=vec3(.115,.026,.02)*(.75+.5*n), up=vec3(.33,.27,.19)*(.8+.4*n); return mix(low,up,smoothstep(-.012,.012,p.y-line)); }
vec3 room(vec3 o,vec3 d,float w){
  vec3 lo=vec3(${f(BOX.x0)},${f(BOX.y0)},${f(BOX.z0)}), hi=vec3(${f(BOX.x1)},${f(BOX.y1)},${f(BOX.z1)}); vec3 e=d+1e-5*(step(0.,d)*2.-1.), t3=(mix(lo,hi,step(0.,d))-o)/e; float t=min(t3.x,min(t3.y,t3.z)); vec3 p=o+d*t; float b=w*t+.003;
  if(t==t3.x&&d.x<0.){ vec3 c=vec3(.09,.075,.06); float open=in1(p.z,${f(WIN.z0)}-.07,${f(WIN.z1)}+.07,b)*in1(p.y,${f(WIN.y0)}-.06,${f(WIN.y1)}+.07,b), all=in1(p.z,${f(WIN.z0)},${f(WIN.z1)},b)*in1(p.y,${f(WIN.y0)},${f(WIN.y1)},b);
    c=mix(c,vec3(.75,.72,.66),open*.8); c=mix(c,vec3(.2,.19,.17),all); return mix(c,outside(p.zy,b),panes(p.z,${f(WIN.z0)},${f(WIN.z1)},${f(WIN.cols)},b)*panes(p.y,${f(WIN.y0)},${f(WIN.y1)},${f(WIN.rows)},b)); }
  if(t==t3.x) return mix(vec3(.05,.014,.011),vec3(.2,.16,.115),smoothstep(-b,b,p.y-.46))*(1.+.5*in1(p.z,-.3,.7,.3+b));
  if(t==t3.y&&d.y>0.) return vec3(.46,.42,.35)*(.16+1.15/(1.+2.4*dot(p.xz-vec2(-.75,.25),p.xz-vec2(-.75,.25))));
  if(t==t3.y) return vec3(.06,.036,.022);
  if(d.z<0.) return paint(p.xy)*vec3(.72,.82,.86)*(.25+.75/(1.+1.6*(p.x-${f(BOX.x0)})*(p.x-${f(BOX.x0)})));
  vec3 c=vec3(.13,.1,.075)*(1.-.18*p.x); c=mix(c,vec3(.022,.017,.014),in1(p.x,-.95,.05,b)*in1(p.y,-.8,1.05,b)); for(int i=0;i<4;i++){ float y=-.35+.36*float(i); c=mix(c,vec3(.15,.12,.085),in1(p.y,y-.013,y+.013,b)*in1(p.x,-.93,.03,b)); c=mix(c,vec3(.3,.28,.25),.8*in1(p.y,y+.02,y+.16,b)*in1(fract(p.x*4.1+float(i)*.37),.22,.72,b*4.)*in1(p.x,-.9,0.,b)); }  // a dresser with cups
  return mix(c,vec3(1.35,1.02,.64),in1(p.x,.62,1.08,b)*in1(p.y,-.78,.98,b)); }`;   // a lit passage behind the visitor
const LEVELS = 7; export const CUBE = 256;
const LODW = 0.0075;                                                                 // half-width of the blur in the first level
export const roomCube = /* glsl */`varying vec2 vUv; uniform int uFace; uniform float uW; ${NOISE}${ROOMFN}
void main(){ vec2 q=vUv*2.-1.; vec3 d=uFace==0?vec3(1,-q.y,-q.x):uFace==1?vec3(-1,-q.y,q.x):uFace==2?vec3(q.x,1,q.y):uFace==3?vec3(q.x,-1,-q.y):uFace==4?vec3(q.x,-q.y,1):vec3(-q.x,-q.y,-1); d=normalize(d);
  vec3 t=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))), b=cross(d,t), s=vec3(0); float W=0.; const int N=96;
  for(int i=0;i<N;i++){ float r=sqrt((float(i)+.5)/float(N))*1.9, a=float(i)*2.39996, k=exp(-r*r*.9); vec3 e=normalize(d+(t*cos(a)+b*sin(a))*r*uW); s+=k*room(vec3(0,.12,0),e,uW*.28); W+=k; }
  gl_FragColor=vec4(s/W,1.); }`;

const LIGHT = /* glsl */`
#define N_L ${COUNT}
uniform vec4 uL[N_L]; uniform vec4 uLN[N_L]; uniform vec4 uLC[N_L]; uniform mat4 uLM[N_L]; uniform highp sampler2DShadow uSky; uniform sampler2D uSkyRaw; uniform float uTurn;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
bool lampAt(int i,vec3 p,out vec3 q){ vec4 c=uLM[i]*vec4(p,1.); q=c.xyz/c.w*.5+.5; return c.w>0.&&all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99))); }
vec2 tile(int i,vec2 q){ return (vec2(float(i%${TILES}),float(i/${TILES}))+clamp(q,vec2(.004),vec2(.996)))/${f(TILES)}; }
float lampFar(float z){ return 2.*.35*3.6/(3.6+.35-(z*2.-1.)*(3.6-.35)); }  // depth in metres
vec3 skyLight(vec3 p,vec3 n,float turn){ vec3 e=vec3(0), q; vec2 o=vec2(cos(turn),sin(turn))*min(turn,1.)*.012;
  for(int i=0;i<N_L;i++){ vec3 d=uL[i].xyz-p; float r2=dot(d,d); d*=inversesqrt(r2); float c=dot(n,d); if(c<=0.) continue; float s=max(0.,-dot(uLN[i].xyz,d)), v=1.; if(lampAt(i,p+n*.0011,q)) v=texture(uSky,vec3(tile(i,q.xy+o),q.z-.0012)); e+=uLC[i].rgb*(c*s/r2*v); }
  return e; }`;

// ---------- table ----------
const onTable = `vec2 onTable(vec2 p){ return (p-vec2(${f(TABLE.x0)},${f(TABLE.z0)}))/vec2(${f(+(TABLE.x1 - TABLE.x0).toFixed(4))},${f(+(TABLE.z1 - TABLE.z0).toFixed(4))}); }`;
export const tableSkin = /* glsl */`varying vec2 vUv; ${NOISE}
// five boards, dark stained long ago, scrubbed pale where people sit and work; rgb: colour, a: height
vec4 wood(vec2 p){
  float z=(p.y+.4)/.1575+.03, k=floor(z), at=fract(z), id=h21(vec2(k,3.7)), off=id*17.; vec2 q=vec2(p.x+off,p.y+k*.37);
  float bow=fbm(vec2(q.x*1.9,k*5.+q.y*3.))-.5, s=q.y+bow*.075*(.35+id)+.007*(fbm(vec2(q.x*13.,q.y*30.))-.5);
  // year rings: wide in good years, narrow in bad ones, each ending in a dark line
  float v=s*mix(95.,150.,id)+fbm(vec2(q.x*.5,s*21.+off))*7., y=fract(v), late=smoothstep(.35,.96,y)*(1.-smoothstep(.965,1.,y))*(.35+.65*h21(vec2(floor(v),k))), broad=fbm(vec2(q.x*2.1,s*17.+off));
  float fibre=vn(vec2(q.x*90.,s*1500.))*.5+vn(vec2(q.x*230.,s*2600.))*.5, pore=smoothstep(.72,.9,vn(vec2(q.x*95.,s*1250.)))*smoothstep(.35,.6,vn(vec2(q.x*21.,s*120.)));
  float wear=smoothstep(.38,.66,fbm(vec2(p.x*3.1+3.,p.y*4.2+1.))+.22*(fbm(p*31.)-.45)), rub=smoothstep(.5,.75,fbm(vec2(p.x*26.,p.y*70.)+4.));
  vec3 c=mix(vec3(.215,.135,.078),vec3(.115,.064,.034),late*.75+.3*(broad-.4)); c=mix(c,vec3(.36,.272,.185),wear*(.45+.35*rub)*(1.-.45*late)); c*=(.82+.32*id)*(.78+.44*fibre); c=mix(c,vec3(.04,.022,.012),pore*.55);
  for(int i=0;i<2;i++){ vec2 o=i==0?vec2(-.21,.02):vec2(.36,-.2); vec2 b=(p-o)*vec2(1.,1.7); float d=length(b)+.0012*vn(p*400.); c=mix(c,vec3(.05,.025,.012)*(1.+.8*vn(vec2(d*1500.,1.))),smoothstep(.0078,.005,d)); c*=1.-.35*smoothstep(.016,.007,d); }   // two knots
  float h=-.00005*late-.0001*pore+.00004*fibre+.0006*(fbm(vec2(p.x*3.,p.y*12.))-.5);
  float e=min(at,1.-at)*.1575; float gap=smoothstep(.0016+.0006*vn(vec2(p.x*20.,k)),.0004,e); h-=.0011*gap+.0005*smoothstep(.006,.0,e); c=mix(c,vec3(.012,.007,.004),gap*.93); c*=1.-.25*smoothstep(.006,.001,e)*vn(vec2(p.x*60.,k*3.));
  for(int i=0;i<16;i++){ vec2 g=h22(vec2(float(i),9.1)), u=h22(vec2(float(i),4.3)); vec2 b=p-mix(vec2(-.6,-.35),vec2(.6,.28),g); float a=(u.x-.5)*2.4; vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*b; r.y+=.03*r.x*(u.y-.5)+r.x*r.x*(u.x-.5)*2.; float l=.015+.075*u.y*u.y; float cut=smoothstep(.00045,.0001,abs(r.y))*smoothstep(l,l*.6,abs(r.x))*smoothstep(.2,.5,vn(vec2(r.x*160.,float(i)))); h-=.00016*cut; c=mix(c,c*(u.x>.5?.42:1.5),cut*.7); }  // knife marks
  for(int i=0;i<3;i++){ vec2 o=i==0?vec2(.196,.135):i==1?vec2(-.33,-.13):vec2(.232,.1); float R=i==1?.031:.0365; vec2 b=p-o; float r=length(b), an=atan(b.y,b.x); float w=.0011+.0012*vn(vec2(an*2.,float(i))); float g=smoothstep(w*1.7,w*.4,abs(r-R-.0006*sin(an*3.)))*smoothstep(.2,.55,vn(vec2(an*1.7+4.,float(i)*3.)))+.12*smoothstep(R,R-.004,r)*vn(b*60.); c*=mix(vec3(1.),vec3(.42,.3,.2),g*(i==1?.5:.72)); }        // rings left by cups
  return vec4(c,h); }
void main(){ vec2 p=mix(vec2(${f(TABLE.x0)},${f(TABLE.z0)}),vec2(${f(TABLE.x1)},${f(TABLE.z1)}),vUv); gl_FragColor=vec4(wood(p).rgb,clamp(wood(p).a*300.+.6,0.,1.)); }`;

// how dark it is on the table near what stands on it, worked out for the whole table at once
export const tableLive = /* glsl */`precision highp float; in vec2 vUv; layout(location=0) out vec4 oAll; layout(location=1) out vec4 oSky; uniform sampler2D uWood; ${LIGHT}
void main(){ vec3 p=vec3(mix(vec2(${f(TABLE.x0)},${f(TABLE.z0)}),vec2(${f(TABLE.x1)},${f(TABLE.z1)}),vUv),0.).xzy, e=vec3(0), q; float turn=uTurn;
  for(int i=0;i<N_L;i++){ vec3 d=uL[i].xyz-p; if(d.y<=0.) continue; float r2=dot(d,d); d*=inversesqrt(r2); float s=max(0.,-dot(uLN[i].xyz,d)), v=1.;
    if(lampAt(i,p+vec3(0,.0006,0),q)){ // each piece of the window is wide, so its shadow is softer the further off the thing is
      float big=i<${WINDOWS}?.15:.38, me=lampFar(q.z), sum=0., hits=0.; for(int k=0;k<6;k++){ float a=float(k)*2.4+turn, r=sqrt((float(k)+.5)/6.)*(i<${WINDOWS}?.075:.13); float z=textureLod(uSkyRaw,tile(i,q.xy+vec2(cos(a),sin(a))*r),0.).r; if(z<me-.003){ sum+=z; hits++; } }
      if(hits>.5){ float z=sum/hits, R=big*(me-z)/z; vec2 R2=max(vec2(.004),min(vec2(.24),R/me*vec2(uLN[i].w,uLC[i].w))); v=0.; for(int k=0;k<10;k++){ float a=float(k)*2.39996+turn+1.; vec2 r=sqrt((float(k)+.5)/10.)*R2; v+=texture(uSky,vec3(tile(i,q.xy+vec2(cos(a),sin(a))*r),q.z-.0012)); } v/=10.; } }
    e+=uLC[i].rgb*(d.y*s/r2*v); }
  oSky=vec4(e,1.); oAll=vec4(textureLod(uWood,vUv,3.).rgb/3.1416*e,1.); }`;

// ---------- what a mirror sees ----------
const SEE = /* glsl */`
precision highp sampler2DArray; const int STEPS=14, RAYS=2;
uniform samplerCube uRoom; uniform sampler2D uLive; uniform sampler2DArray uDist; uniform mat4 uMat[6]; uniform vec4 uBound[7]; uniform float uShut;
${onTable}
vec3 roomAt(vec3 o,vec3 d,float w){ vec3 e=d+1e-5*(step(0.,d)*2.-1.), t3=(mix(vec3(${f(BOX.x0)},${f(BOX.y0)},${f(BOX.z0)}),vec3(${f(BOX.x1)},${f(BOX.y1)},${f(BOX.z1)}),step(0.,d))-o)/e; float t=min(t3.x,min(t3.y,t3.z)); vec3 q=o+d*t-vec3(0,.12,0); return textureLod(uRoom,q,log2(max(1.,w*t/length(q)/${f(LODW)}))).rgb; }
vec3 around(vec3 o,vec3 d,float w){ // room and table, without the parts
  vec3 c=roomAt(o,d,w); vec2 h=d.xz+1e-5*(step(0.,d.xz)*2.-1.), far=(mix(vec2(${f(TABLE.x0)},${f(TABLE.z0)}),vec2(${f(TABLE.x1)},${f(TABLE.z1)}),step(0.,h))-o.xz)/h; float edge=max(.02,min(far.x,far.y)), y=max(o.y,.0002), there=smoothstep(w*.8+.003,-w*.8-.003,d.y+y/edge);   // the edge of the table is as blurred as anything else in that direction
  if(there>0.){ float t=min(y/max(-d.y,.004),edge); vec2 p=o.xz+d.xz*t, u=onTable(p);
    float l=log2(max(1.,w*t*2.*${(512 / (TABLE.x1 - TABLE.x0)).toFixed(1)})); c=mix(c,textureLod(uLive,clamp(u,vec2(.01),vec2(.99)),min(l,7.)).rgb,there); } return c; }
float dist(int i,vec3 p){ // metres; p in the frame of the body
  if(i==6){ vec3 a=abs(p-vec3(.0635,.1318,0.))-vec3(.0125,.0027,.0058); float d=length(max(a,0.))+min(max(a.x,max(a.y,a.z)),0.)-.0028; vec2 A=vec2(.0772,.125), B=vec2(.0746,.0835), q=p.xy-A, e=B-A; float s=length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)); vec2 b=vec2(s-.0022,abs(p.z)-.0055); return min(d,length(max(b,0.))+min(max(b.x,b.y),0.)-.0028); }
  float r=length(p.xz), o=r; vec2 a=abs(p.xz); if(i==0||i>3) o=max(max(a.x,a.y),(a.x+a.y)*.70710678);
  float low[6]=float[6](${LOW.map(f).join(',')}); vec2 k=vec2(${f(GRID.w * GRID.step / 1000)},${f(GRID.h * GRID.step / 1000)}), z=vec2(${f(GRID.r0 / 1000)},low[i]*.001); vec2 u=(vec2(o,p.y)-z)/k, v=(vec2(r,p.y)-z)/k, c=clamp(v,vec2(.006),vec2(.994)); float off=length((v-c)*k);
  vec4 A=textureLod(uDist,vec3(clamp(u,vec2(.006),vec2(.994)),float(i)),0.), B=textureLod(uDist,vec3(c,float(i)),0.); return min(max(A.r,B.g),B.b)*.001+off; }
int frameOf(int i){ return i==6?4:i; }
float trace(int i,vec3 o,vec3 d,float w,float t0,out float at){ // how much of a cone of light this body takes away, and where; o and d in its frame
  vec4 b=uBound[i]; vec3 lo=vec3(i==6?.044:-b.x,b.y,i==6?-.01:-b.x), hi=vec3(b.x,b.z,i==6?.01:b.x), e=d+1e-6*(step(0.,d)*2.-1.); float grow=.0008+w*mix(.06,.3,smoothstep(.25,.45,w)); vec3 A=(lo-grow-o)/e, B=(hi+grow-o)/e, mi=min(A,B), ma=max(A,B); float s=max(max(mi.x,max(mi.y,mi.z)),t0), end=min(ma.x,min(ma.y,ma.z)); at=0.; if(s>end) return 0.;
  float best=0., t=s; for(int k=0;k<STEPS;k++){ float D=dist(i,o+d*t), c=w*t+.00035, a=clamp(.5-D/(2.*c),0.,1.); if(a>best){ at+=t*(a-best); best=a; } if(best>.97) break; t+=max(D*.92,c*.35+.0003); if(t>end) break; }
  at/=max(best,1e-4); return best*best*(3.-2.*best); }
vec3 slopeAt(int i,vec3 p,float b){ vec2 e=vec2(b,0.); return normalize(vec3(dist(i,p+e.xyy)-dist(i,p-e.xyy),dist(i,p+e.yxy)-dist(i,p-e.yxy),dist(i,p+e.yyx)-dist(i,p-e.yyx))+1e-7); }
float gClear=1.;
vec3 look(vec3 o,vec3 d,float w,int me){
  float clear=1., sum=0., top=0., tHit=0.; int hit=-1; vec3 lo, ld, tint=vec3(0);
  for(int i=0;i<7;i++){ if(uShut>.5&&(i==1||i==2||i==3)&&me!=i) continue; int m=frameOf(i); mat3 R=mat3(uMat[m]); vec3 a=(o-uMat[m][3].xyz)*R, b=d*R; float at, c=trace(i,a,b,w,i==me?.0016:.0003,at); if(c<=0.) continue; clear*=1.-c; if(me==7){ vec2 k=o.xz-uMat[m][3].xz; tint+=c*(i==6?.02:i==2?.25:.42)*textureLod(uRoom,reflect(d,normalize(vec3(k.x,.02,k.y))),6.).rgb; sum+=c; } if(c>top){ top=c; hit=i; tHit=at; lo=a; ld=b; } }
  gClear=clear; vec3 c=clear>.01?around(o,d,w)*clear:vec3(0); if(hit<0) return c;
  if(me==7) return c+tint/sum*(1.-clear);   // dull wood shows no more than a patch of light, mixed from all that stands in the way: the nearest one alone would draw a hard edge where handle and pot change places
  // what was met, lit by the same room; one more bounce is enough here
  vec3 q=lo+ld*tHit, n=slopeAt(hit,q,clamp(w*tHit*.6,.0007,.012)); mat3 R=mat3(uMat[frameOf(hit)]); float r=length(q.xz), open=clamp(dist(hit,q+n*.009)/.009,.0,1.); vec3 p=o+d*tHit, N=R*n, h;
  float under=N.y<-.3?.55:1.; if(uShut<.5||hit==0||hit>3){ for(int j=max(0,hit-1);j<min(6,hit+2);j++){ if(j==hit||(uShut>.5&&j>0&&j<4)) continue; mat3 Q=mat3(uMat[j]); open*=clamp(dist(j,(p+N*.012-uMat[j][3].xyz)*Q)/.012,.15,1.); } }
  if(hit==2) h=vec3(.42,.36,.27)*textureLod(uRoom,N,6.).rgb*open; else if(hit==6||(hit==5&&q.y>.1473)) h=vec3(.02)*textureLod(uRoom,N,6.).rgb+.05*around(p,reflect(d,N),.25); else if(hit==1&&r<.0272&&q.y>.066) h=vec3(.03,.014,.007)*textureLod(uRoom,N,6.).rgb*open;
  else { vec3 e=reflect(d,N); float inner=hit==0?smoothstep(.0385,.033,r)*step(q.y,.0705):hit==4?step(r,.036)*step(q.y,.0765):0., out1=clamp(dist(hit,q+n*.002+(e*R)*.022)/.02,0.,1.); vec3 F=mix(vec3(.8),vec3(.52,.49,.45),inner); h=F*(around(p+N*.001,e,w+.3)*mix(.14,1.,out1)*.86+.07*textureLod(uRoom,N,6.).rgb)*mix(.3,1.,open)*under; }
  float wideHere=smoothstep(.0015,.011,w*tHit); if(wideHere>0.) h=mix(h,(hit==6?.03:hit==2?.3:hit==1?.3:.42)*mix(.45,1.,open)*textureLod(uRoom,normalize(mix(N,-d,.6)),6.).rgb,wideHere);   // a wide blur takes in more than the one spot that was met
  return c+h*(1.-clear); }`;

const TONE = /* glsl */`uniform float uExposure;
vec3 tone(vec3 c){ c*=uExposure*vec3(.955,1.,1.075); c/=1.+.09*max(c.r,max(c.g,c.b)); c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c; return clamp(c,0.,1.); }
vec4 show(vec3 c){ float l=max(c.r,max(c.g,c.b))*uExposure; return vec4(pow(tone(c),vec3(1./2.2))+(fract(ign(gl_FragCoord.xy)*7.3+uTurn)-.5)/255.,clamp((l-1.7)*.1,0.,1.)); }`;

export const placeVert = /* glsl */`out vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const tableFrag = /* glsl */`precision highp float; in vec3 vP; layout(location=0) out vec4 o; uniform sampler2D uWood, uSkyTable; ${NOISE}${LIGHT}${SEE}${TONE}
void main(){ vec2 u=onTable(vP.xz), px=1./vec2(textureSize(uWood,0)); vec4 k=texture(uWood,u); vec3 V=normalize(cameraPosition-vP);
  vec2 g=vec2(texture(uWood,u+px*vec2(1.5,0)).a-texture(uWood,u-px*vec2(1.5,0)).a,texture(uWood,u+px*vec2(0,1.5)).a-texture(uWood,u-px*vec2(0,1.5)).a); vec3 N=normalize(vec3(-g.x*1.1,1.,-g.y*1.1));
  vec3 e=texture(uSkyTable,u).rgb; e*=1.+.9*dot(N.xz,normalize(vec2(-1.,.05)));
  // where it stands: the last few millimetres, finer than the shadow pictures can hold
  { vec3 q=(vP-uMat[0][3].xyz)*mat3(uMat[0]); float d=dist(0,q+vec3(0,.0004,0)), d2=dist(0,q+vec3(0,.006,0)); e*=mix(1.,.12+.88*smoothstep(-.0002,.0042,d),smoothstep(.004,.0,uMat[0][3].y))*(1.-.38*smoothstep(.016,.0,d2)); }
  float dot1=length(fwidth(vP.xz))*.7, hair=vn(vec2(vP.x*420.,vP.z*5200.))-.5+(vn(vec2(vP.x*1900.,vP.z*3100.))-.5)*.6; vec3 c=k.rgb*(1.+.34*hair*(1.-smoothstep(.00008,.0003,dot1)))/3.1416*e; float worn=smoothstep(.1,.26,k.r), nv=max(.03,dot(N,V)), rough=.64+.12*worn+.1*(vn(vP.xz*vec2(9.,30.))-.5), F=.036+.34*pow(1.-nv,5.); vec3 d=reflect(-V,vec3(0,1,0)); d.y=max(d.y,.02); c+=look(vP+vec3(0,.0006,0),normalize(d),rough*rough*1.15,7)*F*(1.-.45*worn)*smoothstep(.02,.1,k.r);
  // where the table ends
  c*=smoothstep(0.,.004,vP.z-(${f(TABLE.z0)}))*.4+.6; o=show(c); }`;
export const frontFrag = /* glsl */`precision highp float; in vec3 vP; layout(location=0) out vec4 o; uniform sampler2D uWood; ${NOISE}${LIGHT}${onTable}${TONE}
void main(){ vec3 n=vec3(0,0,1); float y=-vP.y, end=.031; vec3 k=textureLod(uWood,onTable(vec2(vP.x*.7+.1,.12+y*2.2)),1.).rgb; vec3 e=vec3(0); for(int i=0;i<N_L;i++){ vec3 d=uL[i].xyz-vP; float r2=dot(d,d); d*=inversesqrt(r2); e+=uLC[i].rgb*max(0.,d.z)*max(0.,-dot(uLN[i].xyz,d))/r2; }
  float top=smoothstep(.005,.0,y), chip=vn(vec2(vP.x*90.,y*300.)); vec3 c=k*(.62+.5*top+.25*chip)/3.1416*e*mix(1.3,2.6,top); float under=smoothstep(end-.0015,end+.0015,y); c*=1.-.6*smoothstep(end-.007,end,y); c=mix(c,vec3(.10,.055,.03)*e/3.1416*(.05+.4*smoothstep(end,.2,y)*smoothstep(.75,.2,y)),under); o=show(c); }`;
export const wallFrag = /* glsl */`precision highp float; in vec3 vP; layout(location=0) out vec4 o; ${NOISE}${ROOMFN}${LIGHT}${TONE}
void main(){ vec2 p=vP.xy; float x=p.x-${f(BOX.x0)}, soft=.02, k=p.x/.094+.31, id=floor(k), at=(fract(k)-.5)*.094;   // boards standing upright, painted many times, out of focus
  vec3 c=mix(paint(vec2(p.x,.1)),paint(vec2(p.x,.8)),smoothstep(-soft,soft,p.y-.46)); c*=.95+.1*h21(vec2(id,2.))+.16*(vn(vec2(p.x*9.,p.y*1.6))-.5);
  float g=exp(-pow((abs(at)-.047)/.0062,2.)), lip=exp(-pow((at+.036)/.014,2.)); vec3 light=vec3(.12+.55/(1.+1.3*x*x))*(1.-.35*smoothstep(.1,1.,p.y)); c*=light*vec3(.95,1.08,1.1)*(1.-.42*g);
  vec3 sheen=vec3(.03,.031,.034)*(lip*.45+.4)*exp(-x*1.5)*smoothstep(-.3,.5,p.y); c+=sheen;
  c+=vec3(.05,.045,.04)*in1(p.y,.45,.468,.014)*light; o=show(c); }`;

// ---------- the parts ----------
export const partVert = /* glsl */`invariant gl_Position; in vec3 aTan; in float aId, aMat; uniform mat4 uMat[6]; centroid out vec3 vP, vN, vT, vL; flat out float vM; flat out float vId;
void main(){ mat4 m=uMat[int(aId+.5)]; vec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*normal; vT=mat3(m)*aTan; vL=position; vM=aMat; vId=aId; gl_Position=projectionMatrix*viewMatrix*p; }`;
export const depthVert = /* glsl */`invariant gl_Position; in float aId; uniform mat4 uMat[6]; void main(){ mat4 m=uMat[int(aId+.5)]; vec4 p=m*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*p; }`;
export const depthFrag = /* glsl */`precision highp float; out vec4 o; void main(){ o=vec4(2.*.35*3.6/(3.6+.35-(gl_FragCoord.z*2.-1.)*(3.6-.35))); }`;
export const partFrag = /* glsl */`precision highp float; precision highp sampler2D; precision mediump sampler3D; centroid in vec3 vP, vN, vT, vL; flat in float vM; flat in float vId; layout(location=0) out vec4 o;
uniform sampler3D uGrain3; ${NOISE}${LIGHT}${SEE}${TONE}
vec4 gr(vec3 p){ return texture(uGrain3,p*.03125)*2.-1.; } vec3 slope(vec3 p,float s){ return gr(p*s).xyz; }
float cloud3(vec3 p){ return .5+.5*(gr(p).w*.55+gr(p*2.1+5.1).w*.29+gr(p*4.3+9.7).w*.16); }
void main(){
  int id=int(vId+.5), mat=int(vM+.5); vec3 V=normalize(cameraPosition-vP), N=normalize(vN), T=normalize(vT+1e-6), L=vL; if(dot(N,V)<0.) N=normalize(N-V*(dot(N,V)-.01));
  float px=length(fwidth(vP))*.7, r=length(L.xz), turn=uTurn;
  #define FADE(s) (1.-smoothstep(.25,.7,px*(s)))
  vec3 F0=vec3(.9,.905,.905), dif=vec3(0), g=vec3(0); float rough=.3, wide=0., tall=0., metal=1., big=cloud3(L*vec3(23.)+vec3(id)*3.), mid=cloud3(L*85.+float(id)), fine=cloud3(L*420.), dull=0.;
  vec3 out3=normalize(vec3(L.x,1e-5,L.z)); float lines=vn(vec2(r*5200.+L.y*5200.,2.))-.5+(vn(vec2(r*1900.+L.y*1900.,7.))-.5)*.8;
  if(mat==0){ // cast, polished once, then years of washing up
    float film=smoothstep(.4,.72,big*.6+mid*.4), pit=smoothstep(.8,.88,cloud3(L*520.))*smoothstep(.45,.7,mid); tall=.55; float along=atan(L.z,L.x)*.04, belt=(vn(vec2(L.y*1150.,along*70.+big*3.))-.5)*FADE(1150.)*.7+(vn(vec2(L.y*2700.+9.,along*150.))-.5)*FADE(2700.)+(vn(vec2(L.y*430.,along*26.+7.))-.5)*.18;   // rubbed round and round on a belt, long ago
    rough=.19+.03*big+.03*film+.05*(cloud3(L*1300.)-.5)*FADE(1300.); g+=vec3(0,1,0)*belt*.055+slope(L,19.)*.006+slope(L,47.)*.004+slope(L,150.)*.005+slope(L,520.)*.012*FADE(520.); F0=vec3(.86,.88,.9)*(1.+.12*belt);
    float scr=0.; for(int i=0;i<3;i++){ float a=float(i)*1.3+.25+.5*vn(vec2(L.y*40.,float(i))); vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(atan(L.z,L.x)*.04,L.y); scr+=smoothstep(.965,.995,vn(vec2(q.x*2600.,q.y*70.+float(i)*7.)))*smoothstep(.6,.85,vn(q*90.+float(i)*3.)); }
    dull=film*.5+pit; F0*=1.-.13*film-.4*pit; rough+=.12*pit; g+=slope(L,1500.)*scr*.3; dif=vec3(.095,.098,.101)*(.6+.5*film);
    { vec2 q=vec2(atan(L.z,L.x)*.04,L.y)*vec2(150.,105.)+.35*vec2(vn(L.xy*260.),vn(L.zy*260.+9.)), c0=floor(q), f0=fract(q)-.5; float h0=h21(c0+float(id)*7.), rr=length((f0-(h22(c0)-.5)*.5)*vec2(1.,1.3)), R0=.07+.6*fract(h0*31.)*.4; float drop=step(.87,h0)*(smoothstep(R0*.3,0.,abs(rr-R0))*.6*mid+.2*smoothstep(R0,R0*.7,rr)); rough+=.1*drop; F0*=1.-.1*drop; dif+=vec3(.03)*drop; }   // water dried on it
    if(id==0){ float hot=smoothstep(.016,.0,L.y+.006*mid); F0*=mix(vec3(1.),vec3(.62,.54,.47),hot*.75); rough+=.13*hot; dif+=vec3(.018,.012,.008)*hot; } // the flame has browned the foot
    if(id==4&&L.x<-.03){ rough+=.2*smoothstep(-.037,-.042,L.x)*smoothstep(.1,.114,L.y)*smoothstep(.016,.008,abs(L.z)); float run=smoothstep(.0032,.0008,abs(L.z-.0016-.0016*sin(L.y*130.)))*smoothstep(.09,.12,L.y)*.7*smoothstep(.25,.6,mid); F0=mix(F0,vec3(.2,.1,.05),run*.6); dif+=vec3(.05,.022,.01)*run; } } // a dried drip under the beak
  else if(mat==1){ rough=.2+.08*big; wide=.2; g+=(abs(N.y)>.7?out3:vec3(0,1,0))*lines*.05*FADE(2600.)+slope(L,60.)*.008; float old=smoothstep(.42,.7,mid); F0*=1.-.2*old; dif=vec3(.03)*(.5+old); rough+=.08*old;
    if(id==0&&r>.0332&&L.y>.0592){ float deep=smoothstep(.0348,.0339,r); F0*=mix(vec3(1.),vec3(.45,.41,.37),deep*.85); rough+=.12*deep; dif+=vec3(.05,.042,.033)*deep; } } // dirt and wear in the thread
  else if(mat==2){ // inside of the chamber: grey, never polished, with chalk from the water
    float line=.043+.0016*sin(atan(L.z,L.x)*3.)+.002*mid, wet=smoothstep(line+.0012,line-.0012,L.y), chalk=wet*smoothstep(.42,.66,mid*.6+fine*.4)+.9*smoothstep(.0018,.0002,abs(L.y-line))*smoothstep(.3,.6,mid);
    F0=mix(vec3(.66,.655,.64),vec3(.5,.49,.475),wet*.7); rough=.44+.12*big; g+=slope(L,160.)*.05+slope(L,520.)*.05*FADE(520.); dif=vec3(.075,.073,.068)+vec3(.42,.39,.34)*chalk*.55; F0*=1.-.7*clamp(chalk,0.,1.); dull=chalk; if(id==4){ F0*=vec3(.75,.68,.6); dif*=vec3(.7,.55,.42); } }
  else if(mat==3){ // pressed from sheet: bright, with rings left by the tool
    rough=.21+.09*big; wide=.13; g+=(abs(N.y)>.7?out3:vec3(0,1,0))*lines*.035*FADE(2600.)+slope(L,48.)*.016; float brown=smoothstep(.5,.78,mid*.55+big*.45); F0=mix(vec3(.86,.86,.85),vec3(.55,.42,.3),brown*.55); dif=vec3(.075,.07,.064)*(.5+brown); rough+=.1*brown; float dip=smoothstep(.036,.016,L.y); F0*=1.-.25*dip; dif+=vec3(.05)*dip*mid; }
  else if(mat==4){ rough=.24+.08*big; wide=.12; g+=out3*lines*.03*FADE(2600.)+slope(L,55.)*.014; float ring=smoothstep(.0245,.0262,r), st=smoothstep(.4,.68,mid*.6+big*.4); F0=mix(vec3(.84,.84,.83),vec3(.46,.32,.2),st*.55*(1.-ring)+.3*ring); dif=vec3(.05,.032,.02)*(.4+st); rough+=.1*st; } // coffee has browned it
  else if(mat==5){ metal=0.; F0=vec3(.04); float in2=smoothstep(.0305,.0265,r); float st=smoothstep(.38,.7,mid*.55+.45*big); dif=mix(vec3(.56,.49,.375),vec3(.34,.22,.125),st*.5+.45*in2); float groove=smoothstep(.0007,.0002,abs(r-.0286))*step(.5,abs(N.y)); dif*=1.-.45*groove; g+=slope(L,300.)*.05*FADE(300.)+out3*groove*.12*sign(r-.0286); rough=.5+.12*fine; }  // old rubber, pressed by the rim
  else if(mat==6){ metal=0.; F0=vec3(.052); float rub=smoothstep(.45,.75,mid*.6+big*.4); dif=mix(vec3(.0135,.0085,.0066),vec3(.026,.0165,.012),mid); rough=.24+.15*rub; g+=slope(L,31.)*.012; dif+=vec3(.014,.012,.01)*smoothstep(.8,.9,cloud3(L*310.)); }
  else if(mat==7){ F0=mix(vec3(.84,.63,.3),vec3(.5,.31,.13),smoothstep(.35,.7,mid)*.75); rough=.24+.14*big; wide=.06; g+=slope(L,120.)*.03+slope(L,600.)*.03*FADE(600.); dif=vec3(.05,.03,.01); }
  else if(mat==8){ F0=vec3(.56,.55,.53); rough=.25+.1*mid; wide=.08; dif=vec3(.02); }
  else if(mat==9){ metal=0.; F0=vec3(.03); rough=.85; vec2 q=L.xz*1000.; float h0=vn(q*1.6)*.55+vn(q*3.1+7.)*.45; vec2 e=vec2(.09,0.); vec2 s=vec2(vn((q+e.xy)*1.6)*.55+vn((q+e.xy)*3.1+7.)*.45-h0,vn((q+e.yx)*1.6)*.55+vn((q+e.yx)*3.1+7.)*.45-h0)/e.x; g+=vec3(s.x,0.,s.y)*.5*FADE(700.)+slope(L,130.)*.18; float t=vn(q*2.3+40.); dif=mix(vec3(.03,.013,.006),vec3(.1,.05,.024),t*t)*(.45+.9*h0); }  // ground coffee, levelled with a finger
  else { rough=.36+.08*big+.05*(fine-.5); wide=.05; g+=slope(L,110.)*.009+slope(L,520.)*.014*FADE(520.); float brown=smoothstep(.3,.7,mid*.5+big*.5)*smoothstep(.139,.12,L.y); F0=mix(vec3(.74,.73,.71),vec3(.4,.25,.13),brown*.75); dif=vec3(.06,.036,.02)*(.3+brown); if(id==5){ float spat=smoothstep(.56,.72,cloud3(L*210.))*smoothstep(.3,.6,big); float worn=smoothstep(.030,.012,r); F0=mix(vec3(.5,.45,.39),vec3(.3,.2,.12),brown*.6+.3*worn); F0=mix(F0,vec3(.2,.11,.05),spat*.7); dif=vec3(.05,.036,.024)*(.6+brown)+vec3(.05,.026,.012)*spat; rough=.44+.08*mid; g+=out3*lines*.03*FADE(2600.); } if(id==4&&L.y>.09&&L.y<.1247&&r<mix(.0059,.005,(L.y-.1075)/.012)){ F0*=.35; dif*=.4; } }   // inside the column
  mat3 W=mat3(uMat[id]); vec3 G=N; g=W*g; N=normalize(N-(g-N*dot(g,N))); if(dot(N,V)<.02) N=normalize(N+V*(.02-dot(N,V)));
  { vec3 u=dFdx(vN), v=dFdy(vN); float in2=min(.5*(dot(u,u)+dot(v,v)),.35); rough=pow(rough*rough*rough*rough+in2,.25); wide=sqrt(wide*wide+in2*.5); }   // an edge narrower than a pixel spreads its shine
  float nv=max(.02,dot(N,V)), a=rough*rough; vec3 F=metal>.5?mix(F0,vec3(1.),pow(1.-nv,5.)*.6):F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.), c=vec3(0);
  vec3 soft=skyLight(vP,mat==9?N:normalize(mix(G,N,.6)),turn); float up=max(0.,-G.y)*.5+.5; soft+=textureLod(uLive,onTable(vP.xz),6.).rgb*3.1416*(up-.5)*exp(-vP.y*2.); c+=dif*(1.-F)/3.1416*soft;
  vec3 o1=vP+G*.0009, B=normalize(cross(N,T)); T=cross(B,N);
  if(metal>.5){ vec3 R=vec3(0); float ws=0.; int n=wide>.03?RAYS:1; float seen=0.; 
    bool inside=mat==10||mat==2; if(inside) n=4;   // the inside mirrors itself at close range: four rays round the middle one
    for(int i=0;i<=n;i++){ bool haze=i==n; float k=n==1||haze||inside?0.:(float(i)+.5)/float(n)*2.-1., q=float(i)*1.5708+uTurn; vec2 j=inside&&!haze?a*.8*vec2(cos(q),sin(q)):vec2(0); vec3 M=normalize(N+B*(k*wide*1.4+j.x)+T*j.y), d=reflect(-V,M); float w=haze?a*2.9+.2:a*2.6+(n==RAYS&&!haze?wide*1.15/float(n):0.); float wt=haze?(tall>0.?.28:.3):.7*(1.-.5*k*k)/(inside?4.:n>1?1.75:1.);
      float dn=dot(d,G); if(dn<.02) d=normalize(d+G*(.04-dn*1.2)); if(haze) R+=wt*(tall>0.?.5*around(o1,d,w)+.25*around(o1,normalize(d+B*tall),w)+.25*around(o1,normalize(d-B*tall),w):around(o1,d,w))*(.12+.88*seen/float(n)); else { R+=wt*look(o1,d,w,id); seen+=gClear; } ws+=wt; }   // the wide, faint part of the shine is not followed on its own
    R/=ws; if(mat==0) R=mix(R,dot(R,vec3(.25,.6,.15))*vec3(.96,1.,1.05),.38);   // the dull film on it takes colour out of what it mirrors
    c+=R*F; }
  else { vec3 d=reflect(-V,N); if(dot(d,G)<.02) d=normalize(d+G*.06); c+=look(o1,d,a*2.1+.015,mat==6&&id==4?6:id)*F*(1.-.75*rough)*(mat==9?.3:1.); }
  o=show(c); }`;
export { LEVELS, LODW };

export const last = /* glsl */`varying vec2 vUv; uniform sampler2D uT, uGlow; uniform float uGrain; ${NOISE}
void main(){ vec4 c=texture2D(uT,vUv); vec3 b=pow(max(texture2D(uGlow,vUv).rgb,0.),vec3(1.4)); vec3 k=c.rgb+b*(1.-c.rgb); vec2 q=vUv-.5; k*=1.-.2*smoothstep(.2,.95,dot(q,q)*2.); k+=(h21(gl_FragCoord.xy)-.5)*uGrain; gl_FragColor=vec4(k,1.); }`;
