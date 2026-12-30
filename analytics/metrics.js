// All distances are angular degrees until projected onto the target at click time.
const Insights=(()=>{
 const round=Math.round
 const median=values=>{
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b)
  return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null
 }
 const rate=(a,b)=>b?Math.round(1000*a/b)/10:null
 const pct=n=>Number.isFinite(n)?Number(n.toFixed(1))+'%':'—'
 const ms=n=>Number.isFinite(n)?round(n)+' ms':'—'
 const bands=['All','Short','Medium','Wide']
 const directions=['Left','Right','Up','Down']
 function vector(x,y){
  const distance=Math.hypot(x,y)
  const direction=distance<.1?-1:Math.abs(x)>=Math.abs(y)?(x<0?0:1):(y<0?2:3)
  return {distance,direction,band:distance<3?0:distance<7?1:distance<15?2:3}
 }
 function summarize(points){
  const hits=points.filter(p=>p.hit).length
  const overs=points.filter(p=>!p.hit&&p.forward>1).length
  const short=points.filter(p=>!p.hit&&p.forward< -1).length
  return {n:points.length,hits,accuracy:rate(hits,points.length),overs,short,
   time:median(points.map(p=>p.ms)),efficiency:median(points.map(p=>p.eff)),
   error:median(points.map(p=>Math.hypot(p.x,p.y)))}
 }

 class Capture{
  constructor({tracking,single,seconds}){
   this.kind=tracking?'track':single?'single':'multi'
   this.seconds=seconds
   this.points=[]
   this.targets=new WeakMap()
   this.previous=null
   this.appeared=0
   this.first=0
   this.retries=0
   this.unmapped=0
   this.clicks=0
   this.distance=0
   this.visible=0
   this.contact=0
   this.turns=0
   this.kept=0
   this.lost=0
   this.recovery=[]
   this.parts=Array.from({length:3},()=>({n:0,hit:0}))
  }
  part(elapsed){return this.parts[Math.min(2,Math.floor(3*elapsed/this.seconds))]}
  display(at,x,y,targets){
   if(this.kind==='track')return
   if(!this.anchor)this.anchor={x,y,at}
   if(this.kind!=='single')return
   const p=targets[0]
   if(!p||p.hidden||this.targets.has(p))return
   this.targets.set(p,{at,x,y,dx:p.x-x,dy:p.y-y,clicked:false})
   this.appeared++
   this.distance=0
  }
  move(dx,dy){this.distance+=Math.hypot(dx,dy)}
  click(at,elapsed,x,y,targets,hitIndex,project,firstStop){
   const single=this.kind==='single'
   const hit=hitIndex>=0
   const dist=this.distance,anchor=this.anchor
   this.clicks++
   this.distance=0
   this.anchor={at,x,y}
   let target=targets[hit?hitIndex:0]
   if(!single){
    const part=this.part(elapsed)
    part.n++
    if(hit)part.hit++
    if(!hit){
     // Never count an ambiguous miss as evidence of a directional weakness.
     const nearest=targets.filter(p=>!p.hidden).map(p=>{
      const q=project(p)
      return {p,d:Math.hypot(q.x,q.y)/q.r}
     }).sort((a,b)=>a.d-b.d)
     if(!nearest.length||nearest[0].d>4||nearest[1]?.d-nearest[0].d<.6){this.unmapped++;return}
     target=nearest[0].p
    }
   }
   const start=single?this.targets.get(target):anchor
   if(!start){this.unmapped++;return}
   if(single){
    if(start.clicked){this.retries++;return}
    start.clicked=true
    this.first++
    const part=this.part(elapsed)
    part.n++
    if(hit)part.hit++
   }
   const q=project(target)
   const ex=-q.x/q.r,ey=-q.y/q.r
   const dx=single?start.dx:target.x-start.x,dy=single?start.dy:target.y-start.y
   const {distance,direction,band}=vector(dx,dy)
   const forward=distance>.1?(dx*ex+dy*ey)/distance:null
   const straight=Math.hypot(x-start.x,y-start.y)
   // The opening click starts the clock. Its untimed wait has no display timestamp.
   const hasInterval=Number.isFinite(start.at)&&(single||this.clicks>1)
   this.points.push({hit,band,dir:direction,ms:hasInterval&&at>=start.at?round(at-start.at):null,
    corrected:hit&&firstStop?firstStop.outside:null,
    x:round(ex*1000)/1000,y:round(ey*1000)/1000,forward,
    eff:dist>.1?Math.min(100,rate(straight,dist)):null})
  }
  // Attribute time to the frame actually displayed during the interval.
  track(elapsed,dt,p,before,after){
   const prev=this.previous,now=elapsed*1000
   if(prev?.visible){
    this.visible+=dt
    this.contact+=before?dt:0
    const part=this.part(elapsed)
    part.n+=dt
    if(before)part.hit+=dt
   }
   const visible=!!p&&!p.hidden
   const reset=!visible||!prev?.visible||prev.p!==p||dt>.1
   let sign=reset?0:Math.sign(p.x-prev.x)
   if(reset){
    this.pending=null
   }else{
    if(!sign)sign=prev.sign
    if(prev.sign&&sign&&prev.sign!==sign){
     // A new reversal censors any unfinished recovery. Count only turns
     // entered on target, so existing misses are not blamed on a turn.
     this.pending=null
     if(before){
      this.turns++
      this.pending={at:now,off:false}
     }
    }
    const turn=this.pending
    if(turn){
     const age=now-turn.at
     if(!turn.off&&age>=180){
      this.kept++
      this.pending=null
     }else if(!turn.off&&!after){
      turn.off=true
      this.lost++
     }else if(turn.off&&after){
      this.recovery.push(round(age))
      this.pending=null
     }
    }
   }
   this.previous={p,x:p?.x,visible,sign}
  }
  finish(){
   const tracking=this.kind==='track'
   const parts=this.parts.map(part=>part.n>=(tracking?3:5)?rate(part.hit,part.n):null)
   const base={v:1,kind:this.kind,parts}
   if(tracking)return {summary:{...base,visible:round(this.visible*1000),on:rate(this.contact,this.visible),
    turns:this.turns,kept:this.kept,lost:this.lost,recovered:this.recovery.length,recovery:median(this.recovery)},points:[]}
   const measured=this.points.filter(p=>typeof p.corrected==='boolean')
   const summary={...base,...summarize(this.points),clicks:this.clicks,retries:this.retries,
    measured:measured.length,corrected:measured.filter(p=>p.corrected).length,
    unmapped:this.unmapped,untouched:this.appeared-this.first}
   // Only retain the last 100 attempts in each band. Never persist cursor paths.
   const count=[0,0,0,0]
   const points=this.points.slice().reverse().filter(p=>++count[p.band]<=100)
   return {summary,points}
  }
 }
 function compare(points){
  const recent=summarize(points.slice(0,50)),prior=summarize(points.slice(50,100))
  const trend=prior.n<50||prior.time===null||recent.time===null?null:{accuracy:recent.accuracy-prior.accuracy,time:recent.time-prior.time}
  return {recent,prior,trend}
 }
 function imbalance(points){
  // Confirm the same direction gap in at least two separate runs with
  // comparable distances. Do not pool tiny movements or ambiguous targets.
  const matches=[]
  for(const band of [1,2,3]){
   const subset=points.filter(p=>p.band===band).slice(0,100)
   for(const [a,b] of [[0,1],[2,3]]){
    const pair=arr=>[a,b].map(dir=>summarize(arr.filter(p=>p.dir===dir)))
    const [l,r]=pair(subset)
    if(l.n<20||r.n<20)continue
    const gap=l.accuracy-r.accuracy
    if(Math.abs(gap)<10)continue
    let repeated=0
    for(const run of new Set(subset.map(p=>p.run))){
     const [x,y]=pair(subset.filter(p=>p.run===run))
     if(x.n>=5&&y.n>=5&&(x.accuracy-y.accuracy)*Math.sign(gap)>=5)repeated++
    }
    if(repeated>=2)matches.push({band,dir:gap<0?a:b,gap:Math.abs(gap),repeated})
   }
  }
  return matches.sort((a,b)=>b.gap-a.gap)[0]
 }
 function profile(r){return r.id==='reaction'?'reaction':r.mixed?'mixed':[r.sens,r.dpi,r.raw===true?'raw':r.raw===false?'standard':'unknown'].join('/')}
 function timestamp(r){return r.at??Date.parse(r.date)}
 const performanceValue=r=>r.average??r.score
 function metric(r){
  if(r.id==='reaction')return r.average
  if(r.metrics?.kind==='track')return r.metrics.on
  if(r.metrics?.kind==='single')return r.metrics.accuracy
  const n=parseFloat(r.acc)
  return Number.isFinite(n)?n:null
 }
 function fatigue(rows){
  // Most recent block of comparable runs, separated by at most ten minutes.
  const block=[]
  for(const r of rows){
   if(!r.at||!Number.isFinite(metric(r)))break
   const newer=block.at(-1)
   if(newer&&newer.at-(newer.seconds||0)*1000-r.at>600000)break
   block.push(r)
  }
  if(block.length<6)return null
  const reaction=block[0].id==='reaction'
  const first=block.slice(-3),last=block.slice(0,3)
  const mid=(a,fn)=>median(a.map(fn))
  const start=mid(first,metric),end=mid(last,metric)
  const a=mid(first,performanceValue),b=mid(last,performanceValue)
  const decline=reaction?start>0&&end>=start*1.1:start-end>=5&&a>0&&b<=a*.95
  return {start,end,decline,n:block.length}
 }
 return {Capture,median,rate,pct,ms,summarize,vector,compare,imbalance,profile,timestamp,performanceValue,metric,fatigue,bands,directions}
})()
if(typeof module!=='undefined')module.exports=Insights
