// Surfaces, painted on the graphics chip. Each returns two pictures: colour (stored as its square root), and slope x, slope y, roughness.
import { NOISE, REACH, f } from './light.js';
import { ROOM } from './build.js';
const HEAD = `${NOISE}
float height(vec2 p); void look(vec2 p,float h,out vec3 col,out float rough);`;
// p is in metres on the surface
export const WALL = /* glsl */`${HEAD}
uniform float uTurn;
float trowel(vec2 p){ // long flat passes of the trowel in a few directions, one or another on top in each place, with finer drag lines in them
  float h=0.; vec2 w=p+(vec2(vn(p*1.9+3.),vn(p*1.9+13.))-.5)*.22;
  for(int i=0;i<5;i++){ float k=float(i),a=.5+k*1.13; vec2 d=vec2(cos(a)*w.x+sin(a)*w.y,-sin(a)*w.x+cos(a)*w.y)+k*9.7; float on=smoothstep(.42,.78,vn(p*1.5+k*21.)); h+=on*((vn(d*vec2(1.5,9.))-.5)*.0052+(vn(d*vec2(2.6,27.)+5.)-.5)*.0013+(vn(d*vec2(4.,95.)+8.)-.5)*.00012); }
  return h; }
float height(vec2 p){ p+=uTurn*17.3; float big=(fbm(p*1.1)-.5)*.015; float t=trowel(p); float sand=(vn(p*340.)-.5)*.000055+(vn(p*150.)-.5)*.00008;
  float bits=smoothstep(.86,.95,vn(p*41.+3.))*.00035-smoothstep(.9,.97,vn(p*57.+31.))*.0004; return big+t+sand*(.4+1.2*vn(p*3.))+bits; }
void look(vec2 p,float h,out vec3 col,out float rough){ vec2 q=p+uTurn*17.3; float a=fbm(q*1.6),b=fbm(q*7.+3.),c=vn(q*220.); float y=p.y;
  col=vec3(.80,.785,.735)*(.93+.12*a+.05*b+.02*c);
  col*=mix(vec3(1.),vec3(.955,.965,1.0),smoothstep(.4,.6,fbm(q*.8+20.)));                 // two mixes of lime wash
  float rub=smoothstep(.45,.9,fbm(vec2(q.x*2.2,q.y*8.)+40.))*exp(-pow((y-.86)/.1,2.)); col*=1.-.06*rub; // where chairs have rubbed
  float foot=exp(-max(0.,y-.135)*9.)*(.35+.9*fbm(q*vec2(5.,3.)+8.)); col*=1.-.17*foot*vec3(.75,1.,1.25); // mop water and shoes
  float top=smoothstep(2.0,2.7,y)*fbm(q*vec2(2.,1.)+60.); col*=1.-.10*top;
  vec2 k=q*vec2(1.,.55)+vec2(fbm(q*2.+5.),fbm(q*2.+15.))*.35; float line=abs(fbm(k*.9)-.52); float crack=(1.-smoothstep(.0002,.0010,line))*smoothstep(.63,.70,fbm(q*.9+77.)); col*=1.-.25*crack;
  if(uTurn<.5){ vec2 g=abs(p-vec2(.74,1.19))-vec2(.20,.26); float o=max(g.x,g.y)+.010*(fbm(p*14.)-.5); float in_=1.-smoothstep(-.007,.006,o); col*=1.+.034*in_*vec3(.7,.9,1.25)*(.6+.8*fbm(p*5.)); col*=1.-.085*exp(-abs(o)*(p.y>1.19?38.:90.))*(1.-in_); col=mix(col,vec3(.05),1.-smoothstep(.0012,.0022,length(p-vec2(.742,1.492)))); } // a picture hung here for years
  rough=.93; }`;
