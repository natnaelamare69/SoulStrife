// Independent behavioral model. No Aimlabs code, coefficients, or user data.
const Study = (() => {
  const period = 420
  const median = values => {
    if (!values.length) return null
    const sorted = [...values].sort((a,b) => a-b)
    const mid = Math.floor(sorted.length/2)
    return (sorted[mid]+sorted[sorted.length-1-mid])/2
  }

  // Expected and observed are [yaw,pitch] displacements in degrees, over the same interval.
  function gain(event) {
    const {expected,observed,kind,ms} = event
    if (![expected,observed].every(v => Array.isArray(v) && v.length===2 && v.every(Number.isFinite))) return null
    if (!Number.isFinite(ms) || event.hidden || event.reversal || event.ambiguous || event.clipped) return null
    if (kind==='flick') {
      if (ms<50 || ms>500) return null
    } else if (kind==='track') {
      if (ms<150 || ms>400) return null
    } else return null
    const [x,y] = expected, [u,v] = observed
    const distance2 = x*x+y*y
    if (distance2 < (kind==='flick'?9:1)) return null
    const along = (u*x+v*y)/distance2
    const across = Math.abs(u*y-v*x)/distance2
    if (!Number.isFinite(along) || across>0.2 || along<0.5 || along>1.5) return null
    return along
  }

  // Store one robust estimate for each run, so high sample rates cannot dominate.
  function summarize(run) {
    const groups = {flick:[],track:[]}
    let rejected=0
    for (const event of run.events) {
      const value=gain(event)
      if(value===null) rejected++
      else groups[event.kind].push(value)
    }
    const {seconds,sens,dpi}=run
    return {seconds,sens,dpi,rejected, ...Object.fromEntries(Object.entries(groups).map(([key,values]) =>
      [key,{n:values.length, value:values.length>=8?median(values):null}]))}
  }

  // Input is chronological. Evaluate at the end of the first qualifying run to cross each checkpoint.
  function analyze(runs,{sens,dpi}) {
    if(!Number.isFinite(sens)||sens<0.001||sens>10||!Number.isInteger(dpi)||dpi<1) throw RangeError('Check sensitivity and DPI')
    const history=[]
    let elapsed=0,checkpoint=0,used=[]
    for(const run of runs) {
      if(run.sens!==sens || run.dpi!==dpi || !Number.isFinite(run.seconds) || run.seconds<=0) continue
      const row=summarize(run)
      if(row.flick.value===null && row.track.value===null) continue
      history.push(row)
      elapsed+=row.seconds
      if(Math.floor(elapsed/period)>Math.floor(checkpoint/period)){
        checkpoint=elapsed
        used=history.slice(-100)
      }
    }
    return evaluate(checkpoint?used:history.slice(-100),sens,elapsed,checkpoint)
  }

  // Shared with live training, which persists summaries only.
  function evaluate(snapshot,sens,elapsed,checkpoint){
    function signal(key){
      const values=snapshot.map(r=>r[key].value).filter(v=>v!==null)
      const center=median(values)
      const direction=center===null||Math.abs(center-1)<0.025?0:Math.sign(center-1)
      const consistent=values.filter(v=>Math.abs(v-1)>=0.025 && Math.sign(v-1)===direction).length
      const ready=values.length>=3
      return {runs:values.length,center,direction,ready,unstable:ready && (direction?consistent/values.length<0.7:median(values.map(v=>Math.abs(v-1)))>0.05)}
    }
    const flick=signal('flick'),track=signal('track')
    const signals=[flick,track].filter(s=>s.ready)
    let reason,proposed=sens
    if(!checkpoint) reason='collect'
    else if(!signals.length) reason='sparse'
    else if(signals.some(s=>s.unstable)) reason='unstable'
    else if(signals.every(s=>!s.direction)) reason='balanced'
    else if(signals.length===2 && flick.direction!==track.direction) reason='mixed'
    else {
      // Geometric mean of available gains, followed by a half-strength inverse correction.
      const logGain=signals.reduce((sum,s)=>sum+Math.log(s.center),0)/signals.length
      const factor=Math.min(1.05,Math.max(0.95,Math.exp(-0.5*logGain)))
      const limit=Math.floor(sens*0.05*1000+1e-8)
      const delta=Math.max(-limit,Math.min(limit,Math.round(sens*(factor-1)*1000)))
      proposed=Math.min(10,Math.max(0.001,Math.round(sens*1000+delta)/1000))
      reason=proposed===sens?'limit':proposed<sens?'lower':'raise'
    }
    return {elapsed,checkpoint,window:snapshot.length,flick,track,reason,proposed,
      next:period-elapsed%period,rejected:snapshot.reduce((sum,r)=>sum+r.rejected,0)}
  }

  // Deterministic test fixture. Tracking intervals are 250 ms each, never per-frame votes.
  function example({sens,dpi,flickGain,trackGain,count,scatter=0}){
    return Array.from({length:count},(_,i)=>{
      const kind=i%2===0?'flick':'track'
      const base=(kind==='flick'?flickGain:trackGain)+[1,-1,-1,1][i%4]*scatter
      const events=Array.from({length:40},(_,j)=>{
        const angle=(i+j)*Math.PI/4
        const length=kind==='flick'?12:4
        const g=base+((j%10)-4.5)*.006
        const expected=[length*Math.cos(angle),length*Math.sin(angle)]
        return {kind,ms:kind==='flick'?165:250,expected,observed:expected.map(n=>g*n)}
      })
      events.push({kind,ms:175,expected:[8,0],observed:[0,0],hidden:true})
      return {seconds:60,sens,dpi,events}
    })
  }
  return {gain,summarize,analyze,example,evaluate,period}
})()
if(typeof module!=='undefined')module.exports=Study
