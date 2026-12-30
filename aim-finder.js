// SoulStrife's in-memory sampler. All positions are angular, never screen pixels.
// Discard cursor paths after each attempt. Only the summary survives a run.
const AimFinder = (() => {
  const model = typeof module !== 'undefined' ? require('./sensitivity-study/model.js') : Study

  function firstStop(path, dx, dy) {
    const origin=path[0], length=Math.hypot(dx,dy)
    let peak=0, best=0, farthest=0
    for(let i=1;i<path.length;i++){
      const p=path[i], prev=path[i-1]
      const progress=((p.x-origin.x)*dx+(p.y-origin.y)*dy)/length
      const dt=p.at-prev.at
      const speed=Math.hypot(p.x-prev.x,p.y-prev.y)/Math.max(dt,1)
      const reached=best>=Math.max(2,length*.5)&&prev.at-origin.at>=48
      if(reached){
        if(dt>=32)return prev
        if(best-progress>Math.max(.14,length*.012))return path[farthest]
        // Detect a speed minimum before a same-direction correction.
        if(peak>.04 && speed<peak*.18){
          for(let j=i+1;j<path.length;j++){
            const q=path[j], duration=q.at-prev.at
            if(duration<20)continue
            if(Math.hypot(q.x-prev.x,q.y-prev.y)/duration<peak*.18)return prev
            break
          }
        }
      }
      if(progress>best){best=progress;farthest=i}
      // The first delta has no measured start time. Estimate peak over a real interval.
      let j=i-1
      while(j>1&&p.at-path[j].at<12)j--
      const span=p.at-path[j].at
      if(j>0&&span>=8)peak=Math.max(peak,Math.hypot(p.x-path[j].x,p.y-path[j].y)/span)
    }
    return path[path.length-1]
  }

  class Session {
    constructor({sens,dpi,raw,tracking,moving=false}){
      this.profile={sens,dpi,raw}
      this.tracking=tracking
      this.moving=moving
      this.events=[]
      this.invalid=0
      this.clear()
    }
    clear(){
      this.path=[]
      this.frames=[]
      this.cut=false
      this.segment=null
    }
    move(at,x0,y0,x,y,clipped){
      if(clipped)this.cut=true
      if(this.tracking||this.cut||(x===x0&&y===y0))return
      let path=this.path
      // Ignore preparatory mouse jitter before launching a flick.
      if(path.length){
        const first=path[0],last=path.at(-1)
        if(at-last.at>65&&Math.hypot(last.x-first.x,last.y-first.y)<1)path.length=0
      }
      if(!path.length)path.push({at,x:x0,y:y0})
      if(at-path[0].at>650){
        if(Math.hypot(x0-path[0].x,y0-path[0].y)>=1){this.cut=true;return}
        path.length=0
        this.frames=[]
        path.push({at,x:x0,y:y0})
      }
      const last=path.at(-1)
      // Bin high-polling-rate input without changing the actual turn.
      if(path.length>1 && at-path[path.length-2].at<8){
        last.x=x;last.y=y;last.at=at
      }else path.push({at,x,y})
    }
    frame(at,x,y,targets){
      if(!this.tracking){
        if(this.moving&&this.path.length&&!this.cut){
          this.frames.push({at,points:targets.map(p=>({ref:p,x:p.x,y:p.y}))})
        }
        return
      }
      const p=targets[0],s=this.segment
      if(!p||p.hidden||this.cut||Math.hypot(x-p.x,y-p.y)>6){
        this.segment=null
        this.cut=false
        return
      }
      const start=()=>{this.segment={at,x,y,tx:p.x,ty:p.y,lastX:p.x,lastY:p.y,lastAt:at,ref:p}}
      if(!s||p!==s.ref||at-s.lastAt>80){start();return}
      const dx=p.x-s.lastX,dy=p.y-s.lastY
      const ax=s.lastX-s.tx,ay=s.lastY-s.ty
      // A teleport, halt or change of direction invalidates this speed comparison.
      if(dx*ax+dy*ay<0||Math.hypot(dx,dy)<.00001||Math.hypot(dx,dy)>0.16*(at-s.lastAt)+.1){
        start()
        return
      }
      s.lastX=p.x;s.lastY=p.y;s.lastAt=at
      if(at-s.at>=200){
        this.events.push({kind:'track',ms:at-s.at,expected:[p.x-s.tx,p.y-s.ty],observed:[x-s.x,y-s.y]})
        start()
      }
    }
    shot(at,targets,radius){
      const {path,frames,cut}=this
      this.clear()
      this.invalid++
      if(cut||path.length<3||at-path.at(-1).at>160)return
      const a=path[0],end=path.at(-1)
      const candidates=targets.filter(p=>!p.hidden).map(p=>({
        p,dist:Math.hypot(p.x-end.x,p.y-end.y)
      })).sort((u,v)=>u.dist-v.dist)
      if(!candidates.length)return
      const {p,dist}=candidates[0]
      const dx=p.x-a.x,dy=p.y-a.y,distance=Math.hypot(dx,dy)
      if(distance<3||dist>Math.max(radius,Math.min(5,distance*.25)))return
      if(candidates[1]&&candidates[1].dist-dist<Math.max(.5,radius*.5))return
      const stop=firstStop(path,dx,dy)
      let target=p
      if(this.moving){
        // Match a moving target to its displayed location at the first stop.
        const frame=frames.findLast(f=>f.at<=stop.at)
        if(!frame||stop.at-frame.at>60)return
        target=frame.points.find(q=>q.ref===p)
        if(!target)return
      }
      this.events.push({kind:'flick',ms:stop.at-a.at,expected:[target.x-a.x,target.y-a.y],observed:[stop.x-a.x,stop.y-a.y]})
      this.invalid--
      return {outside:Math.hypot(stop.x-target.x,stop.y-target.y)>radius}
    }
    summary(seconds){
      const row=model.summarize({...this.profile,seconds,events:this.events})
      row.rejected+=this.invalid
      return row
    }
  }

  function key({sens,dpi,raw}){return [sens,dpi,raw?'raw':'standard'].join('/')}
  function read(store,profile){
    const group=store?.[key(profile)]
    const elapsed=group?.elapsed||0
    const result=group?.review||model.evaluate(group?.rows||[],profile.sens,elapsed,0)
    return {...result,elapsed,next:model.period-elapsed%model.period}
  }
  function complete(store,session,seconds){
    const row=session.summary(seconds)
    const id=key(session.profile)
    const accepted=row.flick.value!==null||row.track.value!==null
    const group=store[id]||{elapsed:0,rows:[]}
    const before=group.elapsed
    if(accepted){
      group.rows.push(row)
      if(group.rows.length>100)group.rows.shift()
      group.elapsed+=seconds
      if(Math.floor(group.elapsed/model.period)>Math.floor(before/model.period)){
        group.review=model.evaluate(group.rows,row.sens,group.elapsed,group.elapsed)
      }
      // Preserve recent settings for reversing a trial without storing raw input.
      delete store[id]
      store[id]=group
      if(Object.keys(store).length>8)delete store[Object.keys(store)[0]]
    }
    return {accepted,n:row.flick.n+row.track.n,report:read(store,session.profile)}
  }
  return {Session,read,complete,key}
})()
if(typeof module!=='undefined')module.exports=AimFinder