export const FLOOR = /* glsl */`${HEAD}
const float BW=.156;
void plank(vec2 p,out float id,out vec2 b,out float e){ float n=floor((p.x+2.)/BW+.0001); float w=(p.x+2.)-n*BW; float shift=h21(vec2(n,4.))*2.4+.3; float m=floor((p.y+shift)/2.6); id=n*7.+m*131.; b=vec2(w-BW*.5,p.y+shift-m*2.6); e=min(min(w,BW-w),min(b.y,2.6-b.y)*1.2); }
vec2 grain(vec2 p,out float ring,out float fibre,out float knot){ float id,e; vec2 b; plank(p,id,b,e); vec2 q=vec2(p.x,p.y+h21(vec2(id,1.))*40.); float s=h21(vec2(id,2.));
  float warp=fbm(vec2(q.y*.9,b.x*5.+id))-.5, fine=fbm(vec2(q.y*3.5,b.x*24.+id))-.5; float off=(h21(vec2(id,3.))-.5)*.16;
  float knotY=1.3+(h21(vec2(id,8.))-.5)*1.7, knotX=(h21(vec2(id,9.))-.5)*.09; vec2 kd=vec2((b.x-knotX),(b.y-knotY)*.62); float kr=length(kd); bool has=h21(vec2(id,10.))>.5; float bend=has?exp(-kr*kr/.0016):0.;
  float r=length(vec2(b.x+off+(q.y-20.)*(h21(vec2(id,5.))-.5)*.012+warp*.055+sign(kd.x)*bend*.016,.018+.05*s+warp*.06+fine*.006));
  float many=130.+110.*h21(vec2(id,6.)); float rr=r*many+fine*.9; float n=floor(rr), t=fract(rr); float wide=h21(vec2(n,id)); ring=smoothstep(.12+.35*wide,.86,t)*(1.-smoothstep(.93,1.,t))*(.45+.75*h21(vec2(n,id+5.)));
  fibre=vn(vec2(q.y*22.,p.x*1700.))*.6+vn(vec2(q.y*55.,p.x*760.))*.4; knot=has?1.-smoothstep(.008,.013,kr+.003*(vn(kd*300.)-.5)):0.; return b; }
float height(vec2 p){ float id,e,ring,fibre,knot; vec2 b; plank(p,id,b,e); b=grain(p,ring,fibre,knot);
  float cup=(h21(vec2(id,12.))-.35)*.0011*(1.-pow(b.x/(BW*.5),2.)); float lift=(h21(vec2(id,13.))-.5)*.0011+(h21(vec2(id,14.))-.5)*b.y*.0006; float wear=fbm(p*2.1+9.);
  float gap=1.-smoothstep(.0009+.0011*vn(vec2(p.y*2.,id)),.0036,e); return cup+lift+ring*.00016+fibre*.00004+(fbm(p*6.)-.5)*.0012*wear+knot*.0004-gap*.0032; }
void look(vec2 p,float h,out vec3 col,out float rough){ float id,e,ring,fibre,knot; vec2 b; plank(p,id,b,e); grain(p,ring,fibre,knot);
  float s=h21(vec2(id,20.)), tone=fbm(vec2(p.x*9.,p.y*1.3)+id), wear=smoothstep(.36,.66,fbm(p*vec2(1.5,1.1)+30.)+.16*exp(-pow((p.x+.1)/.7,2.)));
  col=mix(vec3(.33,.205,.108),vec3(.185,.098,.045),ring*.8); col*=.80+.34*fibre; col*=.72+.55*tone; col*=.80+.38*s; col*=mix(vec3(1.05,.98,.9),vec3(.93,1.,1.1),h21(vec2(id,21.)));
  col=mix(col,vec3(dot(col,vec3(.4,.5,.1)))*vec3(1.16,1.06,.92)+.018,.18+.40*wear);                         // walked grey
  col=mix(col,vec3(.075,.036,.018),knot*.8);
  float d=1e3; for(int i=0;i<9;i++){ float fi=float(i); vec2 c=vec2(h21(vec2(fi,31.))*3.4-1.8,h21(vec2(fi,32.))*3.2); float a=h21(vec2(fi,33.))*6.28; vec2 q=p-c; q=vec2(cos(a)*q.x+sin(a)*q.y,-sin(a)*q.x+cos(a)*q.y); d=min(d,length(vec2(max(abs(q.x)-.03-.08*h21(vec2(fi,34.)),0.),q.y+.01*sin(q.x*30.)))); }
  col*=1.+.22*(1.-smoothstep(.0004,.0012,d));                                                                // scratches from moved chairs
  float stain=smoothstep(.58,.66,fbm(p*2.7+14.)); col*=1.-.17*stain; col*=1.-.32*exp(-p.y*11.)*(.5+fbm(p*6.)); // dust and damp along the wall
  vec2 nail=vec2(abs(b.x)-.052,mod(b.y,.62)-.31); float nd=length(nail); col=mix(col,vec3(.045,.036,.03),1.-smoothstep(.0028,.0042,nd)); col*=1.-.2*exp(-nd*130.);
  float gap=1.-smoothstep(.0008+.0011*vn(vec2(p.y*2.,id)),.0026,e); col*=1.-.9*gap; col*=1.-.22*exp(-e*180.);
  rough=clamp(.40+.14*tone+.10*fibre+.20*wear-.07*ring+.14*stain,.3,.9); }`;
