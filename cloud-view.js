function pointBuffer(text,kind,poses=[]){
  const bytes=atob(text), fixed=bytes.length/10
  const n=fixed+poses.reduce((len,pose)=>len+pose.length,0)
  const xyz=new Float32Array(n*3),tag=new Uint8Array(n),section=new Uint8Array(n)
  const normal=new Uint32Array(n),muted=new Uint32Array(n),mark=new Uint32Array(n)
  const word=j=>((bytes.charCodeAt(j)|(bytes.charCodeAt(j+1)<<8))<<16>>16)*.001
  const rgb=(r,g,b)=>Math.min(255,r)|(Math.min(255,g)<<8)|(Math.min(255,b)<<16)
  for(let i=0,j=0;i<fixed;i++,j+=10){
    const x=word(j),y=word(j+2),z=word(j+4)*(kind==='speakers'?-1:1)
    xyz[i*3]=x;xyz[i*3+1]=y;xyz[i*3+2]=z
    const l=tag[i]=bytes.charCodeAt(j+9)
    const r=bytes.charCodeAt(j+6),g=bytes.charCodeAt(j+7),b=bytes.charCodeAt(j+8)
    const light=(r*2+g*5+b)/8
    normal[i]=rgb(r,g,b)
    if(kind==='kitchen'){
      if(l===0||l===3){
        section[i]=y<.055?1:z>.645?2:x< -2.18||x< -1.38&&z< -1.23?3:
          x>2.08&&z<.35?4:0
      }
      const gain=(y<.73&&z< -1.67&&x>-.46&&x<1.04)?1/(1+Math.max(0,light-85)*.009):1
      const f=light*.32
      muted[i]=rgb(37+(r*.46+f)*gain,44+(g*.46+f)*gain,51+(b*.46+f)*gain)
      mark[i]=rgb(6+light*.106,101+light*.45,196+light*.206)
    }else if(kind==='hall'){
      section[i]=y<.066?1:l===2?0:z>2.055?2:x>2.28?4:0
      const noise=(i%7)*2
      normal[i]=rgb(noise+r*.67+light*.25,9+noise+g*.66+light*.25,23+noise+b*.67+light*.23)
    }else{
      section[i]=l?0:y<.028?1:z>.84?2:x< -2.84?3:0
      muted[i]=rgb(160+r*.33,166+g*.33,171+b*.33)
      mark[i]=l===1?rgb(239,113,54):rgb(0,119,197)
    }
  }
  let cursor=fixed
  const ranges=poses.map(points=>{
    const start=cursor
    for(const [x,y,z,r,g,b] of points){
      xyz.set([x,y,z],cursor*3)
      tag[cursor]=1
      normal[cursor++]=rgb(r,g,b)
    }
    return {start,count:cursor-start}
  })
  return {n,fixed,ranges,xyz,tag,section,normal,muted,mark}
}
function cameraFor(view,w,h){
  const {center,yaw,pitch,span,zoom,pan}=view
  const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.sin(pitch),d=Math.cos(pitch)
  const k=w*zoom/span,eye=view.eye
  const u0=w*(.5+pan[0]), v0=h/2+w*pan[1]
  const project=([x,y,z])=>{
    x-=center[0];y-=center[1];z-=center[2]
    const far=z*b-x*a, scale=k/(1+(far*d-y*c)/eye)
    return [u0+scale*(x*b+z*a), v0-scale*(y*d+far*c)]
  }
  const fade=v=>Math.max(0,Math.min(1,(.13-v)*4.3))
  const keep=[1,fade(-c),fade(-b*d),fade(-a*d),fade(a*d)]
  return {a,b,c,d,k,eye,u0,v0,keep,project,center}
}

