const test=require('node:test')
const assert=require('node:assert/strict')
const {Capture,compare,vector,imbalance,profile,fatigue}=require('./metrics')
const project=(x,y=0)=>p=>({x:p.x-x,y:p.y-y,r:1})
const single=()=>new Capture({single:true,seconds:60})

test('The untimed opening shot counts for accuracy without changing click timing',()=>{
 const s=single(),a={x:10,y:0},b={x:-5,y:0}
 s.display(null,0,0,[a])
 s.display(null,4,0,[a])
 s.click(25000,0,10,0,[a],0,project(10))
 s.display(25010,10,0,[b])
 s.click(25210,.21,-3,0,[b],-1,project(-3))
 const {summary,points}=s.finish()
 assert.deepEqual(points.map(p=>p.ms),[200,null])
 assert.equal(summary.time,200)
 assert.equal(summary.accuracy,50)
 assert.equal(summary.clicks,2)
})

test('Mixed input settings stay separate from fixed and legacy setups',()=>{
 const mixed=profile({mixed:true})
 assert.notEqual(mixed,profile({}))
 assert.notEqual(mixed,profile({sens:.35,dpi:800,raw:true}))
})

test('A miss then a hit is one failed first attempt and one retry',()=>{
 const s=single(),target={x:10,y:0}
 s.display(100,0,0,[target])
 s.move(10,0)
 s.move(-2,0)
 s.display(250,8,0,[target])
 s.click(350,.35,8,0,[target],-1,project(8),{outside:true})
 s.move(2,0)
 s.click(400,.4,10,0,[target],0,project(10),{outside:true})
 s.display(410,10,0,[{x:-10,y:0}])
 const {summary:m,points}=s.finish()
 assert.equal(m.n,1)
 assert.equal(m.clicks,2)
 assert.equal(m.accuracy,0)
 assert.equal(m.measured,0)
 assert.equal(m.retries,1)
 assert.equal(m.untouched,1)
 assert.equal(m.time,250)
 assert.equal(m.short,1)
 assert.equal(m.efficiency,66.7)
 assert.equal(points[0].dir,1)
})

test('A first-stop estimate applies only to qualifying first-click hits',()=>{
 const s=single()
 for(const stop of [{outside:true},{outside:false},undefined]){
  const t={x:-10,y:0}
  s.display(0,0,0,[t])
  s.click(200,.2,-10,0,[t],0,project(-10),stop)
 }
 const {summary:m}=s.finish()
 assert.equal(m.measured,2)
 assert.equal(m.corrected,1)
 assert.equal(m.hits,3)
})

test('Past and short follow movement direction while dots keep screen orientation',()=>{
 const s=single()
 for(const x of [-12,12]){
  const t={x:Math.sign(x)*10,y:0}
  s.display(0,0,0,[t])
  s.click(200,.2,x,0,[t],-1,project(x))
 }
 const {summary,points}=s.finish()
 assert.equal(summary.overs,2)
 assert.deepEqual(points.map(p=>p.x),[2,-2])
 assert.deepEqual(points.map(p=>p.forward),[2,2])
 assert.deepEqual([2,3,7,15].map(y=>vector(0,y).band),[0,1,2,3])
 assert.equal(vector(1,-6).direction,2)
})

test('Ambiguous and distant group misses are excluded only from the map',()=>{
 const s=new Capture({seconds:30}),targets=[{x:5,y:0},{x:10,y:0}]
 s.display(0,0,0,targets)
 for(const x of [3,7.5,25,5,10])s.click(300,1,x,0,targets,targets.findIndex(t=>t.x===x),project(x))
 const {summary:m,points}=s.finish()
 assert.equal(points.at(-1).ms,null)
 assert.equal(m.clicks,5)
 assert.equal(m.unmapped,2)
 assert.equal(m.n,3)
 assert.equal(m.hits,2)
 assert.deepEqual(m.parts,[40,null,null])
})

