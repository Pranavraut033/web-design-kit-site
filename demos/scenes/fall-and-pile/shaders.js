// All the looks: wood, paint, the sun through a window, and light passed on from one thing to the next. Metres throughout.

export const noise = /* glsl */`
precision highp sampler3D;
uniform sampler3D tNoise;                       // r: soft clouds, g: single grains; repeats
float cloud(vec3 p){ return texture(tNoise, p).r; }
float grit(vec3 p){ return texture(tNoise, p).g; }
`;

// Sun: own depth picture, blur that grows with the distance from what casts the shadow, and the window it came through.
export const sun = /* glsl */`
uniform sampler2D tSun; uniform mat4 uSunMatrix; uniform vec4 uSunBox; uniform float uFrame;   // box: width, height, depth in m, texel in m
uniform vec2 uPane;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float windowLight(vec2 q){                      // q: metres across the sun's rays
  const float s=.021;                           // half blur of a frame about 1.2 m away
  vec2 a=q-uPane;
  float o=smoothstep(-s,s,a.x+.40)*smoothstep(-s,s,.40-a.x)*smoothstep(-s,s,a.y+.52)*smoothstep(-s,s,.27-a.y);
  float bx=smoothstep(.013+s,.013-s,abs(a.x))*.8;
  float by=max(smoothstep(.011+s,.011-s,abs(a.y+.01)),smoothstep(.011+s,.011-s,abs(a.y+.27)))*.72;
  o*=(1.-bx)*(1.-by);
  float leaf=cloud(vec3(a*1.55,.31))*.65+cloud(vec3(a*3.4,.77))*.35;     // a tree outside, far out of focus
  return o*mix(1.,smoothstep(.36,.56,leaf),smoothstep(-.02,.42,a.x*.55+a.y*.8+.05)*.85);
}
float sunlight(vec3 w, vec3 n){
  vec4 c=uSunMatrix*vec4(w+n*uSunBox.w*1.1,1.); vec3 u=c.xyz*.5+.5;
  float g=windowLight((u.xy-.5)*uSunBox.xy);
  if(g<.002||any(lessThan(u.xy,vec2(.002)))||any(greaterThan(u.xy,vec2(.998)))) return g;
  float me=u.z*uSunBox.z, r0=6.2831853*ign(gl_FragCoord.xy+5.588238*uFrame), sum=0., cnt=0.;
  for(int i=0;i<10;i++){ float r=sqrt((float(i)+.5)/10.), a=r0+float(i)*2.399963;
    float d=texture(tSun,u.xy+vec2(cos(a),sin(a))*r*.0075/uSunBox.xy).r*uSunBox.z;
    if(d<me-.0007){ sum+=d; cnt+=1.; } }
  if(cnt<.5) return g;
  float blur=clamp((me-sum/cnt)*.017,uSunBox.w*1.7,.0075), lit=0.;
  for(int i=0;i<18;i++){ float r=sqrt((float(i)+.5)/18.), a=r0+float(i)*2.399963;
    float d=texture(tSun,u.xy+vec2(cos(a),sin(a))*r*blur/uSunBox.xy).r*uSunBox.z;
    lit+=step(me-.0005-r*blur*.6,d); }
  return g*lit/18.;
}
`;

export const bump = /* glsl */`
vec3 bumped(vec3 pos, vec3 n, float h){ vec3 sx=dFdx(pos), sy=dFdy(pos), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1);
  return normalize(abs(det)*n-sign(det)*smoothstep(.08,.35,dot(n,-normalize(pos)))*(dFdx(h)*r1+dFdy(h)*r2)); }
vec3 rgb(int h){ vec3 c=vec3(h>>16&255,h>>8&255,h&255)/255.; return pow(c,vec3(2.2)); }
`;

