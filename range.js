// Mouse counts turn the camera in degrees. Only projection uses render pixels.
const RangeView=(()=>{
 const yawPerCount=.07
 const presets=['1280x720','1366x768','1600x900','1920x1080','2560x1440','3840x2160',
  '1024x768','1280x960','1440x1080','1280x1024','1280x800','1680x1050','1920x1200','3440x1440']
 const degrees=(counts,sens)=>counts*yawPerCount*sens
 const focalLength=width=>width/(2*Math.tan(51.5*Math.PI/180))
 const gridStep=(width,density)=>width/24*[.68,1,1.45][density]
 const valid=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>=640&&w<=4096&&h>=360&&h<=2160&&w>=h
 function dimensions(setting){
  if(typeof setting!=='string'||!/^\d+x\d+$/.test(setting))return null
  const [width,height]=setting.split('x').map(Number)
  return valid(width,height)?{width,height}:null
 }
 function layout(setting,windowWidth,windowHeight,ratio=1){
  const {width,height}=dimensions(setting)??{
   width:Math.max(1,Math.round(windowWidth*ratio)),
   height:Math.max(1,Math.round(windowHeight*ratio))
  }
  // CSS object-fit: contain uses the same scale on both axes.
  const pixelsPerUnit=Math.max(width/Math.max(1,windowWidth),height/Math.max(1,windowHeight))
  return {width,height,pixelsPerUnit}
 }
 return {presets,degrees,focalLength,gridStep,dimensions,layout}
})()
if(typeof module!=='undefined')module.exports=RangeView

// The grid follows mouse movement. Cache the light falloff so it isn't rebuilt each frame.
let rangeBase
function gridBase(w,h){
 if(rangeBase?.width===w&&rangeBase.height===h)return rangeBase
 rangeBase=document.createElement('canvas')
 rangeBase.width=w
 rangeBase.height=h
 const ctx=rangeBase.getContext('2d')
 const light=ctx.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,Math.hypot(w,h)*.56)
 light.addColorStop(0,'#252e3b')
 light.addColorStop(.62,'#19202a')
 light.addColorStop(1,'#0e1117')
 ctx.fillStyle=light
 ctx.fillRect(0,0,w,h)
 return rangeBase
}
function paintGrid(ctx,w,h,dx=0,dy=0,density=data.gridSize??1,contrast=data.gridContrast??35){
 if(!w||!h)return
 ctx.save()
 if(ctx===c)ctx.drawImage(gridBase(w,h),0,0)
 else{
  ctx.fillStyle='#212934'
  ctx.fillRect(0,0,w,h)
 }
 // Keep a fixed number of grid cells across the horizontal field of view.
 const projected=ctx===c&&projectedRange
 const step=projected?RangeView.gridStep(w,density):Math.round(Math.min(78,Math.max(32,w/18))*[.68,1,1.45][density])
 const repeat=step*3
 const sx=Math.round((w/2-dx)%repeat)-repeat+.5
 const sy=Math.round((h/2-dy)%repeat)-repeat+.5
 ctx.lineWidth=projected?pixelsPerUnit:1
 ctx.strokeStyle='#a9c3df'
 ctx.globalAlpha=contrast*.0034
 ctx.beginPath()
 for(let x=sx;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h)}
 for(let y=sy;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y)}
 ctx.stroke()
 ctx.globalAlpha=contrast*.007
 ctx.beginPath()
 for(let x=sx;x<w;x+=repeat)for(let y=sy;y<h;y+=repeat){
  ctx.moveTo(x-3,y);ctx.lineTo(x+3,y)
  ctx.moveTo(x,y-3);ctx.lineTo(x,y+3)
 }
 ctx.stroke()
 ctx.restore()
}
