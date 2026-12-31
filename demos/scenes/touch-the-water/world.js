// The place: an old granite trough outdoors, as shapes and colours the graphics chip can look through.
// Everything is in metres. y = 0 is the still water.
export const DEPTH = 0.12;       // water depth
export const RIM = 0.034;        // stone above the water
export const WALL = 0.085;       // thickness of the stone
export const SUN = [-0.40, 0.68, -0.61].map((v, i, a) => v / Math.hypot(...a)); // towards the sun: behind the trough, to the left
export const WATER_N = 1.333;    // how much water bends light
const f = (v) => v.toFixed(6), v3 = (a) => `vec3(${a.map(f).join(',')})`;

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D;
#define PI 3.14159265
uniform sampler3D uNoise; uniform vec2 uHalf; uniform float uSpoutX,uPost; // uPost: height of the post, so tall that its mirror image runs on under the near rim
const vec3 S=${v3(SUN)}; const float DEPTH=${f(DEPTH)}, RIM=${f(RIM)}, WALL=${f(WALL)}, WN=${f(WATER_N)};
const vec3 SUNLIGHT=vec3(3.75,3.32,2.74);
// smooth noise: quick (one look-up, slightly stepped) and exact (for slopes)
// turned out of line with every face of the stone, or its grid shows as little steps
const mat3 TURN=mat3(.7141,.4933,-.4967,-.1536,.8042,.5742,.6830,-.3337,.6498);
vec4 nq(vec3 p){ p=TURN*p; vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNoise,(i+f+.5)/64.,0.); }
vec4 nx(vec3 p){ p=TURN*p; vec3 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); ivec3 a=ivec3(i); vec4 r=vec4(0.);
  for(int k=0;k<8;k++){ ivec3 o=ivec3(k&1,(k>>1)&1,k>>2); vec3 w=mix(1.-f,f,vec3(o)); r+=w.x*w.y*w.z*texelFetch(uNoise,(a+o)&63,0); } return r; }
// the same with its slopes, all from one set of look-ups
vec4 nd(vec3 p,out vec4 X,out vec4 Y,out vec4 Z){ p=TURN*p; vec3 i=floor(p),f=p-i,g=30.*f*f*(f*(f-2.)+1.); f=f*f*f*(f*(f*6.-15.)+10.); ivec3 a=ivec3(i); vec4 r=vec4(0.); X=Y=Z=r;
  for(int k=0;k<8;k++){ ivec3 o=ivec3(k&1,(k>>1)&1,k>>2); vec3 w=mix(1.-f,f,vec3(o)), e=g*(vec3(o)*2.-1.); vec4 t=texelFetch(uNoise,(a+o)&63,0); r+=w.x*w.y*w.z*t; X+=e.x*w.y*w.z*t; Y+=w.x*e.y*w.z*t; Z+=w.x*w.y*e.z*t; } return r; }