// Solid wood: the grain runs through the block, so ends show rings and sides show stripes.
export const blockLook = /* glsl */`
varying vec3 vP; varying vec3 vSeed; varying vec4 vPaint; uniform vec3 uHalf;
vec3 put3(vec3 m,float d){ return d<m.x?vec3(d,m.xy):d<m.y?vec3(m.x,d,m.y):vec3(m.xy,min(m.z,d)); }
vec2 rim(vec3 p){                               // distance to the nearest edge (second nearest face) and corner (third)
  vec3 m=vec3(uHalf.z-abs(p.z),9.,9.);
  #if SHAPE==0
    m=put3(m,uHalf.x-abs(p.x)); m=put3(m,uHalf.y-abs(p.y));
  #elif SHAPE==1
    m=put3(m,uHalf.x-length(p.xy));
  #elif SHAPE==2
    vec2 k=normalize(vec2(uHalf.y*2.,uHalf.x)); m=put3(m,p.y+uHalf.y); m=put3(m,dot(vec2(uHalf.x-abs(p.x),0.)-vec2(0.,p.y+uHalf.y),k));
  #else
    m=put3(m,uHalf.x-abs(p.x)); m=put3(m,uHalf.y-p.y); m=put3(m,p.y+uHalf.y); m=put3(m,length(p.xy+vec2(0.,uHalf.y))-uHalf.y);
  #endif
  return m.yz;
}
vec4 surface(out float rough, out float h){
  #if SHAPE==1
    vec3 q=vP.zxy;
  #else
    vec3 q=vP;
  #endif
  vec3 o=vSeed*7.; float tone=vSeed.y;
  vec3 g=q+vSeed*vec3(.9,.31,.57);
  float wob=(cloud(g*vec3(1.6,5.,5.)+o)-.5)*.012;
  float d=length(q.yz+vec2(.02+.06*vSeed.x,.05*(vSeed.z-.5)+q.x*.05*(vSeed.x-.5)))+wob;
  float ring=fract(d/.0029), band=smoothstep(.0,.72,ring)*smoothstep(1.,.9,ring);
  float ft=clamp(1.-fwidth(d)/.0022,0.,1.); band=mix(.45,band,ft);
  float fleck=smoothstep(.60,.80,grit(g*vec3(4.2,44.,44.)))*.8+smoothstep(.6,.85,grit(g*vec3(8.,95.,95.)+.4))*.35;
  float fibre=grit(g*vec3(2.6,120.,120.))-.5, mott=cloud(g*vec3(3.,9.,9.)+.6)-.5;
  vec3 wood=mix(rgb(0xdcb78e),rgb(0xc79a6c),band*.75); wood=mix(wood,rgb(0x8d5f3c),fleck*.42);
  wood*=1.+fibre*.16+mott*.34+(tone-.5)*.22; wood=mix(wood,wood*vec3(1.04,.95,.86),vSeed.z*.7);
  vec2 em=rim(vP); float e=em.x, n1=cloud(vP*21.+o)-.5, n2=grit(vP*vec3(31.)+o)-.5;
  // hands leave a little grey in the grain of plain blocks, most of it near the edges
  float dirt=smoothstep(.007,.0,e+n1*.012)*.5+smoothstep(.08,.35,n1)*.5; wood*=1.-dirt*vec3(.10,.13,.17);
  float roughWood=.56+fibre*.16+mott*.25;
  float wear=vPaint.a, brush=cloud(vP.yxz*vec3(6.,38.,38.)+o)-.5, brush2=grit(vP.yxz*vec3(2.,66.,66.)+o)-.5;
  vec3 paint=vPaint.rgb*(1.+brush*.20+brush2*.08+n1*.16);
  float lot=smoothstep(.44,.66,cloud(vP*vec3(11.,11.,11.)+o.yzx)), knock=smoothstep(.013,.002,em.y); wear*=max(lot*lot*.62,knock*1.05*smoothstep(.30,.62,cloud(vP*7.+o)))+.04;   // corners take the knocks, about a third of the edges none
  float away=e+n1*.0034+(cloud(vP*vec3(90.)+o)-.5)*.0011;
  float thin=smoothstep(.0034*wear+.0011,.0004*wear,away);                // chalky and pale first
  float px=fwidth(away)*.7+.00004, edgeAt=.0021*wear, bare=smoothstep(edgeAt+px,edgeAt-px,away);     // then wood, with a clean chipped outline
  float lip=smoothstep(.00055,.0001,abs(away-edgeAt-.0002))*(1.-bare)*smoothstep(.3,.7,wear);
  float scuff=smoothstep(.37,.42,cloud(vP*vec3(23.,49.,23.)+o.zxy)-.5+n2*.10)*step(1.,vPaint.a);
  paint=mix(paint,mix(paint,vec3(dot(paint,vec3(.3,.6,.1)))*.5+.36,.42),clamp(thin*.6+scuff*.5,0.,1.)); paint*=1.-lip*.34;
  paint*=1.+fibre*.05;
  float cover=(1.-bare)*step(.001,vPaint.a);
  rough=mix(roughWood,.60+brush*.2+n1*.16-thin*.08,cover);
  h=mix(-fleck*.00003+fibre*.00003,brush2*.000035+brush*.00004+.00008,cover);
  return vec4(mix(wood,paint,cover),1.);
}
`;

