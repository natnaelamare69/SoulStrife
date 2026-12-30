// SoulStrife analytics. The source records remain in newest-first order.
const Dashboard=(()=>{
 const {median,pct,ms,profile,timestamp,metric,performanceValue,compare,summarize}=Insights
 const panel=$('analyticsPanel'),content=$('reportContent')
 const task=$('reportTask'),period=$('reportPeriod'),setup=$('reportProfile')
 const $q=selector=>content.querySelector(selector)
 const groupKey=r=>r.id+'@'+(r.seconds||'')
 const isReaction=r=>r.id==='reaction'
 const when=r=>Number.isFinite(timestamp(r))?new Date(timestamp(r)).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Earlier run'
 const value=r=>isReaction(r)?ms(r.average):r.score.toLocaleString()
 const sign=n=>n>0?'+'+n:String(n)
 const setupName=r=>r.mixed?'Mixed settings':r.sens?r.sens+' · '+(r.dpi||'?')+' DPI · '+(r.raw===undefined?'legacy':r.raw?'raw':'standard'):'Earlier setup'
 const profileKey=r=>profile(r)+'/'+(r.metrics?.v||0)
 let group=[],rows=[],focus,view='overview',band=0,dir=-1,scope='recent',generation=0,chartJobs=[]
 function recap(run,saved){
  const b=document.createElement('button')
  b.type='button'
  b.id='reviewRun'
  const m=run.metrics
  let title,detail
  if(isReaction(run)){
   title='Reaction breakdown'
   detail='Median '+ms(median(run.times))+' · '+run.early+' early'
  }else if(m.kind==='track'){
   title='Tracking review'
   detail=pct(m.on)+' visible contact · '+(m.recovered?ms(m.recovery)+' to regain':'No measured recoveries')
  }else{
   title=m.kind==='single'?'First-shot review':'Shot map'
   detail=m.kind==='single'?m.hits+' / '+m.n+' first shots · '+ms(m.time)+' to click':Math.round(run.score*.6/run.seconds)+' hits/min · '+m.n+' mapped'
  }
  b.innerHTML=icon('chart')+'<div><strong>'+title+'</strong><small>'+detail+'</small></div>'+icon('arrow')
  b.onclick=()=>open(run,'detail')
  $('fields').append(b)
  const note=document.createElement('p')
  note.className='runTip'
  const matching=data.runs.filter(x=>groupKey(x)===groupKey(run)&&profileKey(x)===profileKey(run))
  note.textContent=saved?advice(run,[],matching)[0]:'Browser storage is full or unavailable. This result may be lost when you close the tab.'
  $('fields').append(note)
 }
 function open(run,initial='overview',scopeTask=false){
  if(modal.open)modal.close()
  view=initial
  scope=run?'one':'recent'
  period.value=run?'0':'30'
  const options=new Map()
  const here=currentRuns()[0]
  const chosen=run||here||(!scopeTask&&data.runs[0])
  task.replaceChildren()
  if(scopeTask&&!chosen)task.add(new Option(t.name+(t===reactionTask?'':' · '+seconds+'s'),''))
  for(const r of data.runs)if(!options.has(groupKey(r))){
   options.set(groupKey(r),r)
   task.add(new Option(r.name,groupKey(r)))
  }
  if(chosen)task.value=groupKey(chosen)
  else if(!task.length)task.add(new Option('No completed runs',''))
  panel.showModal()
  changeTask(chosen)
 }
 function changeTask(chosen){
  group=data.runs.filter(r=>groupKey(r)===task.value)
  const profiles=new Set()
  setup.replaceChildren()
  for(const r of group){
   const key=profileKey(r)
   if(profiles.has(key))continue
   profiles.add(key)
   setup.add(new Option(setupName(r),key))
  }
  if(chosen)setup.value=profileKey(chosen)
  const reaction=group.length&&isReaction(group[0])
  $('profileLabel').hidden=!!reaction||!group.length
  $('sensitivityTab').hidden=!!reaction
  if(reaction&&view==='settings')view='overview'
  $('detailTab').textContent=reaction?'Trials':group[0]?.metrics?.kind==='track'?'Recovery':'Shot map'
  filterRows(chosen)
 }
 function inPeriod(r){
  return !+period.value||timestamp(r)>=Date.now()-Number(period.value)*86400000
 }
 function filterRows(chosen){
  rows=group.filter(r=>profileKey(r)===setup.value&&inPeriod(r))
  focus=rows.includes(chosen)?chosen:rows[0]
  band=0;dir=-1
  render()
 }
 function block(title,inner,sub=''){
  return '<section class="apanel"><h4>'+title+'</h4>'+inner+(sub?'<p class="explain">'+sub+'</p>':'')+'</section>'
 }
 function numbers(items){
  return '<div class="readings">'+items.map(([name,note,small])=>'<div><small>'+name+'</small><strong>'+note+'</strong>'+(small?'<small>'+small+'</small>':'')+'</div>').join('')+'</div>'
 }
 function empty(title,detail){
  return '<div class="noReport">'+icon('chart')+'<h4>'+title+'</h4><p>'+detail+'</p></div>'
 }
 function measureName(r){
  return isReaction(r)?'Average response':r.metrics?.kind==='single'?'First-shot accuracy':r.metrics?.kind==='track'?'Visible contact':'Accuracy'
 }
 function sumUp(r){
  const m=r.metrics
  if(isReaction(r))return numbers([['Average',ms(r.average)],['Median',ms(median(r.times))],['Fastest',ms(Math.min(...r.times))],['Early starts',r.early]])
  if(!m)return numbers([['Score',value(r)],['Accuracy',r.acc],['Runs',rows.length]])+'<p>Older results have no movement measurements. Complete a new run to collect them.</p>'
  if(m.kind==='track')return numbers([['Visible contact',pct(m.on)],['Recovery',ms(m.recovery)],['Turns held',m.kept+' / '+(m.kept+m.lost)],['Score',value(r)]])
  if(m.kind==='single')return numbers([['First-shot hits',pct(m.accuracy),m.hits+' / '+m.n+' targets'],['First click',ms(m.time),'Median from display'],['Directness',pct(m.efficiency),'Median path efficiency'],['Retries',m.retries,m.untouched+' untouched']])
  return numbers([['Hits / min',Math.round(r.score*.6/r.seconds)],['Accuracy',r.acc],['Directness',pct(m.efficiency)],['Mapped shots',m.n+' / '+m.clicks]])
 }
 function picker(){
  return '<div class="runSelect"><label for="runChoice">Review run</label><select id="runChoice" aria-label="Review run">'+rows.map((r,i)=>'<option value="'+i+'" '+(r===focus?'selected':'')+'>'+(i===0?'Latest · ':'')+when(r)+' · '+value(r)+'</option>').join('')+'</select></div>'
 }
 function coaching(text,ids){
  if(pauseMenu.open)return block('Practice focus','<p>'+text+'</p>')
  const drills=[...new Set(ids)].map(id=>[...tasks,reactionTask].find(a=>a.id===id&&available(a))).filter(Boolean)
  return '<div class="recommend"><div><h4>'+icon('pulse')+'Practice focus</h4><p>'+text+'</p></div><div class="drillLinks">'+drills.slice(0,3).map(a=>'<button data-practice="'+(a===reactionTask?'reaction':tasks.indexOf(a))+'"><span></span>'+icon('arrow')+'</button>').join('')+'</div></div>'
 }
 const suggestion=(text,drills)=>[text,drills]
 function advice(r,points=[],sample=rows){
  const m=r.metrics
  const f=Insights.fatigue(sample)
  if(r===sample[0]&&f?.decline)return suggestion((isReaction(r)?'Responses have slowed':'Score and accuracy have dropped')+' across this block. Try a short break, then repeat under the same settings. This pattern alone cannot establish fatigue.',[r.id])
  if(isReaction(r))return suggestion(r.early?'Early presses occurred. Wait for the color change on all five trials before trying to beat your time.':'Repeat using the same input and compare your median across tests.',['reaction'])
  if(!m)return suggestion('Repeat this task to measure first attempts or tracking recoveries. Historical scores cannot reconstruct them.',[r.id])
  if(m.kind==='track'){
   if(m.lost>=4&&m.lost>m.kept)return suggestion('You lost contact after '+m.lost+' turns. Follow short changes of direction and settle on the target before accelerating again.',['b17',3,r.id])
   if(m.on!==null&&m.on<65)return suggestion('Work on matching target speed. Start with smooth motion, then repeat the harder pattern.',[2,r.id])
   return suggestion('Check whether you can hold the same contact rate through less predictable changes in direction.',[3,'b18',r.id])
  }
  if(m.kind==='single'){
   const gap=Insights.imbalance(points)
   if(gap)return suggestion(Insights.bands[gap.band]+' flicks to the '+Insights.directions[gap.dir].toLowerCase()+' side trail the opposite direction by '+Math.round(gap.gap)+' percentage points across the sample. The gap recurred in '+gap.repeated+' runs. Repeat at a steady pace.',[r.id,gap.band===3?'b7':'b13'])
   if(m.n<10)return suggestion('Collect at least 10 first attempts in one run for a useful breakdown. Each target counts once, even when you retry.',[r.id,1])
   const trade=compare(points).trend
   if(trade&&trade.time<=-10&&trade.accuracy<=-6)return suggestion('Your first clicks got faster, but accuracy fell. Repeat at your previous pace and compare similar flick distances.',[r.id,1])
   if(m.overs>=4&&m.overs>(m.n-m.hits)/2)return suggestion('Most first-shot misses went past the target. Practice stopping on the dot before clicking.',[1,'b13',r.id])
   if(m.short>=4&&m.short>(m.n-m.hits)/2)return suggestion('Most first-shot misses stopped short. Finish the movement before firing and check your next first-shot hit rate.',[r.id,1])
   if(m.measured>=10&&m.corrected/m.measured>.35)return suggestion(m.corrected+' of '+m.measured+' measured first-shot hits needed a correction after landing outside the target. Work on your initial stop.',[1,'b13'])
   if(m.efficiency!==null&&m.efficiency<80)return suggestion('Your path was less direct than a straight flick. Try smaller corrections on static targets and compare directness at a similar pace.',[1,'b13'])
   if(m.accuracy<85)return suggestion('Prioritize the first click before increasing speed. Check whether fewer targets need a second shot.',[r.id,1])
   return suggestion('Try a slightly quicker first click while keeping your first-shot hit rate steady.',[r.id,'b15'])
  }
  if(m.efficiency!==null&&m.efficiency<80&&m.n>=10)return suggestion('Your mapped clicks show extra mouse travel. Practice direct movements on static targets, then repeat at the same pace.',[1,'b4',r.id])
  return suggestion('Use a single-target drill to separate first attempts from retries. In a group of targets, intended misses can be ambiguous.',[1,r.id])
 }
 function fatiguePanel(){
  const f=Insights.fatigue(rows),r=rows[0]
  const fmt=isReaction(r)?ms:pct
  const m=r.metrics
  let body=''
  if(m?.parts)body='<div class="split">'+m.parts.map((v,i)=>'<div><small>'+['Start','Middle','End'][i]+'</small><b>'+pct(v)+'</b></div>').join('')+'</div><p>Latest run · '+(m.kind==='multi'?'click accuracy':measureName(r).toLowerCase())+' by third. Each third needs '+(m.kind==='track'?'3 visible seconds.':'5 attempts.')+'</p>'
  if(!f)body+='<p>Complete six comparable runs with gaps of up to 10 minutes to check for a session decline.</p>'
  else body+='<p><strong>'+(f.decline?'Possible fatigue':'No clear decline')+'</strong> · '+f.n+' runs. Median '+measureName(r).toLowerCase()+' changed from '+fmt(f.start)+' to '+fmt(f.end)+' between the first and last three runs. '+(f.decline?'Take a short break and retest.':'')+'</p>'
  return block('Session check',body,'A decline can also reflect changes in pace or attention.')
 }
 function chart(title,records,accessor,format,sub,scatter=false){
  const coords=records.slice().reverse().map((r,i)=>({x:scatter?r.metrics?.time:i+1,y:accessor(r),r})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))
  if(!coords.length)return block(title,'<p>No matching measurements yet.</p>')
  const id='plot'+chartJobs.length
  chartJobs.push(()=>{
   const el=$q('#'+id)
   if(!el)return
   const w=Math.max(220,el.clientWidth),h=178,x0=64,x1=w-18,y0=15,y1=h-32
   const xs=coords.map(p=>p.x),ys=coords.map(p=>p.y)
   const lo=Math.min(...ys),hi=Math.max(...ys),a=Math.min(...xs),b=Math.max(...xs)
   const px=x=>a===b?(x0+x1)/2:x0+(x-a)/(b-a)*(x1-x0)
   const py=y=>hi===lo?(y1+y0)/2:y1-(y-lo)/(hi-lo)*(y1-y0)
   let svg='<svg aria-hidden="true" width="100%" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'
   for(const y of (lo===hi?[lo]:[hi,(lo+hi)/2,lo])){
    svg+='<path d="M'+x0+' '+py(y)+' H'+x1+'" stroke="#323843" stroke-dasharray="3 4"/><text x="0" y="'+(py(y)+4)+'">'+format(y)+'</text>'
   }
   if(!scatter)svg+='<polyline fill="none" stroke="#9bd74d" stroke-width="2" points="'+coords.map(p=>px(p.x)+','+py(p.y)).join(' ')+'"/>'
   for(const p of coords){
    const current=p.r===records[0]
    svg+='<circle cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="'+(current?5:scatter?4:coords.length>80?1.5:3)+'" fill="'+(current?'#bdff59':'#69dafa')+'"><title>'+when(p.r)+' · '+(scatter?ms(p.x)+' · ':'')+format(p.y)+'</title></circle>'
   }
   const label=x=>scatter?ms(x):'Run '+x
   svg+='<text x="'+x0+'" y="'+(h-6)+'">'+label(a)+'</text>'
   if(b!==a)svg+='<text text-anchor="end" x="'+x1+'" y="'+(h-6)+'">'+label(b)+'</text>'
   el.innerHTML=svg+'</svg>'
  })
  return block(title,'<div class="analyticsChart" id="'+id+'" role="img" aria-label="'+title+', '+coords.length+' runs, latest '+format(coords.at(-1).y)+'"></div>',sub)
 }
 const scoreText=x=>Math.round(x).toLocaleString()
 function trend(){
  const reaction=isReaction(rows[0])
  return chart(reaction?'Response time by test':'Score by run',rows,performanceValue,reaction?ms:scoreText,'Oldest to newest · '+(reaction?'Lower is faster':'Higher is better')+' · latest in lime')
 }
 function progress(){
  const r=rows[0],reaction=isReaction(r),m=r.metrics
  const scores=rows.map(performanceValue)
  const mid=median(scores),mad=median(scores.map(n=>Math.abs(n-mid)))
  const diff=scores.length>1?scores[0]-scores.at(-1):null
  let html=numbers([['Runs',rows.length],['Median',reaction?ms(mid):scoreText(mid)],['Typical spread',scores.length<2?'—':reaction?ms(mad):scoreText(mad)],['First to last',diff===null?'—':sign(diff)+(reaction?' ms':'')]])
  html+='<p class="explain">Typical spread is the median distance from your median result. Smaller means more consistent.</p>'
  html+=trend()
  if(!reaction){
   html+=chart(measureName(r)+' by run',rows,metric,pct,'Only measured runs are plotted.')
   if(m&&m.kind!=='track')html+=chart('Speed vs. accuracy',rows,metric,pct,m.kind==='single'?'Median first click (ms) vs. first-shot accuracy. Upper left is faster and more accurate.':'Median interval between mapped clicks (ms) vs. overall accuracy. Upper left is faster and more accurate.',true)
  }
  return html+fatiguePanel()
 }
 function sensitivity(){
  const r=rows[0]
  if(r.mixed)return empty('Mixed settings','Your input settings changed during this run. Select a fixed setup to compare sensitivities.')
  const pool=group.filter(x=>!x.mixed&&inPeriod(x)&&x.dpi===r.dpi&&x.raw===r.raw&&x.metrics?.v===r.metrics?.v)
  const settings=[...new Set(pool.map(x=>x.sens))].sort((a,b)=>a-b)
  const result=settings.map(sens=>{
   const sample=pool.filter(x=>x.sens===sens)
   const pace=median(sample.map(x=>x.metrics?.time))
   return '<tr><th><button data-profile="'+profileKey(sample[0])+'" aria-pressed="'+(sens===r.sens)+'">'+(sens??'—')+'</button></th><td>'+sample.length+'</td><td>'+scoreText(median(sample.map(x=>x.score)))+'</td><td>'+pct(median(sample.map(metric)))+'</td>'+(r.metrics?.kind==='single'?'<td>'+ms(pace)+'</td>':'')+'</tr>'
  })
  const time=r.metrics?.kind==='single'
  return block('Compare sensitivities','<div class="atable"><table><thead><tr><th>Sens</th><th>Runs</th><th>Score</th><th>'+measureName(r)+'</th>'+(time?'<th>First click</th>':'')+'</tr></thead><tbody>'+result.join('')+'</tbody></table></div>',
   'Run medians for the same task, duration, DPI and input mode. Choose a row to inspect its progress without changing your sensitivity.')+
   block('Fair comparison','<p>'+(settings.length===1?'Only one sensitivity has results for this setup. ':'')+'Alternate two settings over equal blocks of practice. Check both pace and accuracy across several runs. A higher score alone cannot isolate the effect of sensitivity.</p><button id="compareFinder">'+icon('pulse')+' Open sens finder</button>')
 }
 function breakdown(r){
  if(isReaction(r)){
   return block('Five reaction trials',r.times.map((n,i)=>bar('Trial '+(i+1),100*n/Math.max(...r.times),ms(n))).join(''),'Early presses are excluded. Shorter bars mean faster responses.')
  }
  const m=r.metrics
  if(!m)return empty('No movement data','Complete a new run to start collecting movement measurements.')
  if(m.kind==='track'){
   return block('After a direction change',
    numbers([['Contact held',m.kept],['Contact lost',m.lost],['Reacquired',m.recovered],['Unresolved',m.turns-m.kept-m.recovered]])+
    '<p>Visible for '+(m.visible/1000).toFixed(1)+' seconds. Median recovery measures time from a horizontal reversal to renewed contact after a loss.</p>',
    'Only turns entered on target count. A loss in the first 180 ms starts a recovery. Turns interrupted by another turn, a hidden target or the end of the drill can remain unresolved.')+
    chart('Recovery by run',rows,x=>x.metrics?.recovery,ms,'Runs without completed recoveries are omitted. Lower is faster.')
  }
  return ''
 }
 function bar(label,amount,note){
  return '<div class="analyticsBar"><span>'+label+'</span><div><i style="width:'+(amount??0)+'%"></i></div><b>'+note+'</b></div>'
 }
 function selectors(){
  const choices=(key,list,selected)=>'<div class="reportChoice">'+list.map(([v,label])=>'<button data-'+key+'="'+v+'" aria-pressed="'+(v===selected)+'">'+label+'</button>').join('')+'</div>'
  return '<div class="mapControls">'+choices('scope',[['recent','Recent runs'],['one','This run']],scope)+
    choices('band',[[0,'All distances'],[1,'3–7°'],[2,'7–15°'],[3,'15°+']],band)+
    choices('dir',[[-1,'All directions'],...Insights.directions.map((d,i)=>[i,d])],dir)+'</div>'
 }
 function mapPanel(r,archive){
  const first=r.metrics.kind==='single'
  const all=archive.points.filter(p=>(!band||p.band===band)&&(scope!=='one'||p.run===r.key))
  const points=all.filter(p=>dir===-1||p.dir===dir)
  const {recent:s,prior,trend}=compare(points)
  const heading=first?'First-shot map':'Mapped clicks'
  const status=archive.missing?'<p>Some endpoint data is unavailable. Run summaries are preserved.</p>':archive.temporary?'<p>New endpoints are cached in this tab. Local database storage may be unavailable.</p>':''
  let html='<section class="apanel"><h4>'+heading+'</h4>'+selectors()+status
  if(!s.n)return html+'<p>No mapped clicks for this selection. Broaden the filters or complete another run.</p></section>'
  const needed=100-s.n-prior.n
  const delta=trend?sign(Math.round(trend.accuracy*10)/10)+' pp · '+sign(Math.round(trend.time))+' ms vs. previous 50':needed?'Need '+needed+' more matching clicks to compare two groups of 50.':'No timing comparison available for these clicks.'
  const display=points.slice(0,50)
  const off=display.filter(p=>Math.abs(p.x)>2.9||Math.abs(p.y)>2.9).length
  html+='<div class="mapBody"><div><canvas id="heatmap" width="560" height="560" role="img" aria-label="Target-centered shot map, '+s.hits+' hits among '+s.n+' clicks"></canvas><div class="mapLegend"><span>● Hit</span><span>◆ Miss</span></div></div>'+
    '<div><h4>Latest '+s.n+' '+(first?'first clicks':'mapped clicks')+'</h4>'+numbers([[first?'First-shot hits':'Mapped hits',s.hits+' / '+s.n],[first?'Time to click':'Click interval',ms(s.time)],['Past target',s.overs],['Stopped short',s.short],['Directness',pct(s.efficiency)],['Center error',s.error.toFixed(2)+' r']])+
    '<p>'+delta+'</p></div></div>'
  html+='<p class="explain">The ring is one target radius (r). Dots keep the original screen orientation. Past and short use error along the intended movement beyond one radius. '+(off?off+' off-scale clicks are pinned to the edge. ':'')+'Directness compares straight-line distance with mouse travel. Times and errors are medians.</p>'
  if(!first)html+='<p class="explain">Misses are matched to a nearby, clearly closest target. Ambiguous misses remain in overall accuracy. Mapped hits are not first-shot accuracy.</p>'
  html+='</section>'
  const ranges=['Under 3°','3–7°','7–15°','15°+']
  const distances=ranges.map((label,i)=>{
   const sample=archive.points.filter(p=>p.band===i&&(dir===-1||p.dir===dir))
   const {recent,trend}=compare(sample)
   if(!recent.n)return ''
   const change=trend?sign(Math.round(trend.accuracy))+' pp · '+sign(Math.round(trend.time))+' ms':'—'
   return '<tr><th>'+label+'</th><td>'+recent.hits+'/'+recent.n+'</td><td>'+pct(recent.accuracy)+'</td><td>'+ms(recent.time)+'</td><td>'+change+'</td></tr>'
  }).join('')
  html+=block('Accuracy by distance','<div class="atable"><table><thead><tr><th>Angle</th><th>Hits</th><th>Accuracy</th><th>'+(first?'First click':'Interval')+'</th><th>Change</th></tr></thead><tbody>'+distances+'</tbody></table></div>',
   'Latest 50 attempts in each range for the selected direction. Change compares accuracy in percentage points (pp) and median time against the preceding 50.')
  if(first&&r.metrics.measured)html+=block('Corrections before firing','<p>'+r.metrics.corrected+' of '+r.metrics.measured+' measured first-shot hits in the selected run landed outside the target at the first estimated stop.</p>','Includes only hits with an identifiable flick. This is a run-wide estimate, independent of map filters.')
  html+=block('Accuracy by flick direction',Insights.directions.map((label,i)=>{
   const group=summarize(all.filter(p=>p.dir===i).slice(0,50))
   return bar(label,group.accuracy,group.n?pct(group.accuracy)+' · '+group.hits+'/'+group.n:'—')
  }).join(''),'Up to 50 mapped attempts per direction in this distance range. Diagonals count toward the dominant axis.')
  chartJobs.push(()=>heatmap(display))
  return html
 }
 function heatmap(points){
  const canvas=$q('#heatmap')
  if(!canvas)return
  const ctx=canvas.getContext('2d')
  ctx.setTransform(2,0,0,2,0,0)
  ctx.clearRect(0,0,280,280)
  ctx.setLineDash([])
  ctx.strokeStyle='#2a333f'
  for(let i=0;i<=280;i+=20){
   ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,280);ctx.moveTo(0,i);ctx.lineTo(280,i);ctx.stroke()
  }
  ctx.strokeStyle='#9dabbc'
  ctx.setLineDash([4,4])
  ctx.beginPath();ctx.arc(140,140,46,0,Math.PI*2);ctx.stroke()
  const dots=points.map(p=>{
   const z=Math.max(1,Math.abs(p.x)/2.9,Math.abs(p.y)/2.9)
   return {x:140+46*p.x/z,y:140+46*p.y/z,hit:p.hit}
  })
  for(const {x,y,hit} of dots){
   const glow=ctx.createRadialGradient(x,y,0,x,y,22)
   glow.addColorStop(0,hit?'#bcff5926':'#ff936530')
   glow.addColorStop(1,'#00000000')
   ctx.fillStyle=glow;ctx.fillRect(x-22,y-22,44,44)
  }
  for(const {x,y,hit} of dots){
   ctx.save();ctx.translate(x,y)
   ctx.fillStyle=hit?'#bdff59':'#ffa375'
   if(hit){ctx.beginPath();ctx.arc(0,0,2.85,0,Math.PI*2);ctx.fill()}
   else{ctx.rotate(Math.PI/4);ctx.fillRect(-3,-3,6,6)}
   ctx.restore()
  }
 }
 function paceNote(points,first){
  const {trend}=compare(points)
  if(!trend)return ''
  let text=trend.time<=-10?'Faster':trend.time>=10?'Slower':'Similar pace'
  text+=trend.accuracy<0?', fewer hits':trend.accuracy>0?', more hits':', same hit rate'
  return block(text,'<p>'+sign(Math.round(trend.time))+' ms in median '+(first?'time to first click':'click interval')+' and '+sign(Math.round(trend.accuracy*10)/10)+' percentage points in '+(first?'first-shot':'mapped')+' accuracy.</p>','Latest 50 vs. previous 50 mapped attempts. Distance mix may vary. Check the shot map for a matched comparison.')
 }
 function drawView(html){
  content.innerHTML=html
  if(pauseMenu.open)$q('#compareFinder')?.remove()
  for(const job of chartJobs)job()
  const pick=$q('#runChoice')
  if(pick)pick.onchange=()=>{focus=rows[+pick.value];scope='one';render(false)}
  for(const b of content.querySelectorAll('[data-practice]')){
   const index=b.dataset.practice
   const a=index==='reaction'?reactionTask:tasks[+index]
   b.firstChild.textContent=a.name
   b.title='Start '+a.name+' with current settings'
   b.onclick=()=>{
    panel.close()
    clearFilters()
    select(index==='reaction'?'reaction':+index)
    window.scrollTo(0,0)
    begin()
   }
  }
 }
 async function render(resetScroll=true){
  const token=++generation
  chartJobs=[]
  if(resetScroll)panel.scrollTop=0
  const r=focus
  const kind=r?.metrics?.kind
  for(const b of $('reportTabs').children)b.setAttribute('aria-pressed',b.dataset.view===view)
  if(!rows.length){
   drawView(group.length?empty('No runs in this period','Choose a longer period or another setup.'):empty('Your first report is one run away','Finish a drill to see your results here.')+coaching('Try Headshot Flick to measure first-click timing and accuracy.',[t?.id,1,2,'reaction']))
   return
  }
  if(view==='progress'){drawView(progress());return}
  if(view==='settings'){drawView(sensitivity());return}
  const top=picker()+sumUp(r)
  const clicking=kind==='single'||kind==='multi'
  let archive={points:[]}
  if(clicking){
   const pool=view==='detail'&&scope==='one'?[r]:rows.slice(rows.indexOf(r))
   archive=await ShotArchive.read(pool,view==='detail'?dir:-1)
   if(token!==generation||!panel.open)return
  }
  const points=archive.points
  const review=coaching(...advice(r,points))
  if(view==='detail'){
   drawView(top+(clicking?mapPanel(r,archive):breakdown(r))+review)
  }else{
   const comparison=clicking?paceNote(points,kind==='single'):''
   drawView(top+review+comparison+trend()+fatiguePanel())
  }
 }
 content.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const d=b.dataset
  if(d.band!==undefined)band=+d.band
  else if(d.dir!==undefined)dir=+d.dir
  else if(d.scope)scope=d.scope
  else if(d.profile){setup.value=d.profile;view='progress';filterRows();return}
  else if(b.id==='compareFinder'){panel.close();openFinder();return}
  else return
  render(false)
 }
 $('reportTabs').onclick=e=>{
  if(!e.target.dataset.view)return
  view=e.target.dataset.view
  render()
 }
 task.onchange=()=>{scope='recent';changeTask()}
 setup.onchange=period.onchange=()=>{scope='recent';filterRows()}
 $('closeReport').onclick=()=>panel.close()
 $('analyticsBtn').onclick=()=>open()
 $('reviewTask').onclick=()=>open(currentRuns()[0],'overview',true)
 panel.onclose=()=>{generation++;chartJobs=[]}
 window.addEventListener('resize',()=>{if(panel.open)for(const job of chartJobs)job()})
 return {open,recap}
})()
