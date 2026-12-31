const test=require('node:test')
const assert=require('node:assert/strict')
const {presets,degrees,focalLength,gridStep,dimensions,layout}=require('./range')
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' differs from '+expected)

test('Auto follows the browser viewport and display scaling',()=>{
 assert.deepEqual(layout('auto',1280,800,1.25),{width:1600,height:1000,pixelsPerUnit:1.25})
 assert.deepEqual(layout(undefined,1920,1080),{width:1920,height:1080,pixelsPerUnit:1})
 assert.equal(layout('auto',1365,768,1.25).width,1706)
})

test('Fixed render sizes fit the window without stretching, including at high DPI',()=>{
 for(const ratio of [1,1.25,2]){
  const narrow=layout('1280x960',1920,1080,ratio)
  close(narrow.width/narrow.pixelsPerUnit,1440)
  close(narrow.height/narrow.pixelsPerUnit,1080)
  const wide=layout('1920x1080',1280,960,ratio)
  close(wide.width/wide.pixelsPerUnit,1280)
  close(wide.height/wide.pixelsPerUnit,720)
 }
})

test('All presets and custom sizes preserve the turn, horizontal FOV and grid motion',()=>{
 const turn=degrees(100,.35)
 close(turn,2.45)
 close(degrees(-47,.35),-1.1515)
 for(const setting of [...presets,'1540x920']){
  const {width}=dimensions(setting)
  const focal=focalLength(width)
  close(2*Math.atan(width/(2*focal))*180/Math.PI,103)
  const angle=turn*Math.PI/180
  close(focal*Math.tan(angle)/width,.5*Math.tan(angle)/Math.tan(51.5*Math.PI/180))
  for(const density of [0,1,2]){
   close(angle*focal/gridStep(width,density),angle*focalLength(1920)/gridStep(1920,density))
  }
 }
})

test('Invalid saved dimensions fall back to the viewport',()=>{
 for(const invalid of ['auto',null,'100x100','1080x1920','1920x.5','8000x4000','1920x1080x3']){
  assert.equal(dimensions(invalid),null)
  assert.deepEqual(layout(invalid,1600,900),layout('auto',1600,900))
 }
})