vec3 along(vec4 X,vec4 Y,vec4 Z,vec4 c){ return vec3(dot(X,c),dot(Y,c),dot(Z,c))*TURN; }
vec4 cell(ivec3 i){ return texelFetch(uNoise,i&63,0); }
float fbm(vec3 p){ return nx(p).x*.5+nx(p*2.03+7.1).y*.25+nx(p*4.1+3.7).z*.125+nx(p*8.3+1.3).w*.0625; }
uvec4 pcg(uvec4 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; v^=v>>16u; v.x+=v.y*v.w; v.y+=v.z*v.x; v.z+=v.x*v.y; v.w+=v.y*v.z; return v; }
vec4 rnd(ivec2 t,int n){ return vec4(pcg(uvec4(t.x,t.y,n,17)))/4294967296.; }
vec3 sunDir(vec2 u){ float r=.0052*sqrt(u.x), a=6.2832*u.y; vec3 t=normalize(cross(S,vec3(0,0,1))), b=cross(S,t); return normalize(S+r*(cos(a)*t+sin(a)*b)); }
vec3 cosDir(vec3 n,vec2 u){ float r=sqrt(u.x), a=6.2832*u.y; vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), b=cross(n,t); return normalize(t*r*cos(a)+b*r*sin(a)+n*sqrt(max(0.,1.-u.x))); }
float fresnel(float c){ float g=sqrt(WN*WN-1.+c*c), a=(g-c)/(g+c), b=(c*(g+c)-1.)/(c*(g-c)+1.); return .5*a*a*(1.+b*b); }
// how far light has to go through the water before it loses its blue: old basins are a little brown-green
const vec3 SOAK=vec3(.70,.42,.78);
`;

// what stands around and above, seen only as light and in the mirror of the water
export const SKY = /* glsl */`
uniform vec2 uCloud; // which piece of the clouds stands over the water: no bright one may end at the edge of the mirrored post
vec3 skyAt(vec3 d){
  float y=max(d.y,0.), g=max(dot(d,S),0.);
  vec3 c=mix(vec3(.62,.74,.86),vec3(.13,.27,.55),pow(y,.55));
  vec2 q=d.xz/(y+.22);
  float n=fbm(vec3(q*3.4+uCloud,2.)), m=smoothstep(.45,.64,n+.14*(fbm(vec3(q*9.,9.))-.47));
  c=mix(c,mix(vec3(.75,.80,.88),vec3(1.9,1.84,1.74),smoothstep(.46,.66,n))*(.8+.6*pow(g,4.)),m*.94);
  c+=vec3(1.,.93,.8)*(.35*pow(g,18.)+.9*pow(g,160.));
  // a house in its own shade behind the trough, with an open iron stair: all far out of focus
  float az=atan(d.x,-d.z), el=d.y/max(length(d.xz),1e-3);
  float roof=.60-.14*az-.5*max(az,0.), soft=.035;
  float house=smoothstep(roof+soft,roof-soft,el)*smoothstep(-.42-soft,-.42+soft,az)*smoothstep(.24,.10,az)*step(d.z,.2);
  vec3 wall=vec3(.105,.092,.078)*(.8+.5*nx(vec3(az*6.,el*6.,4.)).x);
  vec2 w=abs(fract(vec2(az*2.6+.2,el*2.7+.12))-.5); wall=mix(wall,vec3(.02,.022,.026),smoothstep(.22,.16,w.x)*smoothstep(.30,.25,w.y));
  c=mix(c,wall,house);
  float low=smoothstep(.36,.12,el); c=mix(c,vec3(.085,.08,.066),low); // walls and hedges all round
  if(d.y<0.) c=vec3(.09,.08,.066);
  return c; }
