// The sums about light, shared by every shader. Lengths in metres, light in thousands of lux.
import { ROOM, WIN, RAIL, CHAIR } from './build.js';
const f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.'; };
export const SUN_HALF = 0.00465;                 // half the width of the sun's disc, radians
export const TREE = { dir: 56, away: 8.5, wide: 5.4, low: -0.6 }; // where the tree stands: degrees from straight out, metres from the window, size of the picture of it
export const REACH = 3.9;                        // how far from the far wall the fine light maps go

export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;

export const BASE = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
const float PI=3.14159265;
const float XL=${f(ROOM.l)},XR=${f(ROOM.r)},YH=${f(ROOM.h)},ZF=${f(ROOM.f)},REACH=${f(REACH)};
const float WZ0=${f(WIN.z0)},WZ1=${f(WIN.z1)},WY0=${f(WIN.y0)},WY1=${f(WIN.y1)};
const float XS0=${f(ROOM.r + WIN.sash)},XS1=${f(ROOM.r + WIN.sash + WIN.thick)},XO=${f(ROOM.r + WIN.deep)},BAR=${f(WIN.bar)},EDGE=${f(WIN.edge)};
const vec2 PANE=vec2(${f((WIN.z1 - WIN.z0) / WIN.cols)},${f((WIN.y1 - WIN.y0) / WIN.rows)});
`;

// how much of the sun's disc a point sees through the window
export const SUNLIGHT = /* glsl */`
uniform vec3 uS; uniform sampler2D uTree; uniform float uVeil; // uVeil: how much wider the sun looks through thin cloud
vec2 gPix=vec2(0.);                                              // half a pixel, as large as it is in the window
float seen(float x){ x=clamp(x,-1.,1.); return .5+(x*sqrt(1.-x*x)+asin(x))/PI; } // part of a disc on one side of a straight edge
float between(float a,float b){ return max(0.,a+b-1.); }
float barShade(float v,float at,float half_,float slope,float w){ float h=half_+.5*${f(WIN.thick)}*abs(slope); return seen((v-at+h)/w)-seen((v-at-h)/w); }
float glassWave(vec2 q){ vec2 id=floor((q-vec2(WZ0,WY0))/PANE); q+=id*7.3; return 1.+.30*(vn(vec2(q.x*7.+q.y*1.5,q.y*2.6))-.5)+.16*(vn(vec2(q.x*19.,q.y*6.+4.))-.5); } // old drawn glass is never quite flat
float sunThrough(vec3 p){
  if(uS.x<.03||uS.y<=-.01) return 0.;
  float kz=uS.z/uS.x, ky=uS.y/uS.x, ca=sqrt(1.-uS.y*uS.y);
  float half_=${SUN_HALF}*uVeil; float gz=half_*ca/(uS.x*uS.x), gy=half_*length(vec2(1./(ca*uS.x),uS.y*uS.z/(uS.x*uS.x*ca)));
  float zl=1.,zh=1.,yl=1.,yh=1.; vec2 at; float w0=1.,w1=1.;
  for(int i=0;i<3;i++){ // inner opening, sash, outer opening
    float X=i==0?XR:i==1?XS0:XO, dx=X-p.x; if(dx<0.) continue;
    float in_=i==1?EDGE:i==2?.02:0.; vec2 q=vec2(p.z+dx*kz,p.y+dx*ky); float wz=dx*gz+.0008+gPix.x, wy=dx*gy+.0008+gPix.y;
    zl=min(zl,seen((q.x-WZ0-in_)/wz)); zh=min(zh,seen((WZ1-in_-q.x)/wz)); yl=min(yl,seen((q.y-WY0-in_)/wy)); yh=min(yh,seen((WY1-in_-q.y)/wy));
    if(i==1){ at=q+.5*${f(WIN.thick)}*vec2(kz,ky); w0=wz; w1=wy; }
  }
  float v=between(zl,zh)*between(yl,yh); if(v<=0.) return 0.;
  if(p.x<XS0){ float bz=0.,by=0.;
    for(int i=1;i<${WIN.cols};i++) bz+=barShade(at.x,WZ0+PANE.x*float(i),${'BAR'},kz,w0);
    for(int i=1;i<${WIN.rows};i++) by+=barShade(at.y,WY0+PANE.y*float(i),${'BAR'},ky,w1);
    v*=max(0.,1.-bz)*max(0.,1.-by); v*=glassWave(at); }
  v*=.9*(1.-pow(1.-uS.x,4.5));                                           // glass sends more back the flatter the light meets it
  // a tree outside: its gaps throw round pictures of the sun
  const vec3 N=vec3(${f(Math.cos(TREE.dir * Math.PI / 180))},0.,${f(Math.sin(TREE.dir * Math.PI / 180))}),U=vec3(-N.z,0.,N.x),C=vec3(XO,0.,${f((WIN.z0 + WIN.z1) / 2)});
  float c=dot(uS,N); if(c>.3){ vec3 q=p+uS*((${f(TREE.away)}-dot(p-C,N))/c); vec2 t=vec2(dot(q-C,U)/${f(TREE.wide)}+.5,(q.y-(${f(TREE.low)}))/${f(TREE.wide)}); v*=texture2D(uTree,clamp(t,.002,.998)).r; }
  // roofs across the street: the sun goes behind them from one edge
  { vec3 h=vec3(uS.x,0.,uS.z)/ca; vec3 q=p+uS/ca*24.; float s=dot(q-C,vec3(-.92,0.,.39)); float H=max(uS.z<0.?3.:1.9,3.7-.62*abs(s+1.2)); v*=seen((q.y-H)/(24.*${SUN_HALF}*1.2)); }
  return v;
}`;

// a plain copy of the room made of rods and boxes, to find out what light meets on its way
export const TRACE = (rods, boxes, pegs) => /* glsl */`
uniform vec4 uRA[${rods}],uRB[${rods}]; uniform vec4 uBC[${boxes}],uBH[${boxes}]; uniform vec4 uPA[${pegs}],uPB[${pegs}];
float rod(vec3 ro,vec3 rd,vec3 a,vec3 b,float r){ vec3 ba=b-a,oa=ro-a; float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);
  float A=baba-bard*bard,B=baba*rdoa-baoa*bard,C=baba*oaoa-baoa*baoa-r*r*baba,h=B*B-A*C; if(h<0.) return -1.;
  float t=(-B-sqrt(h))/A,y=baoa+t*bard; if(y>0.&&y<baba) return t; vec3 oc=y<=0.?oa:ro-b; B=dot(rd,oc); C=dot(oc,oc)-r*r; h=B*B-C; return h>0.?-B-sqrt(h):-1.; }
