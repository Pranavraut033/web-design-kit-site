// Two kinds of picture: the still world, lit once by averaging many rays per point, and the live water on top of it.
import { COMMON, SKY, WORLD } from './world.js';

const EVEN = /* glsl */`uniform int uI; // evenly spread random numbers, shifted for every point
vec4 pick(int n){ vec4 r=rnd(ivec2(gl_FragCoord.xy),n); return fract(r+float(uI)*(n==0?vec4(.7548777,.5698403,.8191725,.6710436):n==1?vec4(.8566749,.7338919,.6287067,.5497005):vec4(.8812714,.7766394,.6844301,.6031687))); }
uniform sampler2D uSky; vec3 sky(vec3 d){ return d.y<0.?vec3(.09,.08,.066):textureLod(uSky,d.xz/(1.+d.y)*.49+.5,0.).rgb; }`;

// light that comes to a point from one direction: sky, or a stone that is itself lit
const FROM = /* glsl */`
vec3 from(vec3 q,vec3 d){
  float t=stroll(q,d,.002,2.2,26), w=d.y<0.&&q.y>0.?-q.y/d.y:9.; vec3 s=q+d*w;
  if(w<8.&&(t<0.||w<t)&&inner(s.xz)<0.){ float F=fresnel(-d.y); return F*sky(vec3(d.x,-d.y,d.z))+(1.-F)*vec3(.062,.052,.034); }
  if(t<0.) return sky(d);
  vec3 p=q+d*t; float id; vec3 n=vec3(0.); const float e=.004; float h=shape(p,0.,id); n=normalize(vec3(shape(p+vec3(e,0,0),0.,id)-h,shape(p+vec3(0,e,0),0.,id)-h,shape(p+vec3(0,0,e),0.,id)-h)+1e-6);
  vec3 a=vec3(.27,.25,.215); if(p.y<-.2) a*=.6;
  float c=dot(n,S); vec3 l=c>0.?SUNLIGHT/PI*c*yard(p)*(stroll(p+n*.004,S,.002,2.,20)<0.?1.:0.):vec3(0.);
  return a*(l+vec3(.17,.18,.19)*(.5+.5*n.y)); }`;

export const skyPass = `${COMMON}${SKY} void main(){ vec2 p=(vUv-.5)/.49; float r=dot(p,p); if(r>1.) p/=sqrt(r),r=1.; float y=(1.-r)/(1.+r); vec3 d=normalize(vec3(p*(1.+y),y)).xzy; o=vec4(skyAt(d),1.); }`;