function pointGL(canvas,cloud){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true})
  if(!gl)return
  const program=gl.createProgram()
  const compile=(type,src)=>{
    const stage=gl.createShader(type)
    gl.shaderSource(stage,src);gl.compileShader(stage)
    if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(stage))
    gl.attachShader(program,stage)
  }
  compile(gl.VERTEX_SHADER,`
    attribute vec3 pos;
    attribute vec3 material;
    attribute vec4 tint;
    uniform vec3 origin;
    uniform vec4 rotation;
    uniform vec4 viewport;
    uniform vec4 radii;
    uniform vec4 visibility;
    uniform vec2 optics;
    varying lowp vec3 color;
    void main(){
      vec3 q=pos-origin;
      float farZ=q.z*rotation.y-q.x*rotation.x;
      float depth=farZ*rotation.w-q.y*rotation.z;
      vec2 uv=vec2(q.x*rotation.y+q.z*rotation.x,q.y*rotation.w+farZ*rotation.z);
      int group=int(material.y);
      float keep=group==0?1.:visibility[group-1];
      if(material.z>=keep){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
      }else{
        float k=optics.x/(1.+depth/optics.y);
        gl_Position=vec4(viewport.xy+uv*viewport.zw*k,(depth-tint.w*.009)/12.,1.);
        gl_PointSize=max(1.68,2.*k*radii[int(material.x)]);
      }
      color=tint.rgb;
    }`)
  compile(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying lowp vec3 color;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      if(dot(uv,uv)>1.)discard;
      gl_FragColor=vec4(color,1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  function bind(name,array,size,type,normalized=false){
    const slot=gl.getAttribLocation(program,name),buf=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buf)
    gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW)
    gl.enableVertexAttribArray(slot)
    gl.vertexAttribPointer(slot,size,type,normalized,0,0)
    return buf
  }
  const attrs=new Float32Array(cloud.n*3)
  for(let i=0;i<cloud.n;i++){
    attrs[i*3]=cloud.tag[i]
    attrs[i*3+1]=cloud.section[i]
    attrs[i*3+2]=((i*73)%997)/997
  }
  bind('pos',cloud.xyz,3,gl.FLOAT)
  bind('material',attrs,3,gl.FLOAT)
  const colors=bind('tint',new Uint8Array(cloud.n*4),4,gl.UNSIGNED_BYTE,true)
  const U=Object.fromEntries(['origin','rotation','viewport','radii','visibility','optics'].map(t=>[t,gl.getUniformLocation(program,t)]))
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0,0,0,0)
  let previous
  return function render(view,camera,shade){
    const {width:w,height:h}=canvas
    const {a,b,c,d,k,eye,u0,v0,center,keep}=camera
    if(previous!==shade){
      gl.bindBuffer(gl.ARRAY_BUFFER,colors)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,new Uint8Array(shade.buffer))
      previous=shade
    }
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(U.origin,center)
    gl.uniform4f(U.rotation,a,b,c,d)
    gl.uniform4f(U.viewport,u0*2/w-1,1-v0*2/h,2/w,2/h)
    gl.uniform4fv(U.radii,view.radii)
    gl.uniform4fv(U.visibility,keep.slice(1))
    gl.uniform2f(U.optics,k,eye)
    gl.drawArrays(gl.POINTS,0,cloud.fixed)
    if(view.pose)gl.drawArrays(gl.POINTS,view.pose.start,view.pose.count)
  }
}

