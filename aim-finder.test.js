const test=require('node:test')
const assert=require('node:assert/strict')
const {Session,read,complete,key}=require('./aim-finder.js')
const profile={sens:.35,dpi:800,raw:true}
function flicks(gain=1.1,n=10){
 const session=new Session(profile)
 for(let j=0;j<n;j++){
  let x=0
  const target=j%2?-10:10
  const points=[.02,.08,.18,.31,.45,.64,.8,.93,1].map(f=>f*gain)
  points.push(gain+(1-gain)*.4,1)
  for(let i=0;i<points.length;i++){
   const next=points[i]*target
   session.move(12*i,x,0,next,0,false)
   x=next
  }
  session.shot(130,[{x:target,y:0},{x:target,y:10}],1)
 }
 return session
}
test('A corrected hit can hide an initial overshoot',()=>{
 const s=flicks()
 const r=s.summary(60)
 assert.equal(r.flick.n,10)
 assert.equal(r.flick.value,1.1)
})
test('An undershoot followed by a pause is measured before the correction',()=>{
 const s=new Session(profile)
 for(let i=0;i<10;i++)s.move(10*i,i*.9,0,(i+1)*.9,0,false)
 s.move(150,9,0,10,0,false)
 s.shot(155,[{x:10,y:0}],1)
 assert.equal(s.events[0].observed[0],9)
})
test('Clamped movements and ambiguous clicks contribute no evidence',()=>{
 const s=new Session(profile)
 for(const clipped of [true,false]){
  for(let i=0;i<10;i++)s.move(10*i,i,0,i+1,0,clipped)
  s.shot(110,clipped?[{x:10,y:0}]:[{x:11,y:0},{x:9,y:0}],1)
 }
 assert.equal(s.summary(60).flick.n,0)
})
test('Matching speed with constant lag is neutral at different sampling rates',()=>{
 for(const step of [4,10,16,33]){
  const s=new Session({...profile,tracking:true}),p={x:0,y:0}
  for(let at=0;at<=2600;at+=step){
   p.x=at*.01
   s.frame(at,p.x-1.5,0,[p])
  }
  assert.ok(Math.abs(s.summary(60).track.value-1)<1e-8)
 }
})
test('Tracking samples break across invisible intervals, stalls and reversals',()=>{
 const s=new Session({...profile,tracking:true}),p={x:0,y:0}
 for(let i=0;i<=120;i++){
  p.x=(i%12)*.16
  p.hidden=i%19===0
  s.frame(i*10,p.x,0,[p])
 }
 assert.equal(s.summary(60).track.n,0)
})
test('Sustained speed bias produces a bounded trial',()=>{
 const store={}
 for(let k=0;k<7;k++){
  const s=new Session({...profile,tracking:true}),p={x:0,y:0}
  for(let at=0;at<=2000;at+=10){
   p.x=at*.01
   s.frame(at,p.x*.85,0,[p])
  }
  complete(store,s,60)
 }
 assert.equal(read(store,profile).proposed,.367)
})
test('Only qualifying completed runs count, and history is profile-specific',()=>{
 const store={}
 assert.equal(complete(store,flicks(1.1,7),60).accepted,false)
 for(let k=0;k<6;k++)complete(store,flicks(),60)
 assert.equal(read(store,profile).reason,'collect')
 complete(store,flicks(),60)
 const saved=JSON.parse(JSON.stringify(store))
 assert.equal(read(saved,profile).reason,'lower')
 for(const diff of [{dpi:1600},{sens:.34},{raw:false}])assert.equal(read(saved,{...profile,...diff}).elapsed,0)
 assert.equal('events' in saved[key(profile)].rows[0],false)
})
test('History stays capped while the 7-minute clock keeps advancing',()=>{
 const store={}
 for(let k=0;k<105;k++)complete(store,flicks(),60)
 assert.equal(read(store,profile).checkpoint,105*60)
 assert.equal(store[key(profile)].rows.length,100)
})