// one sample of everything above the water. uMirror 1: the same world as calm water shows it, softer with distance, as water outdoors is never quite flat
export const worldPass = `${COMMON}${WORLD}${EVEN}${FROM}
uniform sampler2D uOld; uniform vec3 uEye,uX,uY,uZ; uniform vec2 uPx; uniform float uFocus,uLens,uMirror;
void main(){
  ivec2 id=ivec2(gl_FragCoord.xy); vec4 old=texelFetch(uOld,id,0); if(uI==0) old=vec4(0.);
  vec4 a=pick(0), b=pick(1), c=pick(2);
  vec2 tent=vec2(a.x<.5?sqrt(2.*a.x)-1.:1.-sqrt(2.-2.*a.x),a.y<.5?sqrt(2.*a.y)-1.:1.-sqrt(2.-2.*a.y))*.8;
  vec2 s=((gl_FragCoord.xy+tent)*uPx)*2.-1.; vec3 d=uZ+uX*s.x+uY*s.y, q=uEye;
  float r=uLens*(uMirror>.5?6.:1.)*sqrt(a.z); vec2 l=r*vec2(cos(6.2832*a.w),sin(6.2832*a.w)); vec3 off=normalize(uX)*l.x+normalize(uY)*l.y; d=normalize(d*uFocus-off); q+=off;
  float w=d.y<0.?-q.y/d.y:99., t;
  if(uMirror>.5){ q+=d*w; if(inner(q.xz)>.05||d.y>=0.){ o=old; return; } d.y=-d.y; t=march(q+d*.004,d,.0,3.,110); if(t<0.){ o=old; return; } q+=d*.004; }
  else { t=.35; bool wet=false; for(int i=0;i<150;i++){ vec3 p=q+d*t; float h=map(p); if(t+h*.86>w&&t<w){ vec3 z=q+d*w; if(inner(z.xz)<.012&&map(z)>0.){ wet=true; break; } } if(h<.00022*t) break; t+=h*.86; if(t>9.) break; } if(wet){ o=old; return; } }
  vec3 p=q+d*t; float mat; vec3 n=normalAt(p,mat); if(dot(n,d)>0.) n=normalize(n-1.02*dot(n,d)*d);
  float shine,wet; vec3 k=stone(p,n,mat,shine,wet);
  // the thin sunlit side of the post is left out of the mirror: there it looked like a scratch on the water
  vec3 u=p+n*.0012, L=sunDir(b.xy), R=reflect(d,n), C; float cs=dot(n,L), sun=cs>0.&&!(uMirror>.5&&mat==2.)?yard(p)*open(u,L,2.4):0.; float nv=max(-dot(n,d),.14);
  vec3 H=normalize(L-d); float nh=max(dot(n,H),0.);
  if(mat==4.){ // bronze: brown skin, green in the hollows, bare where hands and water rub it
    vec4 g=nx(p*70.), g2=nx(p*300.); float green=smoothstep(.42,.70,g.x*.7+g2.x*.3), bare=smoothstep(.55,.8,g.y)*.6; vec3 f0=mix(vec3(.30,.19,.11),vec3(.62,.42,.24),bare); vec3 dif=mix(vec3(.055,.038,.026),vec3(.13,.20,.165),green*.75); float ro=mix(.34,.75,green);
    vec3 rd=normalize(R+cosDir(R,c.xy)*ro*.55); vec3 f=f0+(1.-f0)*pow(1.-nv,5.); vec3 dd=cosDir(n,c.zw);
    float a2=pow(ro,4.); C=dif*(sun*cs*SUNLIGHT/PI+from(u,dd))+f*(1.-green*.8)*(dot(rd,n)>0.?from(u,rd):vec3(.03))+sun*cs*SUNLIGHT*f*(1.-green*.8)*a2/(PI*pow(nh*nh*(a2-1.)+1.,2.))*.25/max(nv*cs,.1);
  } else {
    vec3 dd=cosDir(n,b.zw); C=k*(sun*cs*SUNLIGHT/PI+from(u,dd));
    float ro=mix(.62,.22,max(wet,shine*.6)), a2=pow(ro,4.), F=mix(.035,.028,wet)+(1.-.03)*pow(1.-nv,5.)*mix(.25,1.,wet);
    C+=sun*cs*SUNLIGHT*F*min(a2/(PI*pow(nh*nh*(a2-1.)+1.,2.))*.25/max(nv*cs,.08),12.)*(1.+shine*2.); // crystal faces and wet stone catch the sun
    if(wet>.05&&c.x<.5){ vec3 rd=normalize(R+cosDir(R,c.yz)*.22); if(dot(rd,n)>0.) C+=2.*wet*F*from(u,rd); }
  }
  o=old+vec4(min(C,vec3(6.)),1.); }`;

