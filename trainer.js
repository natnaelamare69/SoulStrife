
const $=id=>document.getElementById(id),canvas=$('view'),c=canvas.getContext('2d'),arena=$('arena'),modal=$('modal')
const modes=['Grid Shot','Headshot','Smooth tracking','Strafe tracking'],tips=['Click the targets as quickly and accurately as you can.','Flick between small targets at head height.','Keep your crosshair on the moving target. No clicks needed.','Follow the target through sudden direction changes. No clicks needed.']
let data=JSON.parse(localStorage.vectorAim||'{"custom":[],"runs":[],"sens":0.35,"cross":"#ffffff"}')
// Keep the existing storage key so upgrading the trainer retains local history.
data.finder??={}
let sampler=null,analysisRun=null
const pauseMenu=$('pauseMenu')
let tickFrame,pausedAt,pausedTime=0,runProfile,mixedSetup=false,ready=false
function persist(){localStorage.vectorAim=JSON.stringify(data)}
const targetPresets={Lime:'#bcff47',Red:'#ff414c',Orange:'#ff952b',Yellow:'#ffed00',Cyan:'#00eeff',Purple:'#aa66ff',Pink:'#ff42aa',White:'#ffffff'}
function targetStyle(color,solid){
 const rgb=color.slice(1).match(/../g).map(hex=>parseInt(hex,16))
 const mix=(end,amount)=>'rgb('+rgb.map(n=>Math.round(n+(end-n)*amount)).join(',')+')'
 return {color,solid,highlight:mix(255,.48),edge:mix(0,.32)}
}
let targetLook=targetStyle(data.targetColor||targetPresets.Lime,!!data.solidTargets)
document.documentElement.style.setProperty('--target',targetLook.color)
function paintTarget(ctx,x,y,r,look){
 if(look.solid)ctx.fillStyle=look.color
 else{
  const g=ctx.createRadialGradient(x-r*.32,y-r*.42,0,x,y,r)
  g.addColorStop(0,look.highlight)
  g.addColorStop(.55,look.color)
  g.addColorStop(1,look.edge)
  ctx.fillStyle=g
  ctx.shadowBlur=18*(ctx===c?pixelsPerUnit:1)
  ctx.shadowColor=look.color+'44'
 }
 ctx.beginPath()
 ctx.arc(x,y,r,0,Math.PI*2)
 ctx.fill()
 ctx.shadowBlur=0
}
let tasks=[['Grid Shot',0,60,2.1,3],['Headshot Flick',1,60,.85,1],['Smooth Track',2,45,1.5,24],['Strafe Track',3,45,1.1,36]].map(([name,m,d,r,v],id)=>({name,m,d,r,v,id})).concat(data.custom)
const drills=[
['Floatshot',6,1.15,13,'Click six horizontally moving targets as they bounce off the edges.'],
['Angleshot',4,1,14,'Click targets moving diagonally and changing direction.'],
['Adjustshot',2,1,22,'React to short, unpredictable strafes.'],
['Miniphase',4,1.15,0,'Adapt to four phases of changing spacing and size.'],
['DotTS',4,.78,0,'Switch between widely spaced dots. Click each one.'],
['Fourshot Adaptive',4,1.25,0,'Targets shrink on hits and grow on misses.'],
['1w1t',1,1,13,'Find one moving target at a different depth each time.'],
['Widereflex',1,1,0,'Flick to alternating sides before the target expires.'],
['Microshot',2,.76,7,'Click two small, smoothly strafing targets.'],
['Angleshot Micro',2,.7,9,'Correct for close diagonal movement.'],
['Skyclick Multi',6,.78,14,'Pick out individual targets in a group of strafing targets.'],
['Angelic Click',3,.82,0,'Click three dots at varying apparent depths.'],
['MiniTS',2,.78,11,'Switch between moving targets. Hit each twice.'],
['Micro 2 Sphere',2,.63,0,'Make precise corrections between two small dots.'],
['Peekshot',1,.94,20,'Click the target before it retreats behind cover.'],
['Micropace',1,.68,0,'Make quick corrections before each dot expires.'],
['Microcluster',5,.67,0,'Clear each group of five to reveal the next cluster.'],
['Controlstrafes',1,1,25,'Track short strafes and sudden stops. No clicks needed.'],
['Peektrack',1,1.2,24,'Follow long strafes with varying speed and size.'],
['Angle Track',1,.75,0,'Counter the camera drift to hold a stationary dot. It relocates every 10 seconds.'],
['Adjust Track',1,1,19,'Predict the strafing target through brief disappearances.']
].map(([name,n,r,v,tip],k)=>({name,n,r,v,tip,k,m:k>=17?3:1,id:'b'+k,d:60}))