export const tableLook = /* glsl */`
varying vec3 vP;
vec4 chance(vec2 c){ return fract(sin(vec4(dot(c,vec2(12.99,78.23)),dot(c,vec2(39.35,11.14)),dot(c,vec2(73.16,52.24)),dot(c,vec2(26.65,94.67))))*43758.5453); }
vec4 surface(out float rough, out float h){
  const float W=.137; float row=vP.z/W+.31, id=floor(row), f=fract(row);
  vec3 s=fract(sin(vec3(id,id+7.3,id+19.1)*vec3(12.9898,78.233,39.425))*4375.5453);
  float x=vP.x+s.x*3.; vec3 q=vec3(x,0.,(f-.5)*W);
  float wob=(cloud(vec3(x*.33,s.y,q.z*1.6))-.5)*.030+(cloud(vec3(x*1.1,s.z,q.z*4.))-.5)*.0060+(cloud(vec3(x*3.7,s.x,q.z*13.))-.5)*.0011;
  float d=length(vec2(.012+.05*s.y+x*.03*(s.x-.5),q.z+(s.z-.5)*.13))+wob;
  float t=d/.0062+(cloud(vec3(d*9.,s.xy))-.5)*7.+(cloud(vec3(d*31.,s.yz))-.5)*1.7, w=fwidth(t);          // years: some wide, some tight
  float ring=fract(t), year=fract(sin(floor(t)*12.9898+s.x*40.)*43758.5453), sharp=clamp(w*1.4,.02,.4);
  float late=pow(smoothstep(.12,1.-sharp,ring),1.7)*smoothstep(1.,1.-sharp,ring)*mix(.35,1.,year); late=mix(late,.30,smoothstep(.45,1.1,w));
  vec3 g=vec3(x,s.x*3.,vP.z);
  float pore=smoothstep(.55,.72,grit(vec3(g.x*1.6,g.y,g.z*30.)))*(1.-late*.8), fine=grit(vec3(g.x*.7,g.y+.3,g.z*85.))-.5, mott=cloud(vec3(g.x*1.3,g.y,g.z*5.))-.5;
  vec3 c=mix(rgb(0x78634f),rgb(0x523f30),late*.72); c=mix(c,rgb(0x2b2019),pore*.7);
  c*=1.+fine*.42+mott*.55+(s.y-.5)*.52; c=mix(c,c*vec3(1.08,.93,.80),s.z*.8);
  float gap=min(f,1.-f)*W, px=fwidth(vP.z), seam=smoothstep(.0009+px,.0003,gap)*min(1.,.0016/(px+.0008)), ease=smoothstep(.0035,.0006,gap);
  float stain=cloud(vec3(vP.xz*1.7,.2)), rub=smoothstep(.40,.66,cloud(vec3(vP.x*2.3,.6,vP.z*4.)));
  float cut=0., pit=0.;                         // scratches and dents of years of use, each at its own angle
  for(int i=0;i<2;i++){ vec2 u=vP.xz/(i==0?.115:.071)+float(i)*17.3, cell=floor(u); vec4 k=chance(cell); if(k.x>.45) continue; float S=i==0?.115:.071, a=k.y*6.283; vec2 e=(fract(u)-.5-(k.zw-.5)*.35)*S, r=vec2(cos(a),sin(a));
    float along=dot(e,r), len=S*(.10+.2*k.w), over=abs(dot(e,vec2(-r.y,r.x))+along*along*(k.z-.5)*9.), wide=.00018+.00022*k.z;
    cut=max(cut,smoothstep(wide+px*.7,wide*.3,over)*smoothstep(len,len*.4,abs(along))*min(1.,wide*2.5/(px+.0002))*(.4+.6*k.y));
    vec2 m=(fract(u*1.37+k.zw)-.5)*S/1.37; pit=max(pit,smoothstep(.0011+.0016*k.z,.0003,length(m*vec2(1.,1.4)))*step(k.w,.4)); }
  c*=1.-seam*.86; c*=1.-ease*.22; c=mix(c,c*1.7+.006,cut*.55); c*=1.-pit*.28; c*=mix(.86,1.08,stain);
  rough=.40+pore*.26-rub*.15+(stain-.5)*.16+seam*.3+cut*.15+fine*.10+late*.05;
  float low=1.-abs(normalize(cameraPosition-vW).y), film=.35+.65*cloud(vec3(vP.xz*2.9,.7));      // thin dust: seen at low angles, in single specks too
  float speck=smoothstep(.93,.985,grit(vec3(vP.x*23.,.37,vP.z*23.)))*smoothstep(.0016,.0006,px);
  c=mix(c,vec3(.30,.27,.24),film*(.02+.16*low*low*low)+speck*.22); rough=mix(rough,.8,film*.10+speck*.5);
  h=-seam*.0005-ease*.00035-pore*.00005+fine*.00002-cut*.00010-pit*.00022+(cloud(vec3(vP.x*1.1,.4,vP.z*4.))-.5)*.0009;
  return vec4(c,1.);
}
`;