// the bottom: a hollowed floor with silt, grit and river pebbles
const FLOOR = /* glsl */`uniform vec4 uPebA[PEBBLES],uPebB[PEBBLES];
vec3 floorAt(vec2 x,out float who,out vec2 at){ // height above the lowest plane, silt
  vec3 p=vec3(x.x,-DEPTH,x.y); float base=.004+(nx(p*9.).x-.5)*.009+(nx(p*31.).y-.5)*.004-.0009*nx(p*88.).x+(nx(p*190.).z-.5)*.0006, e=-inner(x); base+=.030*pow(smoothstep(.034,.0,e),2.);
  float silt=smoothstep(.35,.7,nx(p*13.+40.).x*.7+nx(p*45.).z*.3+.25*smoothstep(.09,.01,e)); who=-1.; at=vec2(0.); float thin=smoothstep(.48,.74,nx(p*17.+60.).y*.7+nx(p*70.).x*.3);
  vec2 g=x*560.; ivec2 b=ivec2(floor(g)); float grit=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec4 r=cell(ivec3(b+ivec2(i,j),9)); if(r.z>.10+.75*pow(thin,2.)) continue; vec2 d=vec2(b+ivec2(i,j))+.2+r.xy*.8-g; float q=1.-dot(d,d)/(.05+.75*pow(r.w,4.)); if(q>0.) grit=max(grit,sqrt(q)*(.2+.8*pow(r.w,3.))); } base+=grit*.0016*(1.-.6*silt);
  float h=base; for(int i=0;i<PEBBLES;i++){ vec4 a=uPebA[i],c=uPebB[i]; vec2 d=x-a.xy; if(dot(d,d)>a.z*a.z*1.7) continue; float s=sin(a.w),k=cos(a.w); d=vec2(k*d.x+s*d.y,(k*d.y-s*d.x)*c.x)/a.z; vec3 w=nx(vec3(d*1.3,float(i)*3.7)).xyz-.5; d+=w.xy*.32; float q=1.-pow(dot(d,d),1.18); if(q<=0.) continue;
    float y=base*.4+a.z*c.y*(pow(q,.46)*(1.+.25*w.z)-.24); if(y>h){ h=y; who=float(i); at=d; } }
  return vec3(h,silt,grit); }`;
export const heightPass = (n) => `${COMMON}${WORLD}${FLOOR.replaceAll('PEBBLES', n)} uniform vec2 uB; void main(){ float who; vec2 at; vec3 h=floorAt((vUv*2.-1.)*uB,who,at); o=vec4(h.x,who,h.y,h.z); }`;

// under water, one sample: sky light that finds its way in, and where the sun is shut out. Floor and the four walls
const UNDER = /* glsl */`uniform sampler2D uOld,uH; uniform vec2 uB; uniform float uWalls;
float hAt(vec2 x){ return textureLod(uH,x/uB*.5+.5,0.).r-DEPTH; }
vec3 bend(vec3 l){ return normalize(vec3(l.x/WN,sqrt(1.-(1.-l.y*l.y)/(WN*WN)),l.z/WN)); } // direction towards the light, seen from below
bool wall(out vec3 p,out vec3 n,out vec3 side){ float r=floor(vUv.y*4.), u=vUv.x*2.-1.; p.y=-DEPTH*(1.-fract(vUv.y*4.)); if(r<2.){ float s=r<1.?-1.:1.; p.xz=vec2(s*uHalf.x,u*uHalf.y); n=vec3(-s,0,0); side=vec3(0,0,1); } else { float s=r<3.?-1.:1.; p.xz=vec2(u*uHalf.x,s*uHalf.y); n=vec3(0,0,-s); side=vec3(1,0,0); } return true; }
void place(out vec3 p,out vec3 n){ vec3 side;
  if(uWalls>.5){ wall(p,n,side); vec3 q=p; float id; const float e=.0009; float h=mapx(q-n*.002,id); n=normalize(n-1.*(side*(mapx(q-n*.002+side*e,id)-h)+vec3(0,1,0)*(mapx(q-n*.002+vec3(0,e,0),id)-h))/e*-1.); }
  else { p.xz=(vUv*2.-1.)*uB; vec2 e=uB*2./vec2(textureSize(uH,0)); ivec2 i=ivec2(vUv*vec2(textureSize(uH,0))),m=textureSize(uH,0)-1; 
    float a=texelFetch(uH,clamp(i+ivec2(1,0),ivec2(0),m),0).r,b=texelFetch(uH,clamp(i-ivec2(1,0),ivec2(0),m),0).r,c=texelFetch(uH,clamp(i+ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uH,clamp(i-ivec2(0,1),ivec2(0),m),0).r; p.y=texelFetch(uH,i,0).r-DEPTH; n=normalize(vec3((b-a)/(2.*e.x),1.,(d-c)/(2.*e.y))); } }`;