function pointCPU(canvas,cloud){
  const ctx=canvas.getContext('2d')
  const {xyz,fixed,section,tag}=cloud
  let image,depth,buf
  return function render(view,camera,shade){
    const {width:w,height:h}=canvas
    if(image?.width!==w||image?.height!==h){
      image=ctx.createImageData(w,h)
      buf=new Uint32Array(image.data.buffer)
      depth=new Float32Array(w*h)
    }
    buf.fill(0);depth.fill(0)
    const {a,b,c,d,k,eye,u0,v0,center,keep}=camera
    const [cx,cy,cz]=center
    const end=fixed+(view.pose?.count||0)
    for(let j=0;j<end;j++){
      const i=j<fixed?j:view.pose.start+(j-fixed)
      if(((i*73)%997)/997>=keep[section[i]])continue
      const x=xyz[i*3]-cx,y=xyz[i*3+1]-cy,z=xyz[i*3+2]-cz
      const f=z*b-x*a,dist=f*d-y*c,scale=k/(1+dist/eye)
      const u=u0+(x*b+z*a)*scale,v=v0-(y*d+f*c)*scale
      const r=Math.max(.84,view.radii[tag[i]]*scale),rr=r*r
      if(u< -r||v< -r||u>w+r||v>h+r)continue
      const value=20-dist+((shade[i]>>>24) ? .009:0)
      const y0=Math.max(0,Math.ceil(v-r)),y1=Math.min(h-1,Math.floor(v+r))
      const x0=Math.max(0,Math.ceil(u-r)),x1=Math.min(w-1,Math.floor(u+r))
      for(let j=y0;j<=y1;j++){
        const dy=j-v,line=rr-dy*dy
        for(let q=x0,t=j*w+x0;q<=x1;q++,t++){
          const dx=q-u
          if(line>=dx*dx&&depth[t]<value){
            depth[t]=value
            buf[t]=shade[i]|0xff000000
          }
        }
      }
    }
    ctx.putImageData(image,0,0)
  }
}
function pointView(canvas,packed,setup,onView){
  const cloud=pointBuffer(packed,setup.kind,setup.poses)
  const {poses,...section}={eye:24,...setup}
  const parent=canvas.parentElement
  const tools=parent.querySelector('.view-tools')
  const panels=parent.closest('.recital,.teaser,.viewer')
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
  const pointers=new Map(),state=defaults()
  let render,accelerated=false,frame=0,settling=0,mode=-1,shade
  const selectRenderer=()=>{
    const surface=document.createElement('canvas')
    try{
      const draw=pointGL(surface,cloud)
      if(draw){
        const ctx=canvas.getContext('2d')
        accelerated=true
        surface.addEventListener('webglcontextlost',e=>{
          e.preventDefault()
          accelerated=false
          render=pointCPU(canvas,cloud)
          request()
        })
        return (view,cam,palette)=>{
          if(surface.width!==canvas.width||surface.height!==canvas.height){
            surface.width=canvas.width;surface.height=canvas.height
          }
          draw(view,cam,palette)
          ctx.clearRect(0,0,canvas.width,canvas.height)
          ctx.drawImage(surface,0,0)
        }
      }
    }catch(e){accelerated=false}
    return pointCPU(canvas,cloud)
  }
  render=selectRenderer()
  function defaults(){return {yaw:section.yaw,pitch:section.pitch,zoom:1,pan:[0,0]}}
  function paint(){
    frame=0
    const aspect=canvas.clientHeight/canvas.clientWidth
    if(!Number.isFinite(aspect)||!aspect)return
    const busy=!accelerated&&(pointers.size>0||settling)
    const width=Math.round(clamp(canvas.clientWidth*(busy?1.15:2.45),busy?520:900,busy?960:2120))
    const height=Math.round(width*aspect)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
    }
    const view={...section,...state,pose:cloud.ranges[setup.activePose?.()]}
    if(panels.classList.contains("expanded")&&aspect>.94)view.zoom*=1.14
    const elevation=Math.abs(view.pitch)
    const side=Math.abs(Math.sin(section.yaw)),front=Math.abs(Math.cos(section.yaw))
    const initialDepth=section.size[0]*side+section.size[1]*front
    const t=clamp((elevation-Math.abs(section.pitch))/(1.5-Math.abs(section.pitch)),0,1)
    const extent=initialDepth+(Math.hypot(...section.size)-initialDepth)*t*t*(3-2*t)
    const projectedH=section.height*Math.cos(elevation)+Math.sin(elevation)*extent
    view.span=Math.max(section.span,projectedH*1.065/aspect)
    const cam=cameraFor(view,width,height)
    parent.toggleAttribute('data-zoomed',state.zoom>1.03)
    render(view,cam,shade)
    onView?.(cameraFor(view,1000,1000*aspect),aspect)
  }
  function request(){
    if(!frame)frame=requestAnimationFrame(paint)
  }
  function setMode(next){
    if(next!==mode){
      mode=next
      shade=cloud.normal
      if(mode){
        shade=cloud.muted.slice()
        for(let i=0;i<cloud.n;i++){
          const l=cloud.tag[i]
          if((l===1||l===2)&&(mode&l))shade[i]=cloud.mark[i]|0xff000000
        }
      }
    }
    request()
  }
  function rotate(dx,dy){
    state.yaw=(state.yaw+dx)%(2*Math.PI)
    state.pitch=clamp(state.pitch+dy,-1.5,1.5)
    request()
  }
  function pan(dx,dy){
    const limit=.29+.35*state.zoom
    state.pan[0]=clamp(state.pan[0]+dx,-limit,limit)
    state.pan[1]=clamp(state.pan[1]+dy,-limit*.76,limit*.76)
    request()
  }
  function zoom(factor,x=0,y=0){
    const start=state.zoom
    state.zoom=clamp(start*factor,.45,6)
    const ratio=state.zoom/start
    pan((x-state.pan[0])*(1-ratio),(y-state.pan[1])*(1-ratio))
    return ratio!==1
  }
  function reset(){
    Object.assign(state,defaults())
    pointers.clear()
    request()
  }
  function measure(){
    const [p,q]=pointers.values()
    return q?{x:(p.x+q.x)*.5,y:(p.y+q.y)*.5,d:Math.hypot(q.x-p.x,q.y-p.y)}:p
  }
  function coords(clientX,clientY){
    const r=canvas.getBoundingClientRect()
    return {x:(clientX-r.left-r.width/2)/r.width,y:(clientY-r.top-r.height/2)/r.width}
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.button!==1||pointers.size>=2)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,coords(e.clientX,e.clientY))
    if(e.button===1)e.preventDefault()
    canvas.focus({preventScroll:true})
  })
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return
    const previous=measure()
    pointers.set(e.pointerId,coords(e.clientX,e.clientY))
    const point=measure(),dx=point.x-previous.x,dy=point.y-previous.y
    if(pointers.size===2){
      if(previous.d>.005)zoom(point.d/previous.d,previous.x,previous.y)
      pan(dx,dy)
    }else if(e.shiftKey||e.buttons===4)pan(dx,dy)
    else rotate(-dx*5.6,dy*4.4)
  })
  function release(e){
    if(pointers.delete(e.pointerId))request()
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release)
  canvas.addEventListener('wheel',e=>{
    const anchor=coords(e.clientX,e.clientY)
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?300:1)
    if(zoom(Math.exp(clamp(-dy*(e.ctrlKey ? .009 : .0016),-.62,.62)),anchor.x,anchor.y)||panels.classList.contains('expanded'))e.preventDefault()
    clearTimeout(settling)
    settling=setTimeout(()=>{settling=0;request()},140)
  },{passive:false})
  canvas.addEventListener('dblclick',reset)
  canvas.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(step){
      if(e.shiftKey)pan(step[0]*.055,step[1]*.055)
      else rotate(-step[0]*Math.PI/12,-step[1]*Math.PI/12)
    }else if(e.key==='Home'||e.key==='0')reset()
    else if(e.key==='+'||e.key==='=')zoom(1.23)
    else if(e.key==='-')zoom(1/1.23)
    else if(e.key==='f'&&!e.ctrlKey&&!e.metaKey)expand()
    else return
    e.preventDefault()
  })
  const expandButton=tools.querySelector('[data-action=expand]')
  let outside=[]
  function expand(){
    const full=panels.classList.toggle('expanded')
    document.documentElement.classList.toggle('view-open',full)
    if(full){
      let el=panels
      while(el!==document.body){
        for(const sibling of el.parentElement.children)if(sibling!==el&&!sibling.inert&&sibling instanceof HTMLElement){
          sibling.inert=true;outside.push(sibling)
        }
        el=el.parentElement
      }
      canvas.focus({preventScroll:true})
    }else{
      outside.forEach(el=>el.inert=false);outside=[]
      expandButton.focus({preventScroll:true})
    }
    expandButton.title=full?'Close enlarged view':'Enlarge view'
    expandButton.setAttribute('aria-label',expandButton.title)
    expandButton.setAttribute('aria-expanded',String(full))
    request()
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&panels.classList.contains('expanded'))expand()
  })
  tools.querySelector('[data-action=plus]').onclick=()=>zoom(1.3)
  tools.querySelector('[data-action=minus]').onclick=()=>zoom(1/1.3)
  tools.querySelector('[data-action=reset]').onclick=reset
  expandButton.onclick=expand
  new ResizeObserver(request).observe(canvas)
  setMode(setup.mode||0)
  function redraw(){
    if(frame)cancelAnimationFrame(frame)
    paint()
  }
  return {reset,setMode,redraw}
}