// Light that has already bounced: short rays through the picture's depth. A hit brings the colour found there, a miss sees the room.
export const quad = /* glsl */`out vec2 uv; void main(){ uv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export const bounce = /* glsl */`
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D tNormal,tDepth,tPastDepth,tPast,tLit; uniform mat4 uProj,uInv; uniform vec2 uRes; uniform float uFrame,uKeep;
vec3 at(vec2 u,float z){ vec4 p=uInv*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
float far(float z){ return uProj[3][2]/(z*2.-1.+uProj[2][2]); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){
  float z=texture(tDepth,uv).r; if(z>=1.){ o=vec4(0.,0.,0.,1.); return; }
  vec3 p=at(uv,z), n=normalize(texture(tNormal,uv).xyz), t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), b=cross(n,t);
  float h1=ign(gl_FragCoord.xy+vec2(5.588238,3.27)*uFrame), h2=ign(gl_FragCoord.yx+vec2(47.,17.)+vec2(2.083,7.31)*uFrame), h3=ign(gl_FragCoord.xy*1.7+31.+1.618*uFrame);
  vec4 sum=vec4(0.); p+=n*.0007;
  for(int i=0;i<RAYS;i++){
    float a=6.2831853*(h1+float(i)*.618034), r=fract(h2+(float(i)+.5)/float(RAYS)); float sr=sqrt(r);
    vec3 d=t*(cos(a)*sr)+b*(sin(a)*sr)+n*sqrt(1.-r); vec4 hit=vec4(0.,0.,0.,1.);
    for(int k=0;k<STEPS;k++){
      float s=(float(k)+h3)/float(STEPS); s=.0012+.24*s*s*s+.02*s; vec3 q=p+d*s; vec4 c=uProj*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5;
      if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) break;
      float w=c.w-far(texture(tDepth,u).r);
      if(w>.0006+s*.02&&w<.018+s*.35){ hit=vec4(min(texture(tLit,u).rgb,vec3(4.)),smoothstep(.10,.26,s)*.8); break; }
    }
    sum+=hit;
  }
  sum/=float(RAYS);
  float shut=0.;                                // the last millimetres before two things touch
  for(int i=0;i<4;i++){ float a=6.2831853*(h2+float(i)*.618034), r=fract(h1+(float(i)+.5)*.25); vec3 d=t*(cos(a)*sqrt(r))+b*(sin(a)*sqrt(r))+n*sqrt(1.-r);
    for(int k=0;k<3;k++){ float s=.0007+.0155*pow((float(k)+h3)/3.,1.4); vec4 c=uProj*vec4(p+d*s,1.); vec2 u=c.xy/c.w*.5+.5; float w=c.w-far(texture(tDepth,u).r); if(w>.0002&&w<.018){ shut+=1.-smoothstep(.003,.016,s); break; } } }
  sum*=1.-.78*smoothstep(0.,.55,shut*.25);
  sum=mix(vec4(0.,0.,0.,1.),sum,smoothstep(.04,.24,dot(n,-normalize(p))));   // a rim turned away would find only its own back, and draw a dark line
  float zp=texture(tPastDepth,uv).r; float keep=abs(far(zp)-c0(z))<.0025?uKeep:0.;
  vec4 past=texture(tPast,uv); if(uKeep<=.8) past=clamp(past,sum-vec4(.12,.12,.12,.22),sum+vec4(.12,.12,.12,.22));   // or what moves leaves a trail
  o=mix(sum,past,keep);
}
`.replace('c0(z)', 'far(z)');

export const soften = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tIn,tNormal,tDepth; uniform vec2 uRes; uniform float uWide; uniform mat4 uProj;
float far(float z){ return uProj[3][2]/(z*2.-1.+uProj[2][2]); }
void main(){ vec4 c=texture(tIn,uv); if(uWide<.05){ o=c; return; }
  vec3 n=texture(tNormal,uv).xyz; float z=far(texture(tDepth,uv).r), w=1.; vec4 s=c;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ if(x==0&&y==0) continue; vec2 u=uv+vec2(x,y)*uWide/uRes;
    float k=exp(-float(x*x+y*y)*.22)*pow(max(dot(n,texture(tNormal,u).xyz),0.),24.)*exp(-abs(z-far(texture(tDepth,u).r))*420.);
    s+=texture(tIn,u)*k; w+=k; }
  o=s/w; }
`;