export const underPass = `${COMMON}${WORLD}${EVEN}${FROM}${UNDER}
bool hidden(vec3 p,vec3 d,float j){ for(int i=0;i<14;i++){ float t=.0012+.0045*(float(i)+j)*(.6+.09*float(i)); vec3 q=p+d*t; if(q.y>-.055) return false; if(hAt(q.xz)>q.y+.0004) return true; } return false; }
void main(){ ivec2 id=ivec2(gl_FragCoord.xy); vec4 old=texelFetch(uOld,id,0); if(uI==0) old=vec4(0.); vec4 a=pick(0),b=pick(1); vec3 p,n; place(p,n); p+=n*.0006;
  vec3 d=cosDir(n,a.xy), c=vec3(.055,.045,.028);                          // what stone and silt under water give each other
  if(d.y>.01&&!hidden(p,d,a.z)){ float t=-p.y/d.y; vec3 q=p+d*t; vec2 k=max(abs(q.xz)-uHalf,0.);
    if(k.x+k.y>0.) c=vec3(.050,.042,.027)*1.3; else { float s=(1.-d.y*d.y)*WN*WN; if(s<.998){ vec3 u=vec3(d.x*WN,sqrt(1.-s),d.z*WN); c=1.777*(1.-fresnel(u.y))*from(vec3(q.x,.0005,q.z),u); } } }
  vec3 l=bend(sunDir(b.xy)); float sun=dot(n,l)>0.&&!hidden(p,l,b.z)?dot(n,l)/l.y:0.;
  if(uWalls>.5){ vec3 q=p+l*(-p.y/l.y); if(any(greaterThan(abs(q.xz),uHalf))) sun=0.; }
  o=old+vec4(c,sun); }`;

// what the bottom and the walls are made of, times the light found above. Two pictures: by sky light, by the sun
export const dressPass = (n) => `${COMMON}${WORLD}${UNDER}${FLOOR.replace(/^uniform.*$/m, '').replace(/^/, `uniform vec4 uPebA[${n}],uPebB[${n}];\n`).replaceAll('PEBBLES', n)}
layout(location=1) out vec4 o2; uniform float uN;
vec4 smoothOld(){ ivec2 z=textureSize(uOld,0); vec2 q=vUv*vec2(z)-.5, f=fract(q); ivec2 i=ivec2(floor(q)); vec4 r=vec4(0.); for(int k=0;k<4;k++){ ivec2 e=ivec2(k&1,k>>1); vec2 w=mix(1.-f,f,vec2(e)); r+=w.x*w.y*texelFetch(uOld,clamp(i+e,ivec2(0),z-1),0); } return r; }
void main(){ vec3 p,n,k; place(p,n); vec4 l=smoothOld()/uN; float shine,wet; vec3 mud=mix(vec3(.107,.093,.072),vec3(.168,.152,.124),nx(p*22.).x);
  if(uWalls>.5){ k=stone(p,vec3(0,0,1),0.,shine,wet)*.80; float alg=smoothstep(.30,.72,nx(p*vec3(16.,9.,16.)).x*.65+nx(p*60.).y*.35+.25*smoothstep(-.03,-.11,p.y)); k=mix(k,mud*.9,.30+.5*alg); p.y=0.; }
  else { float who=texelFetch(uH,ivec2(gl_FragCoord.xy),0).g; vec4 h=texelFetch(uH,ivec2(gl_FragCoord.xy),0); k=stone(vec3(p.x,-.119,p.z),n,0.,shine,wet)*.72; vec4 g=cell(ivec3(floor(p.xz*560.),9)); 
    k=mix(k,mix(vec3(.24,.21,.165),vec3(.42,.38,.31),g.y)*(.5+.8*h.a),smoothstep(.02,.2,h.a)*.75); k=mix(k,mud*1.15,.46+.46*h.b*(1.-.35*h.a))*.88;
    if(who>=0.){ vec4 c=PEB(int(who)); float t=c.z; vec3 q=vec3(p.xz*1.,who*1.7); vec4 s=nx(q*vec3(60.,60.,1.)), f=nx(q*vec3(420.,420.,1.)); 
      vec3 m=t<.30?vec3(.115,.120,.125):t<.52?vec3(.30,.285,.255):t<.66?vec3(.44,.42,.38):t<.78?vec3(.31,.185,.115):t<.90?vec3(.20,.215,.175):vec3(.42,.345,.25);
      m*=.78+.44*s.x; m*=.86+.28*f.x; float an=c.w*6.28, band=abs(dot(p.xz,vec2(cos(an),sin(an)))*55.+s.y*1.3+who*.37); band=abs(fract(band*.5)-.5); if(fract(t*37.)>.55) m=mix(m,m*1.7+.05,smoothstep(.07,.03,band)*.7);
      k=mix(m*.85,mud,(.10+.35*smoothstep(.45,.75,nx(q*vec3(38.,38.,1.)+9.).x))*n.y); } }
  o=vec4(k*l.rgb,1.); o2=vec4(k*l.a,uWalls>.5?0.:texelFetch(uH,ivec2(gl_FragCoord.xy),0).r); }`.replace('PEB(int(who))', 'uPebB[int(who)]');