test('Keep newest endpoints per band without truncating full-run summaries',()=>{
 const s=single()
 for(let i=0;i<130;i++)for(const x of [2,5,12,20]){
  const t={x,y:0}
  s.display(0,0,0,[t])
  s.click(200+i,1,x,0,[t],0,project(x))
 }
 const {points,summary}=s.finish()
 assert.equal(summary.n,520)
 assert.equal(points.length,400)
 assert.equal(points[0].ms,329)
 assert.equal(points.at(-1).ms,230)
})

test('Tracking loss and recovery are consistent across display rates',()=>{
 for(const hz of [60,120,144]){
  const s=new Capture({tracking:true,seconds:3}),p={x:0}
  s.track(0,0,p,true,true)
  let contact=true
  for(let i=1;i<=hz*3;i++){
   const elapsed=i/hz
   p.x=Math.abs(elapsed-1.5)<.5?1-(elapsed-1):elapsed<=1?elapsed:elapsed-2
   const after=elapsed<=1||elapsed>=1.25
   s.track(elapsed,1/hz,p,contact,after)
   contact=after
  }
  const {summary:m}=s.finish()
  assert.equal(m.turns,2)
  assert.equal(m.lost,1)
  assert.equal(m.kept,1)
  assert.equal(m.recovered,1)
  assert.ok(Math.abs(m.recovery-250)<=1000/hz+1)
  assert.equal(m.visible,3000)
 }
})

test('Hidden frames, stalls and relocations interrupt recovery',()=>{
 for(const cause of ['hidden','stall','new']){
  const s=new Capture({tracking:true,seconds:30}),p={x:0}
  s.track(0,0,p,true,true)
  p.x=1
  s.track(.05,.05,p,true,true)
  p.x=0
  s.track(.1,.05,p,true,false)
  p.hidden=cause==='hidden'
  const q=cause==='new'?{x:-1}:p
  const dt=cause==='stall'?.2:.05
  s.track(.1+dt,dt,q,false,true)
  q.hidden=false
  s.track(.15+dt,.05,q,true,true)
  const {summary:m}=s.finish()
  assert.equal(m.turns,1)
  assert.equal(m.recovery,null)
  if(cause==='hidden')assert.equal(m.visible,150)
 }
})

test('Compare two complete groups of 50 and require repeated directional gaps',()=>{
 const points=Array.from({length:100},(_,i)=>({
  run:i<50?'a':'b',dir:i%2,band:2,x:0,y:0,hit:i%2===1||i%10>=4||(i>=50&&i%10===0),ms:i<50?300:350
 }))
 assert.equal(compare(points.slice(1)).trend,null)
 assert.deepEqual(compare(points).trend,{time:-50,accuracy:-10})
 assert.deepEqual(imbalance(points),{band:2,dir:0,gap:30,repeated:2})
 assert.equal(imbalance(points.slice(0,50)),undefined)
 assert.equal(imbalance(points.map(p=>({...p,band:1+p.dir}))),undefined)
})

test('Session decline needs six comparable runs, no long break, and both changes',()=>{
 const rows=Array.from({length:6},(_,i)=>({
  id:1,at:10000000-i*70000,seconds:60,score:i<3?800:1000,metrics:{kind:'single',accuracy:i<3?81:90}
 }))
 assert.equal(fatigue(rows).decline,true)
 assert.equal(fatigue(rows.slice(1)),null)
 assert.equal(fatigue(rows.map(r=>({...r,score:1000}))).decline,false)
 assert.equal(fatigue(rows.map((r,i)=>({...r,id:'reaction',average:i<3?250:200}))).decline,true)
 rows[5].at-=700000
 assert.equal(fatigue(rows),null)
 const a={sens:.35,dpi:800,raw:true}
 for(const change of [{dpi:400},{sens:.34},{raw:false},{raw:undefined}])assert.notEqual(profile(a),profile({...a,...change}))
})