// The far wall, already out of focus.
export const wall = /* glsl */`
varying vec2 vQ; uniform float uGain;
float box(vec2 p,vec2 c,vec2 h,float s){ vec2 d=smoothstep(h+s,h-s,abs(p-c)); return d.x*d.y; }
vec3 rgb(int h){ vec3 c=vec3(h>>16&255,h>>8&255,h&255)/255.; return pow(c,vec3(2.2)); }
void main(){ vec2 p=vQ;
  vec3 c=rgb(0x5c625c)*mix(.50,.20,smoothstep(-2.2,1.6,p.x));
  c=mix(c,rgb(0x57463a)*.36,smoothstep(-.30,-.52,p.y));
  vec2 q=p-vec2(.85,.12); q.x+=q.y*.35;
  c+=vec3(1.,.72,.42)*.20*(box(q,vec2(-.2,0.),vec2(.15,.34),.09)+box(q,vec2(.2,0.),vec2(.15,.34),.09));
  c=mix(c,rgb(0x3a2a20)*.35,box(p,vec2(-1.05,-.1),vec2(.30,.62),.10)*.75);
  c+=rgb(0x8fae9f)*.10*box(p,vec2(-1.05,.2),vec2(.10,.13),.08)+rgb(0xc89a4a)*.10*box(p,vec2(-.88,-.12),vec2(.07,.10),.07);
  gl_FragColor=vec4(c*uGain,1.); }
`;