// at the height of the water: how far to the stone, and how much sun arrives
export const edgePass = `${COMMON}${WORLD}${EVEN} uniform sampler2D uOld; uniform vec2 uB;
void main(){ vec4 old=texelFetch(uOld,ivec2(gl_FragCoord.xy),0); if(uI==0) old=vec4(0.); vec4 a=pick(0); vec3 p=vec3((vUv*2.-1.)*uB,0.).xzy; float id; float d=mapx(p,id); p.xz+=(a.zw-.5)*.0015; o=vec4(d,0.,0.,1.); o.g=old.g+(d>0.?yard(p)*open(p,sunDir(a.xy),2.4):0.); }`;

// sunlight on the bottom: the water's surface as a fine net, every knot sent down along its own bent ray
export const netVertex = /* glsl */`
precision highp float; uniform sampler2D uSurf,uEdge; uniform vec2 uHalf,uB; uniform vec3 uS; uniform float uN; varying vec2 vS; varying float vL;
void main(){ vec2 uv=position.xy; vec4 w=textureLod(uSurf,uv,0.); vec2 x=(uv*2.-1.)*uHalf; vec3 n=normalize(vec3(-w.y,1.,-w.z)), d=refract(-uS,n,1./uN); float t=(w.x+DEPTH)/-d.y; vec2 q=x+d.xz*t;
  vS=x; vec2 e=textureLod(uEdge,x/uB*.5+.5,0.).rg; vL=e.g; gl_Position=vec4(q/uB,0.,1.); }`;
export const netFragment = /* glsl */`
precision highp float; varying vec2 vS; varying float vL; uniform vec2 uTexel; layout(location=0) out highp vec4 o;
void main(){ vec2 a=dFdx(vS), b=dFdy(vS); o=vec4(min(abs(a.x*b.y-a.y*b.x)/(uTexel.x*uTexel.y),40.)*vL,0.,0.,1.); }`;