`;

export const WORLD = /* glsl */`
float box(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float inner(vec2 x){ vec2 q=abs(x)-uHalf+.032; return length(max(q,0.))+min(max(q.x,q.y),0.)-.032; }
#define SPOUT vec3(uSpoutX,.150,-uHalf.y+.100)
// hammered and weathered stone: broad unevenness, the pocks of the point chisel, small grain
float rough(vec4 a,vec4 b,vec4 c){ float pock=smoothstep(.60,.95,c.x*.75+b.w*.4); return (a.x-.5)*.010+(b.y-.5)*.0042+(c.z-.5)*.0014-pock*.0030; }
float shape(vec3 p,float d,out float id){
  float o=box(p-vec3(0.,RIM-.155,0.),vec3(uHalf.x+WALL,.155,uHalf.y+WALL),.010);
  float c=smax(inner(p.xz),-(p.y+DEPTH),.05), t=smax(o,-c,.016);
  vec4 q=nq(p*23.+5.); t+=.014*smoothstep(.62,.86,q.w)*smoothstep(.030,.0,abs(o)+abs(c)); // knocked corners
  t+=d; id=1.;
  float s=box(p-vec3(uSpoutX,uPost*.5-.21,-uHalf.y-WALL-.082),vec3(.082,uPost*.5+.21,.066),.012)+d*.9; if(s<t){ t=s; id=2.; }
  float g=p.y+.276; if(g<.05){ vec2 u=mat2(.96,.28,-.28,.96)*p.xz/vec2(.34,.23); u.x+=.37*floor(u.y); vec2 k=abs(fract(u)-.5); vec2 i=floor(u); g+=.010*smoothstep(.43,.5,max(k.x,k.y))+(cell(ivec3(i,3)).x-.5)*.010+d*.7; } if(g<t){ t=g; id=3.; }
  vec3 a=p-SPOUT; float r=length(a.xy-vec2(0.,-.10*a.z)); // bronze pipe, hollow, a little worn, sloping down to its mouth
  float len=WALL+.113; float pipe=max(max(r-.0135-.0022*smoothstep(-.012,-.004,a.z),abs(a.z+len*.5)-len*.5),-max(r-.0098,-a.z-.05));
  float plate=max(length(a.xy-vec2(0.,.10*len))-.034,abs(a.z+len-.012)-.005); pipe=min(pipe,plate)-.0010; if(pipe<t){ t=pipe; id=4.; }
  return t; }
float map(vec3 p){ float id;
  // far from everything the plain shapes are enough, and cost no look-ups
  float o=box(p-vec3(0.,RIM-.155,0.),vec3(uHalf.x+WALL,.155,uHalf.y+WALL),.010), c=max(inner(p.xz),-(p.y+DEPTH));
  float g=min(min(max(o,-c),box(p-vec3(uSpoutX,uPost*.5-.21,-uHalf.y-WALL-.082),vec3(.082,uPost*.5+.21,.066),.012)),min(p.y+.276,box(p-vec3(uSpoutX,.15,-uHalf.y+.02),vec3(.036,.045,.14),.0))); if(g>.034) return g-.016;
  return shape(p,rough(nq(p*10.),nq(p*34.),nq(p*92.)),id); }
float mapx(vec3 p,out float id){ float f=(nx(p*430.).y-.5)*.00028; return shape(p,rough(nx(p*10.),nx(p*34.),nx(p*92.))+f,id); }
vec3 normalAt(vec3 p,out float id){ // the plain shape by differences, the rough stone on it by its true slopes
  const float e=.0006; vec2 k=vec2(1.,-1.); float i; vec3 n=normalize(k.xyy*shape(p+k.xyy*e,0.,i)+k.yyx*shape(p+k.yyx*e,0.,i)+k.yxy*shape(p+k.yxy*e,0.,i)+k.xxx*shape(p+k.xxx*e,0.,i));
  vec4 aX,aY,aZ,bX,bY,bZ,cX,cY,cZ,fX,fY,fZ, a=nd(p*10.,aX,aY,aZ), b=nd(p*34.,bX,bY,bZ), c=nd(p*92.,cX,cY,cZ), f=nd(p*430.,fX,fY,fZ); shape(p,rough(a,b,c)+(f.y-.5)*.00028,id); if(id==4.) return n;
  float u=clamp((c.x*.75+b.w*.4-.60)/.35,0.,1.), pock=6.*u*(1.-u)/.35*.0030;
  vec3 g=along(aX,aY,aZ,vec4(.10,0,0,0))+along(bX,bY,bZ,vec4(0,.1428,0,-pock*.4*34.))+along(cX,cY,cZ,vec4(-pock*.75*92.,0,.1288,0))+along(fX,fY,fZ,vec4(0,.1204,0,0)); if(id==3.) g*=.7;
  return normalize(n+g-n*dot(n,g)); }
// follow a ray; returns the distance, or -1 when it gets away
float march(vec3 o,vec3 d,float t,float far,int n){ for(int i=0;i<n;i++){ float h=map(o+d*t); if(h<.00035*(1.+t)) return t; t+=h*.86; if(t>far||(d.y>0.&&o.y+d.y*t>uPost+.05)) return -1.; } return t; }
// a quicker walk for light that has already been thrown about once
float stroll(vec3 o,vec3 d,float t,float far,int n){ for(int i=0;i<n;i++){ vec3 p=o+d*t; float h=p.y>.045&&p.z>-uHalf.y+.14?min(p.y-RIM-.006,p.z+uHalf.y-.125):map(p); if(h<.0008*(1.+t)) return t; t+=h; if(t>far||(d.y>0.&&o.y+d.y*t>uPost+.05)) return -1.; } return d.y>.2?-1.:t; }
float open(vec3 o,vec3 d,float far){ return march(o,d,.0016,far,44)<0.?1.:0.; }
// the yard behind lies in the shade of the house
float yard(vec3 p){ return smoothstep(-.02,.14,p.z+uHalf.y+WALL+.235+p.y*S.z/-S.y+.10*p.x); }

// granite: crystals of feldspar, quartz and mica, two to four millimetres, under years of dirt
float mica; // 1 in a black crystal: neither dirt nor wear hides those
vec3 granite(vec3 p,out float shine){
  vec3 q=p*300.+nq(p*160.).xyz*.8; ivec3 b=ivec3(floor(q)); float d1=9.,d2=9.; vec4 c=vec4(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){ ivec3 g=b+ivec3(i,j,k); vec4 r=cell(g); vec3 e=vec3(g)+r.xyz*.9-q; float d=dot(e,e)*(.7+.6*r.w); if(d<d1){ d2=d1; d1=d; c=cell(g+ivec3(17,5,31)); } else d2=min(d2,d); }
  vec3 a=c.x<.50?mix(vec3(.47,.445,.405),vec3(.56,.54,.50),c.y):c.x<.74?vec3(.36,.355,.345)*(.85+.3*c.y):c.x<.86?mix(vec3(.50,.40,.32),vec3(.44,.36,.30),c.y):vec3(.085,.083,.085)*(.7+.9*c.y);
  mica=c.x<.86?0.:1.; shine=c.x>.94?1.:c.x>.5&&c.x<.74?.4:0.;
  return a*(.93+.07*smoothstep(0.,.25,d2-d1)); }
vec3 stone(vec3 p,vec3 n,float id,out float shine,out float wet){
  vec3 a=granite(p,shine); vec4 l=nx(p*7.+2.), m=nx(p*27.+9.), s=nx(p*90.); wet=0.;
  float dirt=smoothstep(.38,.70,l.x*.6+m.x*.4); a=mix(a,vec3(.25,.228,.19),.30+.34*dirt);
  a*=mix(1.,.72,smoothstep(.5,.72,s.x)*.8);                                          // dirt sits in the pocks
  a=mix(a,vec3(.43,.415,.375),.10*smoothstep(.6,1.,n.y)*(1.-dirt));                 // the top is worn paler
  float li=smoothstep(.605,.64,nx(p*23.+31.).y*.60+nx(p*130.).x*.40)*smoothstep(.45,.6,l.z); a=mix(a,vec3(.50,.50,.42)*(.8+.35*s.y),.62*li); // pale crusts
  float oc=smoothstep(.69,.73,nx(p*31.+77.).z*.62+nx(p*150.).y*.38)*smoothstep(.45,.6,m.y); a=mix(a,vec3(.42,.31,.15)*(.7+.6*s.z),.55*oc);
  if(id==1.||id==2.) a=mix(a,vec3(.062,.060,.062),mica*.72);
  if(id==1.){ float c=inner(p.xz);
    if(c<.02){ float e=.0075+.007*nx(p*vec3(38.,6.,38.)).x+.0035*(nx(p*150.).x-.5); wet=1.-smoothstep(e-.0014,e+.0022,p.y);
      float line=exp(-pow((p.y-e-.0045)/.0035,2.)); a=mix(a,vec3(.47,.45,.40),.28*line);                 // lime left where the water used to stand
      a=mix(a,a*vec3(.40,.385,.33),wet); }
    else a*=mix(1.,.62,smoothstep(RIM-.02,-.12,p.y)*(.6+.5*l.y)); }
  if(id==2.){ float run=exp(-pow((p.x-uSpoutX+.008*nx(vec3(p.y*20.,1.,1.)).x)/.026,2.))*smoothstep(.155,.12,p.y); a=mix(a,a*vec3(.50,.52,.46),run*.85); a*=.9; }
  if(id==3.) a=mix(a,vec3(.17,.155,.13),.62)*.72;
  return a; }
`;