float crate(vec3 ro,vec3 rd,vec3 c,vec3 h,float turn){ float C=cos(turn),S=sin(turn); vec3 o=ro-c; o=vec3(C*o.x-S*o.z,o.y,S*o.x+C*o.z); vec3 d=vec3(C*rd.x-S*rd.z,rd.y,S*rd.x+C*rd.z);
  vec3 m=1./d,n=m*o,k=abs(m)*h,t1=-n-k,t2=-n+k; float a=max(max(t1.x,t1.y),t1.z),b=min(min(t2.x,t2.y),t2.z); return a>b||b<0.?-1.:a; }
bool nearBall(vec3 ro,vec3 rd,vec3 c,float r){ vec3 o=ro-c; float b=dot(o,rd),k=dot(o,o)-r*r; return k<0.||(b<0.&&b*b>k); }
uniform float uRails;
float things(vec3 ro,vec3 rd){ // distance to the chair or the rail, or a large number
  float best=1e3,t;
  if(nearBall(ro,rd,vec3(${f(CHAIR.x)},.45,${f(CHAIR.z)}),.56)){
    for(int i=0;i<${rods};i++){ t=rod(ro,rd,uRA[i].xyz,uRB[i].xyz,uRA[i].w); if(t>0.) best=min(best,t); }
    for(int i=0;i<${boxes};i++){ t=crate(ro,rd,uBC[i].xyz,uBH[i].xyz,uBC[i].w); if(t>0.) best=min(best,t); } }
  if(uRails<.5) return best;
  t=crate(ro,rd,vec3(0.,${f(RAIL.y)},.045),vec3(3.,${f(RAIL.h / 2 + 0.012)},.06),0.);
  if(t!=-1.){ t=crate(ro,rd,vec3(0.,${f(RAIL.y)},0.),vec3(3.,${f(RAIL.h / 2 - 0.001)},${f(RAIL.d - 0.001)}),0.); if(t>0.) best=min(best,t);
    for(int i=0;i<${pegs};i++){ t=rod(ro,rd,uPA[i].xyz,uPB[i].xyz,uPA[i].w); if(t>0.) best=min(best,t); } }
  return best; }
void frame(vec3 n,out vec3 a,out vec3 b){ float s=n.z>=0.?1.:-1.,k=-1./(s+n.z),m=n.x*n.y*k; a=vec3(1.+s*n.x*n.x*k,s*m,-s*n.x); b=vec3(m,s+n.y*n.y*k,-n.y); }`;

// photographic curve: three.js's own AgX, with a little more contrast afterwards
export const EYE = /* glsl */`
uniform float uExpose;
vec3 curve(vec3 c){ c=max(c*uExpose*vec3(.955,1.,1.075),0.); // white is set for a room lit by both sun and sky
  const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
  const mat3 B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
  const mat3 L=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),M=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
  c=A*(L*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x=c,x2=x*x,x4=x2*x2;
  c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
  c=pow(max(c,0.),vec3(1.22)); float l=dot(c,vec3(.2126,.7152,.0722)); c=l+(c-l)*1.22;
  c=M*pow(max(B*c,0.),vec3(2.2)); return clamp(c,0.,1.); }`;
export { f };