// the picture on the screen
export const finishPass = `${COMMON}${WORLD}
uniform sampler2D uSky,uStill,uMirror,uSurf,uEdge,uNet,uFloorA,uFloorB,uWallA,uWallB; uniform vec3 uEye,uX,uY,uZ; uniform vec2 uB,uSize; uniform float uLive,uExposure; uniform vec4 uDrops[4]; uniform vec4 uDropV[4]; uniform vec4 uWords;
vec3 sky(vec3 d){ return textureLod(uSky,d.xz/(1.+max(d.y,0.))*.49+.5,0.).rgb; }
vec2 onScreen(vec3 p){ vec3 v=p-uEye; float z=dot(v,uZ); return vec2(dot(v,uX)/dot(uX,uX),dot(v,uY)/dot(uY,uY))/z*.5+.5; }
vec3 mirrored(vec3 p,vec3 r){ // what is seen along r from the water: stone from the calm mirror picture, moved to where this ray meets it, otherwise sky
  vec3 c=sky(r); float t=(-uHalf.y-p.z)/min(r.z,-1e-3); vec3 q=p+r*t; if(q.y>RIM){ t=(-uHalf.y-WALL-.012-p.z)/min(r.z,-1e-3); q=p+r*t; }
  if(r.z>-.02||abs(q.x)>uHalf.x){ float s=((r.x>0.?uHalf.x:-uHalf.x)-p.x)/r.x; if(s>0.&&(s<t||r.z>-.02)) q=p+r*s; }
  vec4 m=textureLod(uMirror,clamp(onScreen(vec3(q.x,-q.y,q.z)),0.,1.),0.); return c*(1.-m.a)+m.rgb; }
float net(vec2 x,vec4 g){ return textureGrad(uNet,x/uB*.5+.5,g.xy,g.zw).r; }
vec3 below(vec3 p,vec3 d,vec4 g){ // along the bent ray to the stone
  vec3 l=normalize(vec3(S.x/WN,sqrt(1.-(1.-S.y*S.y)/(WN*WN)),S.z/WN)); vec2 tw=(sign(d.xz)*uHalf-p.xz)/d.xz; float t1=min(tw.x,tw.y), top=DEPTH-.034, t0=top/-d.y, t2=DEPTH/-d.y; vec3 a,b,q; float sun=1.;
  float t=t2; bool hit=false; if(t0<t1){ float step_=(t2-t0)/10.; float last=t0; t=t0; for(int i=0;i<10;i++){ t+=step_; q=p+d*t; if(textureLod(uFloorB,q.xz/uB*.5+.5,0.).a-DEPTH>q.y){ hit=true; break; } last=t; } if(!hit) t=t2; else for(int i=0;i<4;i++){ float m=.5*(last+t); q=p+d*m; if(textureLod(uFloorB,q.xz/uB*.5+.5,0.).a-DEPTH>q.y) t=m; else last=m; } }
  bool ground=t<=t1||hit&&t<t1+.016; q=p+d*(ground?t:t1);
  if(ground){ vec2 uv=q.xz/uB*.5+.5; a=textureGrad(uFloorA,uv,g.xy,g.zw).rgb; vec4 f=textureGrad(uFloorB,uv,g.xy,g.zw); b=f.rgb; float up=q.y+DEPTH; vec2 x=q.xz-l.xz/l.y*up; vec2 h=normalize(l.xz)*.00022; // red bends a little less than blue: a hair of colour
    b*=vec3(net(x+h,g),net(x,g),net(x-h,g)); }
  else { float s=clamp(-q.y/DEPTH,0.,1.), row,u; if(tw.x<tw.y){ row=d.x<0.?0.:1.; u=q.z/uHalf.y; } else { row=d.z<0.?2.:3.; u=q.x/uHalf.x; } vec2 uv=vec2(u*.5+.5,(row+clamp(1.-s,.02,.98))/4.); a=textureLod(uWallA,uv,0.).rgb; b=textureLod(uWallB,uv,0.).rgb;
    float foot=smoothstep(.078,.034,q.y+DEPTH+(a.g-.03)*.5); float in_=max(q.y+DEPTH-.030,0.); vec2 fu=(tw.x<tw.y?vec2(sign(d.x)*(uHalf.x-in_),q.z):vec2(q.x,sign(d.z)*(uHalf.y-in_)))/uB*.5+.5; a=mix(a,textureLod(uFloorA,fu,0.).rgb,foot); b=mix(b,textureLod(uFloorB,fu,0.).rgb,foot); // the hollowed corner between wall and floor
    vec3 z=q+l*(-q.y/l.y); vec2 e=1./vec2(textureSize(uSurf,0)), uz=z.xz/uHalf*.5+.5; vec2 hx=(textureLod(uSurf,uz+vec2(e.x,0),0.).yz-textureLod(uSurf,uz-vec2(e.x,0),0.).yz)/(4.*e.x*uHalf.x), hz=(textureLod(uSurf,uz+vec2(0,e.y),0.).yz-textureLod(uSurf,uz-vec2(0,e.y),0.).yz)/(4.*e.y*uHalf.y);
    float dd=-q.y/l.y*.262; vec2 c0=1.+dd*vec2(-hx.x,-hz.y)*-1.; float J=c0.x*c0.y-dd*dd*hx.y*hz.x; b*=textureLod(uEdge,z.xz/uB*.5+.5,0.).g/clamp(abs(J),.14,6.); }
  float way=length(q-p); vec3 c=a*exp(-SOAK*(way-q.y))+b*SUNLIGHT/PI*.965*S.y*exp(-SOAK*(way-q.y/l.y));
  c+=vec3(.050,.052,.042)*(1.-exp(-way*.7));                             // the faint milk of standing water
  return c; }
vec3 water(vec3 rd,out float glint){
  float t=-uEye.y/rd.y; vec3 p=uEye+rd*t; for(int i=0;i<3;i++){ t=(textureLod(uSurf,p.xz/uHalf*.5+.5,0.).x-uEye.y)/rd.y; p=uEye+rd*t; }
  vec2 uv=p.xz/uHalf*.5+.5; vec4 w=texture(uSurf,uv); vec2 ue=p.xz/uB*.5+.5, te=1./vec2(textureSize(uEdge,0)); vec4 e=texture(uEdge,ue);
  float dn=max(e.r,0.); vec2 ge=vec2(texture(uEdge,ue+vec2(te.x,0)).r-texture(uEdge,ue-vec2(te.x,0)).r,texture(uEdge,ue+vec2(0,te.y)).r-texture(uEdge,ue-vec2(0,te.y)).r); ge/=max(length(ge),1e-6);
  vec2 s=w.yz-ge*.85*exp(-dn/.0027);                                       // the water climbs the wet stone over its last few millimetres
  vec3 n=normalize(vec3(-s.x,1.,-s.y)); float c=max(-dot(n,rd),.03), F=fresnel(c); vec3 r=reflect(rd,n); r.y=max(r.y,.015); r=normalize(r);
  vec3 d=refract(rd,n,1./WN); vec2 f=p.xz/uB*.5+.5; vec4 g=vec4(dFdx(f),dFdy(f));
  vec3 col=mix(below(p,d,g),mirrored(vec3(p.x,max(p.y,0.),p.z),r),F);
  // the sun in the mirror: a disc half a degree wide, spread only by what one point of the picture covers
  vec3 h=normalize(S-rd); vec2 m=-h.xz/h.y-s; vec2 fw=.35*vec2(length(vec2(dFdx(s.x),dFdy(s.x))),length(vec2(dFdx(s.y),dFdy(s.y)))); vec2 v2=min(fw*fw,vec2(.004))+vec2(1.1e-5); float D=exp(-.5*(m.x*m.x/v2.x+m.y*m.y/v2.y))/(6.2832*sqrt(v2.x*v2.y));
  glint=min(D*fresnel(max(dot(h,-rd),0.))/(4.*c*h.y*h.y*h.y*h.y)*e.g,60.); return col+SUNLIGHT*glint; }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 drop(vec3 q,vec3 rd,vec4 a,vec4 v,float up){ // a falling bead, smeared by the shutter. up -1: its mirror image
  vec3 c=vec3(a.x,a.y*up,a.z); float len=v.x; vec3 e=c+vec3(0.,len*up,0.); vec3 oc=q-c, ba=e-c; float t=dot(-oc,rd); vec3 near=q+rd*t; float y=clamp((near.y-c.y)/(len*up+1e-6*up),0.,1.); vec3 k=near-(c+ba*y); float r=a.w; float px=t*2.*length(uY)/uSize.y; float dd=length(k)/r; float cover=smoothstep(1.+.7*px/r,1.-.7*px/r,dd); if(cover<=0.) return vec4(0.);
  float z=sqrt(max(0.,1.-min(dd*dd,1.))); vec3 n=normalize(k/r-rd*z+1e-5); n.y*=up; vec3 d=vec3(rd.x,rd.y*up,rd.z); vec3 rr=reflect(d,n), tt=refract(d,n,1./WN); tt=normalize(tt-n*.45); float F=fresnel(max(-dot(n,d),.03)); vec3 in_=tt.y>0.?sky(tt):vec3(.10,.09,.07)+vec3(.12,.11,.09)*smoothstep(0.,-.8,tt.y); vec3 col=mix(in_,sky(vec3(rr.x,abs(rr.y),rr.z)),F)+SUNLIGHT*4.*pow(max(dot(rr,S),0.),260.)+SUNLIGHT*1.2*pow(max(dot(tt,S),0.),24.);
  return vec4(col,1.)*cover*(2.*r/(2.*r+len*.8)); }
void main(){ vec2 s=vUv*2.-1.; vec3 rd=normalize(uZ+uX*s.x+uY*s.y); vec4 still=texture(uStill,vUv); vec3 c=still.rgb;
  if(still.a<.997&&uLive>.5){ float glint; vec3 w=water(rd,glint);
    vec3 e=uEye-rd*uEye.y/rd.y; if(texture(uEdge,e.xz/uB*.5+.5).r<.006){ w*=.2; for(int k=0;k<4;k++){ vec2 j=vec2(k&1,k>>1)*.5-.25; j=mat2(.8,.6,-.6,.8)*j*1.5; w+=.2*water(normalize(uZ+uX*(s.x+j.x*2./uSize.x)+uY*(s.y+j.y*2./uSize.y)),glint); } } // the line where water meets stone is thinner than one point of the picture
    for(int i=0;i<4;i++) if(uDrops[i].w>0.){ vec4 k=drop(uEye,rd,uDrops[i],uDropV[i],-1.); w=mix(w,k.rgb/max(k.a,1e-4),k.a*.10); } c+=w*(1.-still.a); }
  for(int i=0;i<4;i++) if(uDrops[i].w>0.){ vec4 k=drop(uEye,rd,uDrops[i],uDropV[i],1.); c=mix(c,k.rgb/max(k.a,1e-4),k.a); }
  float asp=uSize.x/uSize.y; vec2 q=max(abs(vUv-uWords.xy)-uWords.zw,0.)*vec2(asp,1.); float words=uWords.z>0.?exp(-dot(q,q)*160.):0.;
  if(words>.02){ float l=0.; for(int i=0;i<12;i++){ float a=2.4*float(i), r=.005*sqrt(float(i)+.5); l+=dot(texture(uStill,vUv+r*vec2(cos(a)/asp,sin(a))).rgb,vec3(.21,.72,.07))/12.; } c*=mix(1.,pow(1.+pow(l/.075,4.),-.25),words); c*=mix(1.,min(1.,.10/max(dot(c,vec3(.21,.72,.07)),.001)),smoothstep(.3,.9,words)); } // only what is bright behind the words is held down, with its crystals; stone in the shade stays as it is
  c=max(mix(vec3(dot(c,vec3(.21,.72,.07))),c,1.22),0.); vec2 e=vUv-.5; c*=uExposure*(1.-.45*dot(e,e)); c*=1.+(h21(gl_FragCoord.xy)-.5)*.026;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(h21(gl_FragCoord.xy+17.)-.5)/255.; }`;

export const softPass = `uniform sampler2D uT; void main(){ vec2 e=1./vec2(textureSize(uT,0)); vec4 c=vec4(0.); for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){ float w=exp(-.55*float(i*i+j*j)); c+=vec4(textureLod(uT,vUv+e*vec2(i,j),0.).r*w,0.,0.,w); } o=vec4(c.r/c.a,0.,0.,1.); }`; // the width of the sun, as far as it matters at this depth

// the grain that is left after averaging: neighbours of nearly the same brightness are mixed, crystals and edges stay
export const calmPass = `uniform sampler2D uT; uniform float uK,uGrain; float lum(vec4 c){ return dot(c.rgb,vec3(.21,.72,.07)); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy), z=textureSize(uT,0)-1; vec4 c=texelFetch(uT,p,0)*uK, r=vec4(0.); float l=lum(c), w=0.;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){ vec4 s=texelFetch(uT,clamp(p+ivec2(i,j),ivec2(0),z),0)*uK; float d=(lum(s)-l)/(max(l,.02)*uGrain), e=(s.a-c.a)*20., k=exp(-d*d-e*e-.12*float(i*i+j*j)); r+=s*k; w+=k; } o=r/w; }`;
