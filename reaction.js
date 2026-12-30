const reactionTask={
 id:'reaction',name:'Reaction Time',m:1,d:60,r:1,v:1,
 tip:'Click anywhere in the range or press Space as soon as it turns green.',
 symbol:'<svg viewBox="0 0 50 43" aria-hidden="true"><path fill="#ffce68" d="M27 5 13 24h10l-2 14 17-22H27z"/></svg>'
}

const reaction=(()=>{
 const pad=document.getElementById('reactionPad')
 const quit=document.getElementById('quitTest')
 const trials=5
 let state='idle',timer,frame,onset,times=[],early=0
 const ms=n=>n+' ms'
 const running=()=>state!=='idle'

 function setup(enabled){
  pad.hidden=!enabled
  $('durationBtn').hidden=enabled
  $('expand').hidden=enabled
  arena.parentElement.classList.toggle('reactionMode',enabled)
  $('start').innerHTML=icon('play')+(enabled?'Start test':'Start task')+' <kbd>Space</kbd>'
  const labels=enabled?['Best average','Last average','Fastest trial','Tests']:['Personal best','Last score','Avg. accuracy','Runs']
  document.querySelectorAll('.performance .stats span').forEach((el,i)=>el.lastChild.textContent=labels[i])
  if(enabled)preview()
 }
 function stats(results){
  $('best').textContent=results.length?ms(Math.min(...results.map(r=>r.average))):'—'
  $('lastScore').textContent=results.length?ms(results[0].average):'—'
  $('average').textContent=results.length?ms(Math.min(...results.flatMap(r=>r.times))):'—'
  $('runs').textContent=results.length
 }
 function paint(stage,title,hint){
  state=stage
  pad.dataset.state=stage
  $('reactionCue').textContent=title
  $('reactionHint').textContent=hint
  $('trialCount').textContent=stage==='idle'?'5 trials':('Trial '+Math.min(trials,times.length+(stage==='result'?0:1))+' / '+trials)
  $('trialTimes').replaceChildren()
  for(let i=0;i<trials;i++){
   const chip=document.createElement('span')
   chip.textContent=i<times.length?ms(times[i]):'—'
   $('trialTimes').append(chip)
  }
 }
 function preview(){
  times=[]
  early=0
  paint('idle','Ready?','Click here or press Space to start')
 }
 function clearDelay(){
  clearTimeout(timer)
  cancelAnimationFrame(frame)
 }
 function wait(){
  clearDelay()
  paint('waiting','Wait for green','Get ready…')
  timer=setTimeout(()=>{
   frame=requestAnimationFrame(()=>{
    if(state!=='waiting')return
    if(document.hidden){exit();return}
    // Change the visual cue and stamp it on the same frame. No audio cue or fade.
    pad.dataset.state=state='go'
    $('reactionCue').textContent='Click!'
    $('reactionHint').textContent='Or press Space'
    onset=performance.now()
   })
  },1500+Math.random()*3500)
 }
 function begin(){
  if(running()||modal.open)return
  early=0
  times=[]
  arena.classList.add('live')
  quit.hidden=false
  pad.focus({preventScroll:true})
  wait()
 }
 function exit(){
  clearDelay()
  arena.classList.remove('live')
  quit.hidden=true
  pad.blur()
  preview()
 }
 function finish(){
  const average=Math.round(times.reduce((sum,n)=>sum+n,0)/trials)
  const fastest=Math.min(...times)
  const previous=currentRuns()
  const record=previous.length&&average<Math.min(...previous.map(r=>r.average))
  const run={id:reactionTask.id,name:reactionTask.name,average,times:[...times],early,date:new Date().toLocaleString()}
  exit()
  data.runs.unshift(run)
  data.runs.length=Math.min(500,data.runs.length)
  persist()
  updateStats()
  popup(record?'New best average':'Reaction time','Lower is faster. Early presses are excluded. Display and input latency affect these times.','Test again',begin)
  $('fields').innerHTML='<div class="stats results"><div><span>Average</span><b>'+ms(average)+'</b></div><div><span>Fastest</span><b>'+ms(fastest)+'</b></div><div><span>Early</span><b>'+run.early+'</b></div></div><div id="reactionRounds"></div>'
  for(const [i,n] of run.times.entries()){
   const row=document.createElement('div')
   row.className='reactionRow'
   row.innerHTML='<span>Trial '+(i+1)+'</span><div><i style="width:'+100*n/Math.max(...run.times)+'%"></i></div><b>'+ms(n)+'</b>'
   if(n===fastest)row.classList.add('fastest')
   $('reactionRounds').append(row)
  }
 }
 function press(stamp){
  if(state==='result'||state==='early'){wait();return}
  if(state==='waiting'||(state==='go'&&stamp<onset)){
   clearDelay()
   early++
   paint('early','Too soon!','Click or press Space to retry this trial')
   return
  }
  if(state!=='go')return
  const elapsed=Math.round(stamp-onset)
  times.push(elapsed)
  if(times.length===trials){finish();return}
  paint('result',ms(elapsed),'Click or press Space for the next trial')
 }
 function key(e){
  if(e.key==='Escape'){e.preventDefault();exit();return}
  if(e.code==='Space'||e.key==='Enter'){
   e.preventDefault()
   if(!e.repeat)press(e.timeStamp)
  }
 }
 pad.onpointerdown=e=>{
  if(!running()||e.button!==0||!e.isPrimary)return
  e.preventDefault()
  press(e.timeStamp)
 }
 pad.onclick=()=>{if(!running()&&!modal.open)begin()}
 quit.onclick=exit
 window.addEventListener('blur',()=>{if(running())exit()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running())exit()})
 return {setup,begin,key,stats,get active(){return running()}}
})()
