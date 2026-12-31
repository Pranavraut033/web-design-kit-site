// node rec.mjs <id> <wide|tall> [still] : one lossless-ish film of a demo, frames piped to ffmpeg
import {createRequire} from 'module';import os from 'os';import {spawn} from 'child_process';import fs from 'fs';
import {FILMS} from './hands.mjs';
const {chromium}=createRequire(os.homedir()+'/.cache/gdpr-audit/')('playwright');
const [id,shape,mode]=process.argv.slice(2), film=FILMS[id], plan=film[shape]??film, wide=shape==='wide';
const out=wide?[1200,750]:[640,800], view=plan.view??(wide?[1600,1000]:[960,1200]), crop=plan.crop??[0,0,...view];
const seconds=plan.seconds, lead=plan.lead??0.8;
const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu']});
const p=await b.newPage({viewport:{width:view[0],height:view[1]}});p.on('pageerror',e=>console.log('fault',e.message));
await p.addInitScript(()=>{
  const real={st:window.setTimeout.bind(window),ct:window.clearTimeout.bind(window)};let t=1000,n=1,manual=false;const q=new Map(),timers=new Map(),base=Date.now();
  performance.now=()=>t;Date.now=()=>base+t;
  Object.defineProperty(Event.prototype,'timeStamp',{get:()=>t});
  window.requestAnimationFrame=f=>{q.set(++n,f);return n};window.cancelAnimationFrame=i=>q.delete(i);
  window.setTimeout=(f,ms=0,...a)=>{if(!manual)return real.st(f,ms,...a);const i=1e9+(++n);timers.set(i,[t+ms,()=>f(...a)]);return i};
  window.clearTimeout=i=>timers.delete(i)||real.ct(i);
  const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,o){return get.call(this,k,/webgl/.test(k)?{...o,preserveDrawingBuffer:true}:o)};
  Element.prototype.setPointerCapture=()=>{};
  const tick=()=>{t+=1000/60;for(const [i,[at,f]] of [...timers])if(at<=t){timers.delete(i);f()}const now=[...q.values()];q.clear();for(const f of now)f(t)};
  const pump=()=>{if(manual)return;tick();real.st(pump,4)};real.st(pump,4);
  window.__film={tick,manual(){manual=true},wait:ms=>new Promise(r=>real.st(r,ms))};
});
const root=new URL('../../../demos',import.meta.url).pathname.replace(/\/$/,''),TYPE={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',webp:'image/webp'};
await p.route('**/scenes/**',r=>{let f=new URL(r.request().url()).pathname;if(f.endsWith('/demo'))f+='.html';if(!fs.existsSync(root+f))return r.fulfill({status:404});let body=fs.readFileSync(root+f);
  if(f.endsWith('demo.html'))body=body.toString().replace('</head>',()=>`<style>${film.css}${plan.css??''}</style></head>`);r.fulfill({contentType:TYPE[f.split('.').pop()]??'application/octet-stream',body})});
await p.goto(`http://localhost:4323/scenes/${id}/demo`);
await p.waitForSelector('html.ready, main.ready',{state:'attached',timeout:60000});
await p.evaluate(async s=>{await __film.wait(s);},(film.settle??6)*1000);
console.log(id,shape,'ready',await p.evaluate(()=>JSON.stringify(window.__scene?.stats?.()??{})));
await p.evaluate(({strokes,crop,out,before,r,fast,quiet})=>{
  __film.manual();if(before)(0,eval)(before);
  const c=document.querySelector('main canvas'),to=document.createElement('canvas');[to.width,to.height]=out;const g=to.getContext('2d');g.imageSmoothingQuality='high';const all=document.createElement('canvas');all.width=c.width;all.height=c.height;const sum=all.getContext('2d');let seen=0;
  const spots=strokes.filter(s=>s.path),W=innerWidth,H=innerHeight;let live=null,step=0;
  const smooth=k=>k*k*(3-2*k);
  const at=(s,k)=>{const n=s.path.length-1;if(!n)return s.path[0];const e=(s.ease==='line'?k:smooth(k))*n,i=Math.min(n-1,Math.floor(e)),u=e-i,P=j=>s.path[Math.max(0,Math.min(n,j))];const [a,b,d,f]=[P(i-1),P(i),P(i+1),P(i+2)];return [0,1].map(m=>.5*(2*b[m]+(d[m]-a[m])*u+(2*a[m]-5*b[m]+4*d[m]-f[m])*u*u+(3*b[m]-a[m]-3*d[m]+f[m])*u**3))};
  const fire=(type,[x,y],down,El=PointerEvent)=>{const o={bubbles:true,cancelable:true,composed:true,clientX:x*W,clientY:y*H,pointerId:1,pointerType:'mouse',isPrimary:true,button:type==='pointermove'?-1:0,buttons:down?1:0};(document.querySelector('#stage[role=slider]')??c).dispatchEvent(new El(type,o))};
  const done=new Set;let mark=null;
  window.__film.step=()=>{const s=step++/60;
    for(const a of strokes)if(a.run&&!done.has(a)&&s>=a.t){done.add(a);(0,eval)(a.run)}
    for(const a of spots){const [t0,t1]=a.t;if(s>=t0&&!done.has(a)){const k=Math.min(1,(s-t0)/Math.max(.001,t1-t0)),xy=at(a,k);
      if(live!==a){live=a;fire('pointermove',xy,false);if(!a.hover)fire('pointerdown',xy,true)}else fire('pointermove',xy,!a.hover);
      if(k>=1){done.add(a);live=null;if(!a.hover)fire('pointerup',xy,false);if(a.tap)fire('click',xy,false,MouseEvent);else fire('pointerleave',xy,false)}}}
    let n=1;for(const [f,g,m] of fast)if(s>=f&&s<g)n=m;for(let i=0;i<n;i++){__film.tick();if(quiet)continue;sum.globalAlpha=1/++seen;sum.drawImage(c,0,0)}
    mark=null;for(const a of spots){const [t0,t1]=a.t,v=Math.min(1,Math.max(0,(s-t0+.25)/.2),Math.max(0,(t1+(a.tap?.35:.25)-s)/.25));if(v>0&&(!mark||v>mark.v))mark={v,xy:at(a,Math.min(1,Math.max(0,(s-t0)/Math.max(.001,t1-t0)))),press:s>=t0&&s<=t1+.08&&!a.hover}}
  };
  window.__film.shot=async()=>{const n1=seen<=2,kx=c.width/W,ky=c.height/H;g.drawImage(n1?c:all,crop[0]*kx,crop[1]*ky,crop[2]*kx,crop[3]*ky,0,0,...out);
    if(mark){const x=(mark.xy[0]*W-crop[0])/crop[2]*out[0],y=(mark.xy[1]*H-crop[1])/crop[3]*out[1],R=(mark.press?.8:1)*r;g.save();g.globalAlpha=mark.v;g.beginPath();g.arc(x,y,R,0,7);g.fillStyle=mark.press?'rgb(255 255 255/.5)':'rgb(255 255 255/.28)';g.shadowColor='rgb(0 0 0/.45)';g.shadowBlur=10;g.fill();g.shadowBlur=0;g.lineWidth=2;g.strokeStyle='rgb(255 255 255/.9)';g.stroke();g.restore()}
    const blob=await new Promise(f=>to.toBlob(f,'image/png'));const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  window.__film.two=async()=>{seen=0;__film.step();__film.step();return __film.shot()};
},{strokes:(plan.strokes??[]).map(s=>({...s,t:Array.isArray(s.t)?s.t.map(x=>x+lead):s.t+lead})),crop,out,before:plan.before??film.before,quiet:mode==='probe',fast:(plan.fast??[]).map(([a,b,n])=>[a+lead,b+lead,n]),r:wide?21:19});
if(mode==='still'){for(let i=0;i<30;i++)await p.evaluate(()=>__film.two().then(()=>0));fs.writeFileSync(`${id}-${shape}.png`,Buffer.from(await p.evaluate(()=>__film.two()),'base64'));await b.close();process.exit()}
const state=()=>p.evaluate(()=>{const x=__scene.stats(),w=__scene.w;return w?`u ${w.u.toFixed(3)} hand ${w.hand} yaw ${w.yaw.toFixed(3)} ${w.chosen}`:`walkers ${(x.walkers/x.count).toFixed(4)} air ${x.air} done ${x.done}`});
if(mode==='probe'){for(let i=0;i<(seconds+lead)*30;i++){await p.evaluate(()=>{__film.step();__film.step()});if(i%6===0)console.log((i/30-lead).toFixed(1),await state())}await b.close();process.exit()}
const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','png','-i','-','-c:v','libx264','-preset','veryfast','-crf','3','-pix_fmt','yuv444p',`${id}-${shape}.raw.mkv`],{stdio:['pipe','inherit','inherit']});
const N=Math.round((seconds+lead)*30);
for(let i=0;i<N;i++){const s=Buffer.from(await p.evaluate(()=>__film.two()),'base64');if(!ff.stdin.write(s))await new Promise(r=>ff.stdin.once('drain',r));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));
console.log(id,shape,N,'frames',mode==='still'?'':await state().catch(()=>''));await b.close();
