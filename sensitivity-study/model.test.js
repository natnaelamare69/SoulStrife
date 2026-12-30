const test=require('node:test')
const assert=require('node:assert/strict')
const {gain,analyze,example}=require('./model')
const profile={sens:.35,dpi:800}
const generate=(flickGain=1,trackGain=1,count=7,scatter=0)=>example({...profile,flickGain,trackGain,count,scatter})
const assess=runs=>analyze(runs,profile)
test('Measures along the intended direction even on negative axes',()=>{
 const event={kind:'flick',ms:150,expected:[-3,-4],observed:[-3.3,-4.4]}
 assert.equal(gain(event),1.1)
 assert.equal(gain({...event,observed:[-2.7,-3.6]}),.9)
})
test('Rejects invalid, sideways, tiny, obscured and reversed samples',()=>{
 const event={kind:'track',ms:250,expected:[2,0],observed:[2,0]}
 for(const patch of [{ms:0},{expected:[0,0]},{observed:[2,1]},{hidden:true},{ambiguous:true},{reversal:true},{clipped:true},{observed:[NaN,0]}])assert.equal(gain({...event,...patch}),null)
})
test('No recommendation before 420 qualified seconds',()=>{
 const rows=generate(1.1,1.1)
 rows[0].seconds=59
 assert.equal(assess(rows).reason,'collect')
 rows[0].seconds=60
 assert.equal(assess(rows).reason,'lower')
})
test('Consistent gain errors produce opposite bounded corrections',()=>{
 assert.equal(assess(generate(1.25,1.25)).proposed,.333)
 assert.equal(assess(generate(.75,.75)).proposed,.367)
 assert.equal(assess(generate(1.08,1.08)).proposed,.337)
})
test('No change on ordinary variation, disagreement or erratic runs',()=>{
 for(const [rows,reason] of [[generate(1.01,.99),'balanced'],[generate(1.1,.9),'mixed'],[generate(1.1,1),'mixed'],[generate(1,1,14,.15),'unstable']]){
  const result=assess(rows)
  assert.equal(result.reason,reason)
  assert.equal(result.proposed,.35)
 }
})
test('A single discipline suffices, but one long run does not',()=>{
 const flicks=generate(.92,1,14).filter((_,i)=>i%2===0)
 assert.equal(assess(flicks).reason,'raise')
 assert.equal(assess([{...flicks[0],seconds:420}]).reason,'sparse')
})
test('Exclude mismatched profiles and failed samples',()=>{
 const rows=generate()
 rows[0].dpi=1600;rows[1].sens=.25;rows[2].events=[]
 assert.equal(assess(rows).elapsed,240)
})
test('Use the previous checkpoint until a new one completes',()=>{
 const result=assess([...generate(1.1,1.1),...generate(.8,.8,6)])
 assert.equal(result.window,7)
 assert.equal(result.elapsed,780)
 assert.equal(result.reason,'lower')
})
test('Only the most recent 100 qualifying runs enter a checkpoint',()=>{
 const result=assess([...generate(1.15,1.15,110),...generate(.9,.9,100)])
 assert.equal(result.window,100)
 assert.equal(result.reason,'raise')
 assert.equal(result.rejected,100)
})
test('A single exceptional run cannot dominate',()=>{
 const rows=generate(1.08,1.08)
 rows[0]=generate(.7,.7)[0]
 assert.equal(assess(rows).reason,'lower')
})