// timber for the chair: u runs along the piece
export const TIMBER = /* glsl */`${HEAD}
void rings(vec2 p,out float ring,out float fibre,out float pore){ float w=fbm(vec2(p.x*2.2,p.y*7.))-.5,w2=fbm(vec2(p.x*7.,p.y*50.))-.5; float r=length(vec2(mod(p.y+.07,.5)-.25+w*.05,.03+w*.07))*165.+w2*.9; float n=floor(r),t=fract(r);
  ring=smoothstep(.2+.3*h21(vec2(n,2.)),.8,t)*(1.-smoothstep(.9,1.,t))*(.4+.8*h21(vec2(n,7.))); fibre=vn(vec2(p.x*40.,p.y*2200.))*.6+vn(vec2(p.x*110.,p.y*900.))*.4; pore=smoothstep(.7,.92,vn(vec2(p.x*70.,p.y*1500.)))*ring; }
float height(vec2 p){ float r,b,o; rings(p,r,b,o); return r*.00004+b*.000012-o*.00006+(fbm(p*22.)-.5)*.0009; }
void look(vec2 p,float h,out vec3 col,out float rough){ float r,b,o; rings(p,r,b,o); float tone=fbm(p*vec2(5.,16.)), hand=fbm(p*vec2(11.,9.)+30.);
  col=mix(vec3(.345,.185,.082),vec3(.175,.079,.031),r*.85)*(.72+.42*b)*(.62+.72*tone); col*=1.-.5*o; col=mix(vec3(dot(col,vec3(.3,.6,.1)))*vec3(1.1,1.,.85),col,.86); col*=.80+.42*smoothstep(.3,.7,hand);
  rough=.40+.20*tone+.09*b-.12*smoothstep(.45,.7,hand)+.1*o; }`;
// thick old oil paint on the rail and the skirting
export const PAINT = /* glsl */`${HEAD}
float height(vec2 p){ return (vn(vec2(p.x*9.,p.y*900.))-.5)*.00006+(fbm(p*vec2(3.,30.))-.5)*.0011-smoothstep(.76,.78,fbm(p*vec2(38.,60.)+5.))*.00035; }
void look(vec2 p,float h,out vec3 col,out float rough){ float a=fbm(p*vec2(3.,14.)),b=fbm(p*30.+7.),chip=smoothstep(.76,.775,fbm(p*vec2(38.,60.)+5.));
  col=vec3(.255,.30,.285)*(.84+.3*a+.1*b); col=mix(col,vec3(.30,.26,.20),chip*.8); col*=1.-.18*smoothstep(.5,.8,fbm(p*vec2(6.,3.)+50.)); rough=mix(.60+.2*a,.85,chip); }`;
export const AREAS = { wall: [ROOM.l, 0, ROOM.r - ROOM.l, ROOM.h], floor: [ROOM.l, 0, ROOM.r - ROOM.l, REACH], timber: [0, 0, 1.6, 0.8], paint: [0, 0, 2, 0.5] };
export const skin = (code, [x, y, w, h], data, step) => `${code}
void main(){ vec2 p=vec2(${f(x)},${f(y)})+vUv*vec2(${f(w)},${f(h)}); float h=height(p); ${data
    ? `float e=${f(step)}; vec3 c; float r; look(p,h,c,r); vec2 s=vec2(height(p+vec2(e,0.))-h,height(p+vec2(0.,e))-h)/e; gl_FragColor=vec4(clamp(s*2.5,-.5,.5)+.5,r,1.);`
    : 'vec3 c; float r; look(p,h,c,r); gl_FragColor=vec4(sqrt(max(c,0.)),1.);'} }`;