tasks.push(...drills)
const coreTasks=[...tasks.slice(0,4),reactionTask]
data.hiddenCore??=[]
data.times??={};data.enabled??=drills.map(a=>a.id)
let seconds,phase,side,center,scale,lockedOn=false,raw=true
function addTarget(i=-1){
 let k=t.k,x,y,range=[9,16,22,12][phase],tries=0
 do{
 x=rand(-20,20);y=rand(-7,7)
 if(k===3){x=rand(-range,range);y*=phase===1?.25:1}
 if(k===4)x=Math.sign(x)*rand(9,25)
 if(k===7)x=side*rand(12,24)
 if(k>=8&&k<=15){x*=k===10?.6:.32;y*=.4}
 if(k===14){x=side*14;y=0}
 if(k===16){x=center+rand(-4,4);y=rand(-3,3)}
 if(k>=17&&k!==19){x=-9;y=0}
 }while(++tries<80&&targets.some(p=>Math.hypot(x-p.x,y-p.y)<t.r*2.6))
 let p={x,y,dx:k===14?-side*rand(15,28):t.v*(Math.random()<.5?-1:1),dy:[1,9].includes(k)?rand(5,10):0,turn:elapsed+rand(.2,.8),born:elapsed,hp:k===12?2:1,r:[6,7,11].includes(k)?t.r*rand(.7,1.35):t.r}
 side*=-1
 if(i<0)targets.push(p);else targets[i]=p
}
function fill(){targets=[];center=rand(-16,16);for(let i=0;i<t.n;i++)addTarget()}
function motion(dt){
 let k=t.k
 if(k===3&&phase!==Math.floor(4*elapsed/seconds)%4){phase=Math.floor(4*elapsed/seconds)%4;scale=[1,.75,1.3,.65][phase];fill()}
 if(k===19){yaw+=dt*3*Math.cos(elapsed*1.4);pitch+=dt*1.4*Math.sin(elapsed*2);if(elapsed-targets[0].born>=10)addTarget(0);return}
 targets.forEach((p,i)=>{
 let edge=k===9?7:k===8||k===12?10:k===10?14:23
 if(k===20)p.hidden=elapsed%1.65>1.32
 if([1,2,9,10,17,20].includes(k)&&elapsed>p.turn){
 p.dx=(Math.random()<.5?-1:1)*t.v*rand(.65,1.25);p.turn=elapsed+rand(.18,.7)
 if(k===17)p.pause=elapsed+rand(.03,.14)
 if(k===1||k===9)p.dy*=-1
 }
 if(elapsed<p.pause)return
 p.x+=p.dx*dt;p.y+=p.dy*dt
 if(Math.abs(p.y)>7)p.dy=-Math.sign(p.y)*Math.abs(p.dy)
 if(Math.abs(p.x)>edge&&p.x*p.dx>0){p.dx*=-1;if(k===18){p.dx=-Math.sign(p.x)*rand(15,38);p.r=rand(.75,1.55)}}
 let age=elapsed-p.born
 if(k===14&&age>.43&&p.dx*p.x<0)p.dx*=-1
 if((k===14&&age>.86)||(k===7&&age>1.3)||(k===15&&age>.85)){shots++;addTarget(i)}
 })
}
let t,targets=[],yaw,pitch,W,H,F,live=false,elapsed,hits,shots,onTime,last,next,dir,flash,requesting=false
const rad=Math.PI/180,rand=(a,b)=>a+Math.random()*(b-a)
const paths={
 pause:'M7 4h3v16H7zM15 4h3v16h-3z',
 exit:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 pulse:'M2 12h5l3-9 4 18 3-9h5',
 game:'M7 6h10q3 0 4 6l1 6q-1 4-5 0l-2-2H9l-2 2q-4 4-5 0l1-6q1-6 4-6zM6 11h4M8 9v4M15 12h.1M18 10h.1',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 cross:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M1 12h6m10 0h6M12 1v6m0 10v6M12 12h.1',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',
 gear:'M10 2h4l.6 2.5 2 .9 2.3-1.1 2.7 3-1.4 2.3.5 1.6L23 12l-.5 3.6-2.7.6-1.1 1.6.6 2.3-3.4 1.8-1.7-1.9H10l-1.6 1.9L5 20l.6-2.4-1.2-1.5-2.5-.6L1.4 12l2.5-1 .5-2L3 7l2.6-2.8 2.1 1.1 2-1zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 star:'M12 2l3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-5 7-1z',
 plus:'M12 4v16M4 12h16',edit:'m4 15 12-12 5 5-12 12-6 1zM14 5l5 5',
 timer:'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 4V2m0 12 3-4m3-2 2-2',
 play:'M5 3v18l15-9z',down:'m6 9 6 6 6-6',
 expand:'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
 shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
 grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v3',
 arrow:'M4 12h16m-6-6 6 6-6 6',x:'M6 6l12 12M18 6 6 18',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-4 0h8',
 chart:'M4 20v-6m5 6V9m5 11v-8m5 8V4',
 bull:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 pointer:'M4 3l17 7-8 3-3 8zM13 13l7 7'
}
function icon(name){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
data.favorites??=[]
let filter='all'
function diagram(a){
 const tracking=a.m>1
 const tone=tracking?'#68d9ef':a.k===undefined?'#c1fc67':a.k<3?'#ffb96b':a.k<8?'#c9a2ff':'#ff8eb1'
 const index=a.k===undefined?a.m:a.k+4
 const drawings=[
  ['',12,28,25,13,38,28],['M8 21H42',12,21,38,21],['M5 28Q14 6 25 21T45 14',36,27],['M6 14H43l-4-4m4 4-4 4M44 29H7l4 4m-4-4 4-4',18,14,32,29],
  ['M4 15H43M4 28H43',10,15,25,15,40,15,10,28,25,28,40,28],['M6 31 20 10 32 30 45 10',14,19,38,21],['M6 29 20 16H44',12,23,35,16],
  ['M6 33 14 9 23 31 32 17 44 26',14,9,23,31,32,17,44,26],
  ['',7,12,42,12,7,31,42,31],['',12,12,34,13,20,27,40,28],['M6 21H44',25,21],['M6 31 44 12',8,30,42,13],
  ['M5 16h39M5 27h39',19,16,32,27],['M11 33 37 7',18,26,30,14],['',10,18,19,10,31,11,41,19,17,29,32,29],
  ['',10,26,24,17,40,23],['M5 16H37l-4-4M45 28H13l4 4',17,16,33,28],['',19,21,31,21],['M10 7V36M40 7V36M12 21h21',21,21],
  ['M13 27 36 14',30,18],['',18,15,32,15,25,21,18,28,32,28],['M6 21H44m-6-6 6 6-6 6',15,21],['M9 8V36M41 8V36M9 21H41',30,21],['M8 32 40 10',30,17],['M6 21H16m6 0h6m6 0h10',14,21,37,21]
 ]
 const [line,...pts]=drawings[index]
 let svg='<svg aria-hidden="true" viewBox="0 0 50 43" fill="'+tone+'"><path d="'+line+'" fill="none" stroke="'+tone+'" stroke-width="1.5" stroke-dasharray="3 2" opacity=".75"/>'
 for(let i=0;i<pts.length;i+=2)svg+='<circle cx="'+pts[i]+'" cy="'+pts[i+1]+'" r="'+(index<4?4.2:pts.length>6?2.65:3.7)+'"/>'
 return svg+'</svg>'
}
function category(a){return a===reactionTask?'Reaction':a.m<2?'Clicking':'Tracking'}
function available(a){
 if(coreTasks.includes(a))return !data.hiddenCore.includes(a.id)
 return a.k!==undefined?data.enabled.includes(a.id):data.custom.includes(a)
}
function selectAvailable(){
 const next=t&&available(t)?t:[...coreTasks,...data.custom,...drills].find(available)
 if(next){
  select(next===reactionTask?'reaction':tasks.indexOf(next))
 }else{
  t=tasks[0]
  seconds=t.d
  $('noTasks').hidden=false
  renderLibrary()
 }
}
function renderLibrary(){
 const term=$('search').value.trim().toLowerCase()
 const groups=['custom','cards','bench']
 for(const id of groups)$(id).replaceChildren()
 for(const b of $('filters').children)b.setAttribute('aria-pressed',b.dataset.type===filter)
 let count=0
 const libraryTasks=[...tasks,reactionTask]
 libraryTasks.forEach((a,i)=>{
  const favorite=data.favorites.includes(a.id)
  if(!available(a))return
  if(filter==='star'&&!favorite||filter==='click'&&a.m>=2||filter==='track'&&a.m<2)return
  if(!a.name.toLowerCase().includes(term))return
  count++
  const row=document.createElement('div')
  row.className='task'+(a===t?' chosen':'')
  const test=a===reactionTask
  const length=test?'5 trials':(data.times[a.id]||a.d)+'s'
  row.innerHTML='<button class="card">'+(test?reactionTask.symbol:diagram(a))+'<div><strong></strong><small>'+category(a)+' &nbsp;·&nbsp; '+length+'</small></div></button><button class="star">'+icon('star')+'</button>'
  const [card,star]=row.children
  card.querySelector('strong').textContent=a.name
  card.title=a.name
  card.setAttribute('aria-pressed',a===t)
  card.onclick=()=>{
   select(test?'reaction':i)
   if(innerWidth<=740)window.scrollTo(0,0)
  }
  star.setAttribute('aria-pressed',favorite)
  star.title=(favorite?'Unfavorite ':'Favorite ')+a.name
  star.setAttribute('aria-label',star.title)
  star.onclick=()=>{
   data.favorites=favorite?data.favorites.filter(id=>id!==a.id):[...data.favorites,a.id]
   persist()
   renderLibrary()
  }
  $(a.k!==undefined?'bench':i<4||test?'cards':'custom').append(row)
 })
 for(const id of groups)$(id).parentNode.hidden=!$(id).childElementCount
 $('count').textContent=count
 $('empty').hidden=count>0||!$('noTasks').hidden
 $('empty').firstChild.textContent=filter==='star'&&!term?'Star a task to keep it here.':'No matching tasks.'
}
function setFilter(type){
 filter=type
 $('list').scrollTop=0
 renderLibrary()
}
function clearFilters(){
 $('search').value=''
 setFilter('all')
}
for(const b of $('filters').children)b.onclick=()=>setFilter(b.dataset.type)
$('search').oninput=()=>setFilter(filter)
$('clear').onclick=clearFilters
function select(i){
 $('noTasks').hidden=true
 const test=i==='reaction'
 t=test?reactionTask:tasks[i]
 reaction.setup(test)
 $('title').textContent=t.name
 $('desc').textContent=t.tip||tips[t.m]
 $('edit').hidden=test||i<4||t.k!==undefined
 $('deleteTask').title=$('edit').hidden?'Remove task from library':'Delete task'
 $('deleteTask').setAttribute('aria-label',$('deleteTask').title)
 seconds=data.times[t.id]||t.d
 $('durationBtn').querySelector('span').textContent=seconds+'s'
 $('tag').innerHTML=icon(test?'timer':t.m<2?'pointer':'cross')+category(t)
 renderLibrary()
 reset()
 draw()
}
function refreshBar(){
 const report=AimFinder.read(data.finder,aimProfile())
 $('finder').classList.toggle('suggestion',report.proposed!==data.sens)
 $('finder').title=report.proposed!==data.sens?'Try '+report.proposed.toFixed(3):'Sensitivity finder'
 $('quickCross').querySelector('span').textContent=data.profiles[data.active].name
 $('quickSens').querySelector('span').textContent=data.sens+' sens'
 $('environment').querySelector('span').textContent='Dark grid'
}
function currentRuns(){
 if(t===reactionTask)return data.runs.filter(r=>r.id===reactionTask.id)
 return data.runs.filter(r=>r.id===t.id&&(r.seconds||t.d)===seconds)
}
function updateStats(){
 const results=currentRuns()
 if(t===reactionTask)return reaction.stats(results)
 const valid=results.map(r=>parseFloat(r.acc)).filter(Number.isFinite)
 $('best').textContent=results.length?Math.max(...results.map(r=>r.score)).toLocaleString():'—'
 $('lastScore').textContent=results[0]?.score.toLocaleString()??'—'
 $('average').textContent=valid.length?Math.round(valid.reduce((a,b)=>a+b,0)/valid.length)+'%':'—'
 $('runs').textContent=results.length
}

function spawn(index=-1){
 let x,y;do{x=t.m?rand(-21,21):Math.floor(rand(-2,3))*9;y=t.m?0:Math.floor(rand(-1,2))*8}while(targets.some(p=>Math.hypot(x-p.x,y-p.y)<7))
 let p={x,y};if(index<0)targets.push(p);else targets[index]=p
}
function reset(){
 yaw=pitch=elapsed=hits=shots=onTime=flash=0;dir=1;next=.5;targets=[]
 if(t===reactionTask){updateStats();return}
 phase=0;side=scale=1;lockedOn=false
 if(t.k!==undefined)fill()
 else if(!t.m){
  const rows=!live&&t.v===3?[5,-8,5]:[0,-8,0,8,-8]
  for(let i=0;i<t.v;i++)targets.push({x:[-9,0,9,-18,18][i],y:rows[i]})
 }
 else targets=[{x:-10,y:0}]
 updateStats();stats()
}
function stats(){
 let s=t.m<2?hits*100:Math.round(onTime*100),a=t.m<2?(shots?hits/shots:null):(elapsed?onTime/elapsed:null)
 let time=Math.ceil(seconds-elapsed),clock=Math.floor(time/60)+':'+String(time%60).padStart(2,'0'),acc=a===null?'—':Math.round(a*100)+'%'
 if($('time').textContent!==clock)$('time').textContent=clock
 if($('score').textContent!==String(s))$('score').textContent=s
 if($('accuracy').textContent!==acc)$('accuracy').textContent=acc
 return {score:s,acc}
}
let projectedRange=false,pixelsPerUnit=1
function size(){
 projectedRange=arena.matches('.live,.expanded')&&t!==reactionTask
 const view=RangeView.layout(projectedRange?data.resolution:null,arena.clientWidth,arena.clientHeight,projectedRange?window.devicePixelRatio:1)
 W=view.width
 H=view.height
 if(canvas.width!==W)canvas.width=W
 if(canvas.height!==H)canvas.height=H
 F=projectedRange?RangeView.focalLength(W):Math.min(W*.95,H*1.8)
 pixelsPerUnit=view.pixelsPerUnit
 $('activeResolution').textContent=W+' × '+H
 if(t)draw()
}
new ResizeObserver(size).observe(arena)
window.addEventListener('resize',size)

function project(p){
 let x=(p.x-yaw)*rad,y=p.y*rad,b=pitch*rad,z=Math.cos(x)*Math.cos(y)*Math.cos(b)+Math.sin(y)*Math.sin(b)
 return {x:F*Math.sin(x)*Math.cos(y)/z,y:F*(Math.sin(y)*Math.cos(b)-Math.cos(y)*Math.cos(x)*Math.sin(b))/z,r:F*Math.tan((p.r||t.r)*scale*rad)/z}
}
function over(){return targets.findIndex(p=>{let q=project(p);return !p.hidden&&Math.hypot(q.x,q.y)<=q.r})}
function draw(){
 paintGrid(c,W,H,yaw*rad*F,pitch*rad*F)
 if(t===reactionTask)return
 c.save();c.translate(W/2,H/2)
 for(let p of targets){
 if(p.hidden)continue
 let {x,y,r}=project(p)
 paintTarget(c,x,y,r,targetLook)
 }
 c.restore()
 paintCross(c,W/2,H/2,data.profiles[data.active],pixelsPerUnit)
 if(live)analysisRun?.display(ready?null:performance.now()-pausedTime,yaw,pitch,targets)
}
function startClock(){
 ready=false
 $('startCue').hidden=true
 cancelAnimationFrame(tickFrame)
 last=performance.now()
 tickFrame=requestAnimationFrame(tick)
}
function tick(now){
 if(!live)return
 if(ready){
  tickFrame=null
  draw()
  return
 }
 let dt=Math.min(seconds-elapsed,Math.max(0,(now-last)/1000));last=now;elapsed+=dt
 const wasOn=t.m>1&&over()>=0; if(t.k!==undefined)motion(dt);else if(t.m>1){
 let p=targets[0]
 if(t.m===2){let phase=elapsed*t.v/19-.554;p.x=19*Math.sin(phase);p.y=4*Math.sin(phase*2+1.108)}
 else{if(elapsed>=next||Math.abs(p.x)>=22){dir=Math.abs(p.x)>=22?-Math.sign(p.x):-dir;next=elapsed+rand(.22,.85)}p.x+=dir*t.v*dt}
 }
 if(t.m>1){let on=wasOn;if(on){onTime+=dt;if(!lockedOn)play('hit')}lockedOn=on
 }
 sampler?.frame(performance.now(),yaw,pitch,targets)
 if(t.m>1)analysisRun?.track(elapsed,dt,targets[0],wasOn,over()>=0)
 draw()
 const result=stats()
 if(elapsed>=seconds){finishRun(result);return}
 tickFrame=requestAnimationFrame(tick)
}
function rememberRun(run,points=[]){
 run.at=Date.now()
 run.key=run.at+'-'+Math.random().toString(36).slice(2)
 data.runs.unshift(run)
 const expired=data.runs.length>500?data.runs.pop():null
 let saved=true
 try{persist()}catch{saved=false}
 ShotArchive.save(run.key,points,saved?expired?.key:null,saved)
 return saved
}
function finishRun({score,acc}){
 const prior=currentRuns()
 const record=prior.length&&score>Math.max(...prior.map(r=>r.score))
 const detail=t.m<2?hits+' hits · '+shots+' attempts':onTime.toFixed(1)+'s on target'
 const name=t.name+' · '+seconds+'s'
 play('finish')
 const measurement=sampler&&AimFinder.complete(data.finder,sampler,seconds)
 if(sampler)data.lastRaw=raw
 const report=analysisRun.finish()
 const setup=mixedSetup?{mixed:true}:runProfile
 const run={score,acc,id:t.id,seconds,name,date:new Date().toLocaleString(),...setup,metrics:report.summary}
 const saved=rememberRun(run,report.points)
 stop()
 refreshBar()
 popup(record?'New personal best':'Task complete',detail,'Play again',begin)
 $('fields').innerHTML='<div id="resultName"></div><div class="stats results"><div><span>Score</span><b>'+score.toLocaleString()+'</b></div><div><span>Accuracy</span><b>'+acc+'</b></div><div><span>Best</span><b>'+$('best').textContent+'</b></div></div>'
 $('resultName').textContent=name
 Dashboard.recap(run,saved)
 if(mixedSetup)$('note').textContent=detail+' · Mixed settings. Excluded from sensitivity comparisons and recommendations.'
 if(measurement)showMeasurement(measurement)
}
function stop(){
 live=false
 ready=false
 $('startCue').hidden=true
 cancelAnimationFrame(tickFrame)
 sampler=null
 analysisRun=null
 if(document.pointerLockElement===arena)document.exitPointerLock()
 arena.classList.remove('live')
 $('hud').hidden=true
 reset()
 size()
}
function pauseTask(){
 if(pauseMenu.open||(!live&&!reaction.active))return
 if(reaction.active){
  reaction.pause()
  $('pauseStatus').textContent=$('trialCount').textContent
 }else{
  live=false
  pausedAt=performance.now()
  cancelAnimationFrame(tickFrame)
  tickFrame=null
  sampler?.clear()
  if(document.pointerLockElement===arena)document.exitPointerLock()
  if(!ready)stats()
  $('pauseStatus').textContent=ready?'Ready to start':$('time').textContent+' left · '+$('score').textContent+' pts'
 }
 $('pauseTaskName').textContent=t.name
 $('resumeNote').hidden=true
 pauseMenu.showModal()
 pauseMenu.scrollTop=0
}
// Escape can both release pointer lock and trigger the browser's dialog cancel action.
pauseMenu.oncancel=e=>e.preventDefault()
$('pauseSettings').onclick=()=>$('settings').click()
$('pauseCrosshair').onclick=()=>$('crossBtn').click()
$('pauseAnalytics').onclick=()=>$('reviewTask').click()
$('exitTask').onclick=()=>{
 pauseMenu.close()
 if(reaction.active)reaction.exit()
 else stop()
}
$('resumeTask').onclick=()=>{
 if(reaction.active){
  pauseMenu.close()
  reaction.resume()
 }else if(!requesting)captureMouse()
}
async function begin(){
 if(live||requesting||pauseMenu.open||modal.open||$('analyticsPanel').open||$('confirmDelete').open||!$('noTasks').hidden)return
 if(t===reactionTask)return reaction.begin()
 if(arena.classList.contains('expanded'))enlarge(false)
 document.activeElement.blur()
 return captureMouse()
}
async function captureMouse(){
 unlock();raw=true;requesting=true
 try{try{await arena.requestPointerLock({unadjustedMovement:true})}catch(e){if(e.name!=='NotSupportedError')throw e;raw=false;await arena.requestPointerLock()}}
 catch(e){captureFailed()}
 finally{requesting=false}
}
function captureFailed(){
 if(pauseMenu.open){
  $('resumeNote').textContent='Mouse capture is unavailable. Wait a moment, then click Resume task again.'
  $('resumeNote').hidden=false
 }else if(!modal.open)popup('Mouse capture unavailable','Allow mouse capture in your browser and click Start task again.','OK',()=>{})
}
document.onpointerlockerror=captureFailed
document.onpointerlockchange=()=>{
 if(document.pointerLockElement===arena){
  if(live)return
  if(document.hidden||modal.open||$('analyticsPanel').open){
   document.exitPointerLock()
   return
  }
  live=true
  arena.classList.add('live')
  $('inputMode').firstChild.textContent=raw?'Raw input':'Standard input'
  $('hud').hidden=false
  if(!pauseMenu.open){
   ready=true
   $('startCue').hidden=false
   $('startCue').querySelector('span').textContent=t.m>1?'Click to start tracking':'Click to start'
   tickFrame=null
   mixedSetup=false
   pausedTime=0
   reset()
   analysisRun=new Insights.Capture({tracking:t.m>1,single:targets.length===1,seconds})
  }else if(!ready){
   pausedTime+=performance.now()-pausedAt
   const profile={...aimProfile(),raw}
   if(AimFinder.key(runProfile)!==AimFinder.key(profile)){
    mixedSetup=true
    sampler=null
   }
  }
  if(pauseMenu.open)pauseMenu.close()
  size()
  if(!ready)startClock()
 }
 else if(live)pauseTask()
}
document.onvisibilitychange=()=>{if(document.hidden)pauseTask()}
window.addEventListener('blur',pauseTask)
document.onmousemove=e=>{
 if(!live)return
 const x=yaw,y=pitch
 yaw=Math.max(-48,Math.min(48,x+RangeView.degrees(e.movementX,data.sens)))
 pitch=Math.max(-28,Math.min(28,y+RangeView.degrees(e.movementY,data.sens)))
 analysisRun?.move(yaw-x,pitch-y)
 if(ready&&tickFrame==null)tickFrame=requestAnimationFrame(tick)
 sampler?.move(e.timeStamp,x,y,yaw,pitch,Math.abs(yaw)===48||Math.abs(pitch)===28)
}
document.onmousedown=e=>{
 if(!live||e.button)return
 if(ready){
  runProfile={...aimProfile(),raw}
  sampler=new AimFinder.Session({...runProfile,tracking:t.m>1,moving:t.k!==undefined&&t.v>0})
  if(t.m>1)analysisRun.track(0,0,targets[0],false,over()>=0)
  startClock()
 }
 if(t.m>=2)return
 const radius=analysisRun?.kind==='single'?targets[0]?.r||t.r:t.r
 const landing=shots?sampler?.shot(e.timeStamp,targets,radius*scale):null
 shots++
 const i=over()
 analysisRun?.click(e.timeStamp-pausedTime,elapsed,yaw,pitch,targets,i,project,analysisRun.kind==='single'?landing:null)
 if(i<0){
  play('miss')
  if(t.k===5)scale=Math.min(1.6,scale+.12)
  return
 }
 hits++;play('hit');flash=elapsed+.08
 if(t.k===undefined)spawn(i)
 else if(--targets[i].hp<=0){
  if(t.k===16){targets.splice(i,1);if(!targets.length)fill()}
  else addTarget(i)
 }
 if(t.k===5)scale=Math.max(.45,scale-.06)
}

$('start').onclick=begin;$('train').onclick=()=>window.scrollTo(0,0)
$('closeBtn').onclick=()=>modal.close()
function popup(title,note,action,fn){
 $('save').disabled=false;
 $('heading').textContent=title;$('fields').replaceChildren();$('note').textContent=note;$('save').textContent=action;$('removeBtn').hidden=true
 $('form').onsubmit=e=>{e.preventDefault();modal.close();fn();refreshBar()};modal.showModal();modal.scrollTop=0
}
function field(name,value,min,max,step=1){
 let l=document.createElement('label');l.textContent=name;let el=document.createElement(Array.isArray(min)?'select':'input')
 if(Array.isArray(min))min.forEach((m,i)=>el.add(new Option(m,i)))
 else if(typeof min==='number')Object.assign(el,{type:'number',min,max,step})
 else Object.assign(el,{type:min||'text',maxLength:36,pattern:'.*\\S.*'})
 el.required=true;el.value=value;l.append(el);$('fields').append(l);return el
}
$('settings').onclick=()=>{
 popup('Aim settings','','Save settings',()=>{
  if(data.sens!==+s.value||(data.dpi||800)!==+dpi.value)delete data.previousSens
  data.dpi=+dpi.value
  data.sens=+s.value
  data.resolution=resolution.value==='custom'?width.valueAsNumber+'x'+height.valueAsNumber:resolution.value
  persist()
  size()
 })
 const s=field('VALORANT sensitivity',data.sens,.001,10,.001),dpi=field('Mouse DPI',data.dpi||800,50,100000)
 const resolution=field('Range resolution','',[])
 resolution.id='resolution'
 resolution.add(new Option('Auto · Match window','auto'))
 for(const value of RangeView.presets)resolution.add(new Option(value.replace('x',' × '),value))
 resolution.add(new Option('Custom…','custom'))
 const saved=RangeView.dimensions(data.resolution)
 resolution.value=!saved?'auto':RangeView.presets.includes(data.resolution)?data.resolution:'custom'
 const custom=document.createElement('div')
 custom.id='customResolution'
 const width=field('Width (px)',saved?.width??1920,640,4096)
 const height=field('Height (px)',saved?.height??1080,360,2160)
 custom.append(width.parentElement,height.parentElement)
 const hint=document.createElement('p')
 hint.id='resolutionHint'
 $('fields').append(custom,hint)
 function updateResolution(){
  const manual=resolution.value==='custom'
  custom.hidden=width.disabled=height.disabled=!manual
  height.setCustomValidity(manual&&height.valueAsNumber>width.valueAsNumber?'Height must be at most the width.':'')
  hint.textContent=resolution.value==='auto'?'The range follows the window size and display scaling.':'The range fits the window without stretching. A different aspect ratio adds black bars.'
 }
 resolution.onchange=width.oninput=height.oninput=updateResolution
 updateResolution()
 s.oninput=dpi.oninput=()=>{
  const edpi=s.valueAsNumber*dpi.valueAsNumber
  $('note').textContent=edpi>0?(360*2.54/RangeView.degrees(dpi.valueAsNumber,s.valueAsNumber)).toFixed(2)+' cm per 360° · '+edpi.toFixed(1)+' eDPI. All resolutions use the same sensitivity and 103° horizontal FOV. Standard input may include acceleration.':'Enter a positive sensitivity and DPI.'
 }
 s.oninput()
}
function showHistory(scoped){
 const results=scoped?currentRuns():data.runs
 popup(scoped?t.name+(t===reactionTask?'':' · '+seconds+'s'):'History','Up to 500 recent runs are stored in this browser.','Done',()=>{})
 const records=document.createElement('div')
 records.id='records'
 if(!results.length)records.textContent=scoped?'Complete this task to see your scores here.':'Complete a task to see your results here.'
 for(const r of results){
  const row=document.createElement('button')
  row.type='button'
  row.className='record'
  row.title='Review this run in Analytics'
  row.onclick=()=>Dashboard.open(r)
  row.innerHTML='<div><strong></strong><small></small></div><b></b><span></span>'
  row.querySelector('strong').textContent=r.name
  if(r.id===reactionTask.id){
   row.querySelector('small').textContent=r.date+' · '+r.early+' early'
   row.querySelector('b').textContent=r.average+' ms avg'
   row.querySelector('span').textContent=Math.min(...r.times)+' ms best'
   records.append(row)
   continue
  }
  row.querySelector('small').textContent=r.date+(r.mixed?' · Mixed settings':r.sens?' · '+r.sens+' sens · '+r.dpi+' DPI':'')
  row.querySelector('b').textContent=r.score.toLocaleString()+' pts'
  row.querySelector('span').textContent=r.acc
  records.append(row)
 }
 $('fields').append(records)
}
$('historyBtn').onclick=()=>showHistory(false)
$('taskHistory').onclick=()=>showHistory(true)
$('quickCross').onclick=()=>$('crossBtn').click()
$('quickSens').onclick=()=>$('settings').click()
$('environment').onclick=()=>{
 popup('Dark grid','Grid settings apply to every task.','Save grid',()=>{
  data.gridSize=+choice.value
  data.gridContrast=+contrast.value
  persist()
  draw()
 })
 const sample=document.createElement('canvas')
 sample.width=398;sample.height=132;sample.id='gridPreview'
 $('fields').append(sample)
 const choice=field('Grid spacing',data.gridSize??1,['Small','Medium','Large'])
 const contrast=field('Line brightness',data.gridContrast??35,'range')
 contrast.min=5
 contrast.max=100
 const render=()=>{
  const ctx=sample.getContext('2d')
  paintGrid(ctx,398,132,0,0,+choice.value,+contrast.value)
  paintTarget(ctx,137,66,19,targetLook)
  paintTarget(ctx,261,66,19,targetLook)
  paintCross(ctx,199,66,data.profiles[data.active])
 }
 choice.oninput=contrast.oninput=render
 render()
}
function enlarge(open){
 arena.classList.toggle('expanded',open)
 $('expand').innerHTML=icon(open?'shrink':'expand')
 $('expand').title=open?'Exit expanded preview':'Expand preview'
 $('expand').setAttribute('aria-label',$('expand').title)
 size()
}
$('expand').onclick=()=>enlarge(!arena.classList.contains('expanded'))
document.onkeydown=e=>{
 if(pauseMenu.open)return
 if(e.key==='Escape'&&(live||reaction.active)){e.preventDefault();pauseTask();return}
 if(reaction.active){reaction.key(e);return}
 if(modal.open||$('analyticsPanel').open||$('confirmDelete').open||live||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.key==='Escape'&&arena.classList.contains('expanded')){enlarge(false);return}
 if(e.target===$('search')){
  if(e.key==='Escape'){$('search').blur();clearFilters()}
  if(e.key==='Enter')$('list').querySelector('.card')?.click()
  return
 }
 if(e.key==='/'){e.preventDefault();$('search').focus();return}
 if(e.code==='Space'){
  e.preventDefault()
  begin()
 }
}

function confirmTaskRemoval(){
 const task=t
 const custom=data.custom.includes(task)
 const dialog=$('confirmDelete')
 $('deleteHeading').textContent=(custom?'Delete “':'Remove “')+task.name+'”?'
 $('deleteNote').textContent=custom
  ?'This permanently deletes the custom task. Your previous scores stay in History.'
  :'You can restore this task from Manage built-in tasks in the library. Your previous scores stay in History.'
 $('confirmTaskDelete').textContent=custom?'Delete task':'Remove task'
 $('confirmTaskDelete').onclick=()=>{
  if(custom){
   tasks.splice(tasks.indexOf(task),1)
   data.custom=data.custom.filter(a=>a!==task)
   data.favorites=data.favorites.filter(id=>id!==task.id)
   delete data.times[task.id]
  }else if(coreTasks.includes(task)){
   data.hiddenCore.push(task.id)
  }else{
   data.enabled=data.enabled.filter(id=>id!==task.id)
  }
  persist()
  dialog.close()
  if(modal.open)modal.close()
  clearFilters()
  selectAvailable()
 }
 dialog.showModal()
}
$('cancelDelete').onclick=()=>$('confirmDelete').close()
$('deleteTask').onclick=confirmTaskRemoval
$('removeBtn').onclick=confirmTaskRemoval
function editor(edit){
 popup(edit?'Edit task':'New task',edit?'Saving changes starts a new personal best. Previous runs remain in History.':'Target radius is measured in degrees.','Save task',()=>{
 let a={name:nameInput.value.trim(),m:+mode.value,d:+duration.value,r:+radius.value,v:+speed.value,id:Date.now()}
 let i=edit?tasks.indexOf(t):4+data.custom.length;tasks.splice(i,edit?1:0,a);data.custom=tasks.filter(a=>a.k===undefined).slice(4);persist();clearFilters();select(i);window.scrollTo(0,0)})
 let nameInput=field('Task name',edit?t.name:''),mode=field('Exercise',t.k===undefined?t.m:0,modes),duration=field('Duration (seconds)',seconds,1,3600),radius=field('Target radius (degrees)',t.r,.3,3,.05),speed
 function options(){speed?.parentNode.remove();let m=+mode.value;speed=m<2?field('Active targets',m?1:m===t.m&&t.k===undefined?t.v:3,1,5):field('Speed (degrees per second)',m===t.m&&t.k===undefined?t.v:30,5,100);speed.parentNode.hidden=m===1}
 mode.onchange=options;options()
 $('removeBtn').hidden=!edit
}
$('create').onclick=()=>editor(false);$('edit').onclick=()=>editor(true)
$('durationBtn').onclick=()=>{
 popup('Custom time','Applies to this task. Each duration has its own personal best.','Set time',()=>{data.times[t.id]=+d.value;persist();select(tasks.indexOf(t))})
 let d=field('Seconds · 1 to 3600',seconds,1,3600)
 const choices=document.createElement('div')
 choices.className='choices'
 for(const duration of [15,30,45,60,120]){
  const btn=document.createElement('button')
  btn.type='button'
  btn.textContent=duration+'s'
  btn.onclick=()=>{d.value=duration;d.oninput()}
  choices.append(btn)
 }
 d.oninput=()=>{for(const b of choices.children)b.setAttribute('aria-pressed',parseInt(b.textContent)===+d.value)}
 d.oninput()
 $('fields').prepend(choices)
}
$('library').onclick=()=>{
 const picks=new Map()
 popup('Manage built-in tasks','Check tasks to restore them. These choices leave custom tasks and past scores unchanged.','Apply',()=>{
  data.hiddenCore=coreTasks.filter(a=>!picks.get(a).checked).map(a=>a.id)
  data.enabled=drills.filter(a=>picks.get(a).checked).map(a=>a.id)
  persist()
  clearFilters()
  selectAvailable()
 })
 const actions=document.createElement('div')
 actions.className='choices'
 for(const [name,flag] of [['Select all',true],['Clear all',false]]){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=name
  b.onclick=()=>picks.forEach(box=>box.checked=flag)
  actions.append(b)
 }
 $('fields').append(actions)
 for(const a of [...coreTasks,...drills]){
  const group=a===coreTasks[0]?'Core tasks':{0:'Dynamic clicking',3:'Flicks and switching',8:'Micro corrections',17:'Tracking'}[a.k]
  if(group){const h=document.createElement('h3');h.textContent=group;$('fields').append(h)}
  const label=document.createElement('label'),box=document.createElement('input')
  box.type='checkbox'
  box.checked=available(a)
  picks.set(a,box)
  label.append(box,a.name)
  $('fields').append(label)
 }
}
$('restoreTasks').onclick=()=>$('library').click()
let ctx,buffers={}
data.volume??=40
function unlock(){ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()}
async function decode(src){return ctx.decodeAudioData(await (await fetch(src)).arrayBuffer())}
async function play(key,volume=data.volume,src=data[key]){
 if(!volume)return
 try{
 unlock()
 let node,g=ctx.createGain(),now=ctx.currentTime
 g.connect(ctx.destination);g.gain.value=volume/100
 if(src){
 let buf=buffers[key];if(buf?.src!==src)buf=buffers[key]={src,b:await decode(src)}
 node=ctx.createBufferSource();node.buffer=buf.b;node.connect(g);node.start();return
 }
 node=ctx.createOscillator();let f={hit:1150,miss:165,finish:540}[key],length=key==='finish'?.38:.095
 node.frequency.setValueAtTime(f,now);node.frequency.exponentialRampToValueAtTime(key==='finish'?1080:f*.43,now+length)
 g.gain.setValueAtTime(.28*volume/100,now);g.gain.exponentialRampToValueAtTime(.0001,now+length);node.connect(g);node.start();node.stop(now+length)
 }catch(e){console.warn('Sound unavailable',e)}
}
$('sounds').onclick=()=>{
 let draft={},pending=0
 popup('Sound settings','Choose short local clips up to 500 KB each. Volume 0 mutes all sounds.','Save sounds',()=>{Object.assign(data,draft);data.volume=+vol.value;try{persist()}catch{alert('Storage full. These sounds will only last for this session.')}})
 let vol=field('Volume (%)',data.volume,0,100)
 for(let [key,label] of [['hit','Hit / tracking acquired'],['miss','Miss'],['finish','Task complete']]){
 let file=field(label,'','file'),row=document.createElement('div'),status=document.createElement('small')
 file.required=false;file.accept='audio/*';row.className='row';draft[key]=data[key]||'';status.textContent=draft[key]?'Custom':'Built-in'
 file.onchange=async()=>{
 let f=file.files[0];if(!f)return
 unlock();pending++;$('save').disabled=true;file.disabled=true
 try{if(f.size>500000)throw Error()
 let src=await new Promise((ok,fail)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(f)})
 await decode(src);draft[key]=src;status.textContent='Custom'
 }catch{file.value='';status.textContent='Invalid or too large. Previous sound kept.'}
 finally{file.disabled=false;$('save').disabled=!!(--pending)}
 }
 row.append(status)
 for(let name of ['Preview','Reset']){let b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=()=>{if(name==='Preview')play(key,+vol.value,draft[key]);else{draft[key]='';status.textContent='Built-in';file.value=''}};row.append(b)}
 $('fields').append(row)
 }
}