export const develop = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tIn,tDepth; uniform vec2 uRes; uniform float uExposure,uFocus; uniform mat4 uProj;
float far(float z){ return uProj[3][2]/(z*2.-1.+uProj[2][2]); }
float coc(vec2 u){ float z=min(far(texture(tDepth,u).r),4.); return clamp(abs(1./uFocus-1./z)-.045,0.,.6)*uRes.y*.021; }
vec3 lens(){ vec2 e=1./uRes; float me=min(coc(uv),min(min(coc(uv+vec2(e.x,0.)),coc(uv-vec2(e.x,0.))),min(coc(uv+vec2(0.,e.y)),coc(uv-vec2(0.,e.y))))); vec3 s=texture(tIn,uv).rgb; if(me<.45) return s; float w=1., z0=far(texture(tDepth,uv).r); float R=uRes.y*.0125;
  for(int i=1;i<44;i++){ float r=sqrt(float(i)/44.)*R,a=float(i)*2.399963; vec2 q=vec2(cos(a),sin(a))/uRes, u=uv+q*r; float c=min(coc(u),coc(u+q*1.6)); if(far(texture(tDepth,u).r)>z0+.02) c=min(c,me); float k=smoothstep(r-1.,r+.5,c)/max(1.,c*c*.2); s+=min(texture(tIn,u).rgb,vec3(6.))*k; w+=k; } return s/w; }
vec3 film(vec3 v){ // AgX, as in three.js, with a little contrast and colour given back
  const mat3 A=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);
  const mat3 B=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
  const mat3 R=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956), S=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
  v=A*(R*v); v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
  vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  v=pow(max(v,0.),vec3(1.22)); v=mix(vec3(dot(v,vec3(.2126,.7152,.0722))),v,1.17);
  v=B*v; v=pow(max(v,0.),vec3(2.2)); return clamp(S*v,0.,1.); }
void main(){ vec3 c=lens()*uExposure; vec2 d=(uv-.5)*vec2(1.,.9); c*=1.-dot(d,d)*.7;
  c=film(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy,vec2(39.346,11.135)))*24634.6345)-1.;
  o=vec4(c+g*.011,1.); }
`;

// What moves is smeared along its path, as in a photo taken at a 120th of a second. First the fastest speed in each square of the
// picture, then every point gathers what passed over it: moving things spread over still ones, never the other way round.
export const tiles = /* glsl */`
precision highp float; out vec4 o; uniform sampler2D tSpeed; uniform vec2 uRes; uniform float uTile;
void main(){ ivec2 at=ivec2(gl_FragCoord.xy)*int(uTile), end=ivec2(uRes)-1; vec2 m=vec2(0.); for(int y=0;y<int(uTile);y+=3) for(int x=0;x<int(uTile);x+=3){ vec2 s=texelFetch(tSpeed,min(at+ivec2(x,y),end),0).xy*uRes; if(dot(s,s)>dot(m,m)) m=s; } o=vec4(m,0.,1.); }
`;
export const smear = /* glsl */`
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tIn,tSpeed,tDepth,tTiles; uniform vec2 uRes; uniform float uTile; uniform mat4 uProj;
float far(float z){ return uProj[3][2]/(z*2.-1.+uProj[2][2]); }
void main(){ vec3 mine=texture(tIn,uv).rgb; o=vec4(mine,1.); vec2 m=vec2(0.); ivec2 at=ivec2(gl_FragCoord.xy/uTile), end=textureSize(tTiles,0)-1;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 s=texelFetch(tTiles,clamp(at+ivec2(x,y),ivec2(0),end),0).xy; if(dot(s,s)>dot(m,m)) m=s; }
  float L=length(m); if(L<.8) return; m*=min(1.,uTile/L); L=min(L,uTile);
  float own=min(length(texture(tSpeed,uv).xy*uRes),uTile), z=far(texture(tDepth,uv).r), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 sum=vec3(0.);
  for(int i=0;i<TAPS;i++){ float s=(float(i)+j)/float(TAPS)-.5; vec2 u=clamp(uv+m*s/uRes,vec2(0.),vec2(1.)); float far1=far(texture(tDepth,u).r), other=min(length(texture(tSpeed,u).xy*uRes),uTile), way=abs(s)*L;
    float over=clamp(1.-(far1-z)/.006,0.,1.), k=max(over*clamp(other*.5+1.5-way,0.,1.),(1.-over)*clamp(own*.5+1.5-way,0.,1.)); sum+=mix(mine,min(texture(tIn,u).rgb,vec3(6.)),k); }
  o=vec4(sum/float(TAPS),1.); }
`;
