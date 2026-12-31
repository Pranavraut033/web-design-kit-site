// What the hand does in each film of the large effects: when, and along which path (shares of the picture).
const click=id=>`document.querySelector('#${id}').click()`;
const sand=path=>[{t:[.3,1.15],path},{t:[1.4,1.45],tap:1,path:[[.5,.62],[.5,.62]]},{t:1.8,run:click('next')},{t:5.1,run:click('next')}];
const fast=[[1.9,2.1,2],[2.1,4.6,5],[4.6,5.2,2],[5.2,5.4,3],[5.4,8.2,5]];
const off='{position:fixed!important;left:-9000px!important;top:9000px!important;width:200px}';
const glaze=i=>`document.querySelectorAll('[name=glaze]')[${i}].click()`, home=`document.querySelector('#stage').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}))`;
export const FILMS={
 'dust-in-light':{css:`header${off}`,settle:20,
  wide:{seconds:8,strokes:[{t:[.25,.3],tap:1,path:[[.63,.79],[.63,.79]]},{t:[2,3.4],hover:1,path:[[.85,.4],[.62,.55],[.45,.35],[.3,.5]]},{t:[4.4,5.8],hover:1,path:[[.3,.3],[.5,.5],[.66,.3],[.84,.55]]}]},
  tall:{seconds:8,strokes:[{t:[.25,.3],tap:1,path:[[.69,.635],[.69,.635]]},{t:[2,3.4],hover:1,path:[[.92,.38],[.68,.48],[.5,.3],[.34,.42]]},{t:[4.4,5.8],hover:1,path:[[.34,.25],[.52,.42],[.7,.25],[.88,.45]]}]}},
 'turn-the-object':{css:`.words,.controls{transform:translateY(5000px)!important}`,settle:3,
  wide:{seconds:8,view:[1880,1000],crop:[280,0,1600,1000],strokes:[{t:[.15,.7],ease:'line',path:[[.47,.56],[.76,.56]]},{t:1.7,run:glaze(1)},{t:[3.1,3.6],ease:'line',path:[[.47,.56],[.76,.56]]},{t:4.2,run:glaze(2)},{t:6.1,run:home},{t:6.3,run:glaze(0)}]},
  tall:{seconds:8,strokes:[{t:[.15,.7],ease:'line',path:[[.22,.5],[.78,.5]]},{t:1.7,run:glaze(1)},{t:[3.1,3.6],ease:'line',path:[[.22,.5],[.78,.5]]},{t:4.2,run:glaze(2)},{t:6.1,run:home},{t:6.3,run:glaze(0)}]}},
 'fall-and-pile':{css:`.words,.bar{visibility:hidden!important}`,settle:9,
  wide:{seconds:8,strokes:[{t:.05,run:`document.querySelector('#tip').click()`},{t:[2.1,3.4],ease:'line',path:[[.69,.77],[.62,.7],[.28,.5],[.68,.42],[.28,.58]]},{t:4.1,run:`document.querySelector('#tip').click()`},{t:[5.6,6.2],ease:'line',path:[[.5,.5],[.52,.44],[.86,.42]]}]},
  tall:{seconds:8,strokes:[{t:.05,run:`document.querySelector('#tip').click()`},{t:[2.1,3.4],ease:'line',path:[[.54,.73],[.5,.7],[.28,.48],[.74,.44],[.28,.56]]},{t:4.1,run:`document.querySelector('#tip').click()`},{t:[5.6,6.2],ease:'line',path:[[.5,.5],[.52,.46],[.85,.42]]}]}},
 'hang-and-swing':{css:`header${off}`,settle:9,
  wide:{seconds:8.5,strokes:[{t:[.2,1.5],hover:1,ease:'line',path:[[.08,.4],[.35,.46],[.6,.44],[.9,.3]]},{t:[3.2,4.4],path:[[.355,.5],[.22,.46],[.2,.45]]}]},
  tall:{seconds:8.5,strokes:[{t:[.2,1.5],hover:1,ease:'line',path:[[.02,.42],[.4,.48],[.7,.48],[.99,.46]]},{t:[3.2,4.4],path:[[.44,.53],[.24,.48],[.2,.47]]}]}},
 'touch-the-water':{css:`header${off}`,settle:26,
  wide:{seconds:8,crop:[160,110,1280,800],strokes:[{t:[.2,.3],path:[[.36,.62],[.36,.62]]},{t:[1.3,1.4],path:[[.63,.57],[.63,.57]]},{t:[2.7,4.3],path:[[.24,.7],[.42,.53],[.6,.66],[.78,.6]]}]},
  tall:{seconds:8,crop:[90,170,800,1000],strokes:[{t:[.2,.3],path:[[.48,.6],[.48,.6]]},{t:[1.3,1.4],path:[[.62,.5],[.62,.5]]},{t:[2.7,4.3],path:[[.34,.68],[.62,.62],[.42,.52],[.66,.44]]}]}},
 'sun-on-the-wall':{css:`header{display:none!important}`,settle:6,
  wide:{seconds:8,strokes:[{t:[.1,7.4],path:[[.5,.5],[.96,.5],[.1,.5],[.5,.5]]}]},
  tall:{seconds:8,strokes:[{t:[.1,7.4],path:[[.5,.5],[.96,.5],[.1,.5],[.5,.5]]}]}},
 'picture-of-grains':{css:`header,#hand{visibility:hidden!important}.place{inset:var(--gap)!important}`,settle:8,
  wide:{seconds:9,fast,strokes:sand([[.32,.5],[.45,.35],[.58,.5],[.7,.38]])},
  tall:{seconds:9,fast,strokes:sand([[.24,.5],[.42,.36],[.6,.5],[.78,.38]])}},
 'comes-apart':{css:`.words,.part{visibility:hidden!important}main::after{display:none!important}`,before:`__scene.show(0)`,settle:4,
  wide:{seconds:8.6,view:[1840,1000],crop:[245,0,1600,1000],strokes:[{t:[.3,1.15],path:[[.52,.5],[.92,.5]]},{t:[1.4,2.4],path:[[.45,.42],[.92,.42]]},{t:[3.4,3.45],tap:1,path:[[.56,.25],[.56,.25]]},{t:[5,6],path:[[.59,.27],[.17,.27]]},{t:[6.3,7.3],path:[[.85,.45],[.2,.45]]}]},
  tall:{seconds:8.6,crop:[64,0,832,1040],strokes:[{t:[.3,1.15],path:[[.3,.5],[.9,.5]]},{t:[1.4,2.4],path:[[.1,.42],[.9,.42]]},{t:[3.4,3.45],tap:1,path:[[.5,.25],[.5,.25]]},{t:[5,6],path:[[.582,.26],[.08,.27]]},{t:[6.3,7.3],path:[[.915,.45],[.085,.45]]}]}},
};