const defaults={h:1,o:.5,t:1,d:0,a:1,z:2,'0b':1,'0a':.8,'0l':6,'0g':1,'0v':6,'0t':2,'0o':3,'1b':1,'1a':.35,'1l':2,'1g':1,'1v':2,'1t':2,'1o':10}
const palette=['#ffffff','#00ff00','#7fff00','#dfff00','#ffff00','#00ffff','#ff00ff','#ff0000']
const limits={h:1,o:1,t:6,d:1,a:1,z:6,'0b':1,'0a':1,'0l':20,'0g':1,'0v':20,'0t':10,'0o':20,'1b':1,'1a':1,'1l':10,'1g':1,'1v':10,'1t':10,'1o':40}
data.profiles??=[{...defaults,name:'Default',color:data.cross,'0a':1,'1b':0,o:1}]
if(data.profiles[0]?.name==='Vector')data.profiles[0].name='Default'
data.active??=0
function readCode(str){
 let parts=str.replace(/\s/g,'').replace(/;$/,'').split(';'),i=parts.indexOf('P')
 if(parts[0]!=='0'||i<1)throw Error()
 let p={...defaults},color=0,hex
 for(i++;i<parts.length&&!['A','S'].includes(parts[i]);i+=2){
 let k=parts[i],v=parts[i+1]
 if(k==='u'){if(!/^[\da-f]{6}([\da-f]{2})?$/i.test(v))throw Error();hex='#'+v.slice(0,6).toLowerCase();continue}
 if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(v))throw Error()
 if(k==='c'){color=+v;continue}
 if(!Object.hasOwn(defaults,k)){if(!/^(?:[fmrsb]|[01][mfse])$/.test(k))throw Error();continue}
 if(+v>limits[k]||(!['a','o','0a','1a'].includes(k)&&!Number.isInteger(+v))||(['z','t'].includes(k)&&+v<1))throw Error()
 p[k]=+v
 }
 p.color=color===8?hex:palette[color];if(!p.color)throw Error()
 return p
}
function shareCode(p){
 let n=palette.indexOf(p.color)
 return ['0','P','c',...(n<0?[8,'u',p.color.slice(1).toUpperCase()+'FF']:[n]),...Object.keys(defaults).flatMap(k=>[k,p[k]]),'0f',0,'1m',0,'1f',0].join(';')
}
function paintCross(ctx,x,y,p,zoom=1){
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(zoom,zoom)
 let shapes=[]
 if(p.d)shapes.push([-Math.floor(p.z/2),-Math.floor(p.z/2),p.z,p.z,p.a])
 for(let i of ['0','1']){
 let w=p[i+'t'],gap=p[i+'o'],l=p[i+'l'],v=p[i+'g']?l:p[i+'v'],a=p[i+'a'],off=-Math.floor(w/2)
 if(!p[i+'b']||!w)continue
 if(l)shapes.push([gap,off,l,w,a],[-gap-l,off,l,w,a])
 if(v)shapes.push([off,gap,w,v,a],[off,-gap-v,w,v,a])
 }
 if(p.h){ctx.beginPath();for(let [x,y,w,h] of shapes)ctx.rect(x-p.t,y-p.t,w+p.t*2,h+p.t*2);ctx.globalAlpha=p.o;ctx.fillStyle='#000';ctx.fill()}
 ctx.fillStyle=p.color
 for(let [x,y,w,h,a] of shapes){ctx.globalAlpha=a;ctx.fillRect(x,y,w,h)}
 ctx.restore()
}
$('crossBtn').onclick=()=>{
 let profiles=structuredClone(data.profiles),id=data.active
 popup('Crosshair editor','Uses the primary hipfire crosshair. Scope, movement and firing effects are ignored.','Save & equip',()=>{data.profiles=profiles;data.active=id;persist();draw()})
 modal.classList.add('wide')
 modal.addEventListener('close',()=>modal.classList.remove('wide'),{once:true})
 let box=$('fields')
 box.innerHTML=`<div class="row"><select aria-label="Profile" id="profile"></select><button type=button id="duplicate">＋ New</button><button type=button id="deleteProfile">Delete</button></div>
 <input id="pname" aria-label="Profile name" maxlength=36 required placeholder="Profile name">
 <div class="row"><input id="code" aria-label="VALORANT code" placeholder="Paste a VALORANT code · 0;P;…"><button type=button id="importBtn">Import</button><button type=button id="copyBtn">Copy code</button></div>
 <small role=status id="feedback">Import creates a new profile.</small>
 <div id="samples"><canvas id="sample" width=480 height=112></canvas></div>
 <div class="row"><label>Color<input type=color id="ink"></label><div class="row" id="palette"></div></div><div id="parts"></div>`
 const cur=()=>profiles[id],msg=s=>$('feedback').textContent=s
 function preview(){
 let ctx=$('sample').getContext('2d')
 for(let i=0;i<3;i++){
 let x=80+160*i;if(i===0)paintGrid(ctx,480,112);if(i===1){ctx.fillStyle=targetLook.color;ctx.fillRect(160,0,160,112)}
 paintCross(ctx,x,56,cur(),i===2?3:1)
 ctx.fillStyle='#101722cc';ctx.fillRect(x-15,90,30,18)
 ctx.fillStyle='#fff';ctx.font='11px monospace';ctx.fillText(i===2?'3×':'1×',x-7,103)
 }
 }
 function render(){
 let p=cur()
 $('profile').replaceChildren(...profiles.map((a,i)=>new Option(a.name,i)));$('profile').value=id;$('pname').value=p.name;$('ink').value=p.color
 $('deleteProfile').disabled=profiles.length===1;$('parts').replaceChildren()
 for(let [name,key,controls] of [['Center dot','d',[['Size','z'],['Opacity','a']]],['Outlines','h',[['Thickness','t'],['Opacity','o']]],...['0','1'].map(i=>[i==='0'?'Inner lines':'Outer lines',i+'b',[['Length',i+'l'],['Thickness',i+'t'],['Offset',i+'o'],['Opacity',i+'a'],['Link lengths',i+'g'],['Vertical',i+'v']]])]){
 let section=document.createElement('section');$('parts').append(section)
 for(let [title,k] of [[name,key],...controls]){
 let label=document.createElement('label'),input=document.createElement('input')
 let bool=k===key||k.endsWith('g')
 if(bool){input.type='checkbox';input.checked=!!p[k];label.append(input,title)}
 else{label.append(title,input);input.type='number';input.required=true;input.max=limits[k];input.min=['z','t'].includes(k)?1:0;input.step=limits[k]===1?.001:1;input.value=p[k];if(k.endsWith('v'))input.disabled=!!p[k[0]+'g']}
 input.oninput=()=>{if(!input.validity.valid)return;p[k]=bool?+input.checked:+input.value;if(k.endsWith('g'))section.querySelector('label:last-child input').disabled=input.checked;preview()}
 section.append(label)
 }
 }
 preview()
 }
 for(let col of palette){let b=document.createElement('button');b.type='button';b.title=col;b.style.background=col;b.onclick=()=>{$('ink').value=cur().color=col;preview()};$('palette').append(b)}
 $('ink').oninput=e=>{cur().color=e.target.value;preview()}
 $('pname').oninput=e=>{$('profile').selectedOptions[0].textContent=cur().name=e.target.value.trim()||'Untitled'}
 $('profile').onchange=e=>{id=+e.target.value;render()}
 function add(p,name){id=profiles.push({...p,name:name+' '+(profiles.length+1)})-1;render()}
 $('duplicate').onclick=()=>add(cur(),'Custom')
 $('deleteProfile').onclick=()=>{profiles.splice(id,1);id=Math.max(0,id-1);render()}
 $('importBtn').onclick=()=>{try{add(readCode($('code').value),'Imported');$('code').value='';msg('Imported. Save & equip to keep this profile.')}catch{msg('Invalid code. Paste the full VALORANT profile code including 0; and P.')}}
 $('code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('importBtn').click()}}
 $('copyBtn').onclick=async()=>{let code=shareCode(cur());try{await navigator.clipboard.writeText(code);msg('Primary crosshair code copied.')}catch{$('code').value=code;$('code').select();msg('Press Ctrl+C to copy the selected code.')}}
 render()
}

$('targetBtn').onclick=()=>{
 popup('Target color','Applies to all tasks. Choose Solid for an exact color without shading or glow.','Save color',()=>{
  targetLook=targetStyle(picker.value,style.value==='solid')
  data.targetColor=targetLook.color
  data.solidTargets=targetLook.solid
  document.documentElement.style.setProperty('--target',targetLook.color)
  persist()
  draw()
 })
 $('fields').innerHTML=`
  <canvas id="targetPreview" width="398" height="132" aria-label="Target preview with equipped crosshair"></canvas>
  <div id="swatches"></div>
  <div id="targetControls">
   <label>Custom<input type="color" id="targetPicker"></label>
   <label>Hex<input id="targetHex" required pattern="#?[0-9a-fA-F]{6}" maxlength="7" title="Enter six hexadecimal digits, e.g. #FF414C" spellcheck="false"></label>
   <label>Style<select id="targetStyle"><option value="shaded">Shaded</option><option value="solid">Solid</option></select></label>
  </div>`
 const picker=$('targetPicker'),hex=$('targetHex'),style=$('targetStyle'),swatches=$('swatches')
 const ctx=$('targetPreview').getContext('2d')
 function preview(){
  const look=targetStyle(picker.value,style.value==='solid')
  for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.value===look.color))
  paintGrid(ctx,398,132)
  paintTarget(ctx,99,66,11,look)
  paintTarget(ctx,199,66,36,look)
  paintTarget(ctx,299,66,20,look)
  paintCross(ctx,199,66,data.profiles[data.active])
 }
 function choose(color){
  picker.value=color
  hex.value=color.toUpperCase()
  preview()
 }
 for(const [name,color] of Object.entries(targetPresets)){
  const b=document.createElement('button')
  b.type='button'
  b.title=name
  b.setAttribute('aria-label',name)
  b.style.background=color
  b.value=color
  b.onclick=()=>choose(color)
  swatches.append(b)
 }
 picker.oninput=()=>choose(picker.value)
 hex.oninput=()=>{
  if(hex.validity.valid){
   picker.value='#'+hex.value.replace('#','')
   preview()
  }
 }
 style.value=targetLook.solid?'solid':'shaded'
 style.onchange=preview
 choose(targetLook.color)
}
function aimProfile(){
 return {sens:data.sens,dpi:data.dpi||800,raw:data.lastRaw??true}
}
function minutes(seconds){
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function showMeasurement({n,accepted,report}){
 const kind=t.m<2?'flicks':'tracking samples'
 const button=document.createElement('button')
 button.id='runFinder'
 button.type='button'
 button.innerHTML=icon('pulse')+'<div><strong></strong><small></small></div>'+icon('arrow')
 button.querySelector('strong').textContent=report.proposed!==data.sens
   ?'Try '+report.proposed.toFixed(3)+' in VALORANT'
   :'Sensitivity finder'
 const status=report.checkpoint?minutes(report.next)+' to next review':minutes(report.elapsed)+' / 7:00'
 button.querySelector('small').textContent=accepted?n+' '+kind+' · '+status
   :t.k===19?'Stationary target · excluded from speed analysis'
   :n+' / 8 usable '+kind+' · run excluded'
 button.onclick=()=>{modal.close();openFinder()}
 $('fields').append(button)
}
function openFinder(){
 const profile=aimProfile()
 const r=AimFinder.read(data.finder,profile)
 const proposed=r.proposed.toFixed(3)
 const changed=r.proposed!==data.sens
 const messages={
  collect:'Train normally. Finish runs with at least 8 measurable flicks or tracking intervals. Headshot Flick and Smooth Track are good starting points.',
  sparse:'The review needs three qualifying runs of the same type. Try shorter rounds of Headshot Flick or Smooth Track.',
  mixed:'Flicking and tracking point to different settings. Keep your sensitivity and repeat both drills.',
  unstable:'The direction of the error varies across runs. Keep this setting and repeat the same drill at a steady pace.',
  balanced:'Your measured movements are close to the target. Keep this setting.',
  limit:'The change is too small for the available precision or outside the sensitivity range.',
  lower:'You tend to move too far or too fast. Try this lower setting and compare your accuracy at the same pace.',
  raise:'You tend to stop short or move too slowly. Try this higher setting and compare your accuracy at the same pace.'
 }
 popup('Sensitivity finder','',changed?'Try in SoulStrife':'Done',()=>{
  if(!changed)return
  data.previousSens=data.sens
  data.sens=r.proposed
  persist()
  openFinder()
 })
 const heading=changed?'Suggested VALORANT trial':r.checkpoint?'Keep current sensitivity':'Collecting aim data'
 const detail=changed?'This only changes SoulStrife. Enter the number manually in VALORANT if the trial feels better.':''
 const progress=Study.period-r.next
 const markers=(s,kind)=>{
  const percent=s.center===null?null:(s.center-1)*100
  const value=percent===null?'—':(percent>0?'+':'')+percent.toFixed(1)+'%'
  const label=percent===null?'No data':Math.abs(percent)<2.5?'Close to target':
    kind==='flick'?(percent>0?'Overshooting':'Undershooting'):(percent>0?'Too fast':'Too slow')
  return '<div class="signal '+kind+'"><div class="row"><strong>'+(kind==='flick'?'Flick distance':'Tracking speed')+'</strong><b>'+value+'</b></div>'+
   '<div class="meter"><i style="left:'+Math.max(1,Math.min(99,50+percent*2.4))+'%" '+(percent===null?'hidden':'')+'></i></div>'+
   '<small>'+label+' · '+s.runs+(s.runs===1?' run':' runs')+'</small></div>'
 }
 $('fields').innerHTML=`
 <div class="finderHead">
  <div class="row"><small>${heading}</small><button type="button" id="finderSettings" class="icon" title="Edit sensitivity and DPI" aria-label="Edit sensitivity and DPI">${icon('gear')}</button></div>
  <div class="sensNumbers">${data.sens.toFixed(3)} ${changed?icon('arrow')+'<b>'+proposed+'</b>':''}</div>
  <p>${profile.dpi} DPI${data.dpi?'':' (default)'} · ${Number((profile.dpi*r.proposed).toFixed(2))} ${changed?'trial ':''}eDPI · ${profile.raw?(data.lastRaw===undefined?'Waiting for input':'Raw input'):'Standard input'}</p>
 </div>
 <div class="review">
  <div class="row"><strong>${r.checkpoint?'Next review':'First review'}</strong><span>${minutes(progress)} / 7:00</span></div>
  <progress max="420" value="${progress}"></progress>
  <small>${r.checkpoint?'Last review at '+minutes(r.checkpoint)+' · ':'Preliminary · '}${r.window} qualifying ${r.window===1?'run':'runs'} in this analysis</small>
 </div>
 <div class="signals">${markers(r.flick,'flick')}${markers(r.track,'track')}</div>
 <p>${messages[r.reason]}</p>
 ${detail?'<p>'+detail+'</p>':''}
 ${!profile.raw?'<p class="caution">Standard input may include acceleration. Treat this estimate as a rough starting point.</p>':''}
 <details class="finderInfo"><summary>How recommendations work</summary>
 <p>Use the same mouse DPI and hipfire sensitivity as VALORANT. SoulStrife measures the first stop of each flick and compares your speed with a moving target over short intervals. It ignores unclear targets, sudden turns and clipped movement.</p>
 <p>Every seven qualifying minutes, the finder reviews up to 100 completed runs for this sensitivity, DPI and input mode. Each skill needs three runs to influence a suggestion. A trial changes sensitivity by at most 5%. This is an estimate. Fatigue or timing can also affect these results.</p>
 <p>Only summaries are saved locally. Esc discards an unfinished run. Switching settings starts a separate analysis.</p>
 </details>`
 $('finderSettings').onclick=()=>{modal.close();$('settings').click()}
 if(data.previousSens!==undefined){
  const restore=document.createElement('button')
  restore.id='undoSens'
  restore.type='button'
  restore.textContent='Restore '+data.previousSens.toFixed(3)
  restore.onclick=()=>{
   data.sens=data.previousSens
   delete data.previousSens
   persist()
   refreshBar()
   modal.close()
   openFinder()
  }
  $('fields').prepend(restore)
 }
}
$('finder').onclick=openFinder
refreshBar();size();selectAvailable()
