const stereoLevels=[[4, 4, 4, 4, 4, 6, 9, 9, 9, 8, 8, 63, 100, 89, 90, 90, 87, 63, 44, 23, 21, 15, 33, 83, 96, 88, 91, 89, 84, 58, 36, 22, 21, 13, 47, 92, 92, 89, 90, 89, 81, 51, 31, 21, 20, 12, 53, 96, 90, 90, 90, 89, 75, 48, 28, 21, 18, 10, 62, 100, 89, 91, 90, 89, 66, 46, 24, 21, 16, 22, 76, 99, 88, 91, 90, 86, 61, 41, 22, 21, 14, 42, 87, 94, 88, 91, 89, 83, 55, 33, 21, 21, 12, 8, 8, 6, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 45, 76, 73, 77, 70, 74, 75, 72, 73, 79, 79, 76, 76, 73, 78, 88, 89, 86, 89, 80, 83, 97, 90, 83, 81, 75, 81, 94, 84, 81, 81, 82, 87, 88, 92, 83, 91, 88, 83, 88, 97, 86, 96, 91, 88, 90, 100, 87, 96, 81, 80, 77, 82, 81, 85, 80, 84, 72, 74, 80, 87, 91, 84, 86, 87, 90, 83, 92, 74, 79, 80, 74, 68, 67, 74, 71, 64, 63, 74, 76, 81, 77, 76, 82, 75, 73, 71, 78, 81, 75, 72, 72, 80, 86, 77, 79, 96, 78, 83, 72, 68, 74, 79, 88, 91, 86, 82, 81, 89, 80, 49, 27, 20, 14, 9, 7, 6, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4]]
const recording=document.getElementById('recording')
const listen=document.getElementById('listen')
const sourceTitle=document.getElementById('device')
const slider=document.getElementById('seek')
const bars=document.getElementById('bars')
const timer=document.getElementById('elapsed')
const scan=document.getElementById('scan')
const titles=['Microwave','Dishwasher']
let sourceIndex=0
function progressStudy(){
  const t=recording.ended?0:recording.currentTime
  const T=Number.isFinite(recording.duration)?recording.duration:11.5
  const format=v=>'0:'+String(Math.floor(v)).padStart(2,'0')
  slider.value=1000*t/T
  slider.setAttribute('aria-valuetext', format(t)+' of '+format(T))
  timer.textContent=format(t)+' / '+format(T)
  Array.from(bars.children).forEach((bar,i)=>bar.classList.toggle('lit',i<bars.childElementCount*t/T))
  listen.querySelector('use').setAttribute('href',recording.paused?'#Play':'#Pause')
  listen.setAttribute('aria-label',(recording.paused?'Play ':'Pause ')+titles[sourceIndex].toLowerCase()+' recording')
}
async function listenStudy(){
  document.querySelectorAll('audio').forEach(x=>{if(x!==recording)x.pause()})
  try{await recording.play()}catch(error){
    if(error.name!=='AbortError')sourceTitle.textContent='Audio unavailable'
  }
}
const study=document.querySelector('.study')
const modes=document.querySelectorAll('.study-options button')
const applianceAnchors=[[1.174,1.625,.416],[-.976,.483,.142]]
const layer=document.getElementById('tagLayer')
const tag=layer.querySelector('g'),nameTag=tag.querySelector('text')
function placeTag(camera,aspect){
  const h=1000*aspect
  const [x,y]=camera.project(applianceAnchors[sourceIndex])
  const visible=study.dataset.display==='mask' && !study.hasAttribute('data-zoomed')
    && camera.b*camera.d>.35 && x>25 && x<975 && y>55 && y<h-90 && h>345
  tag.style.display=visible?'':'none'
  if(!visible)return
  layer.setAttribute('viewBox','0 0 1000 '+h)
  const font=Math.min(34,Math.max(17,13800/scan.clientWidth))
  const right=sourceIndex===0
  const ty=right?Math.max(29,font,y-225):Math.min(y+190,h-Math.max(100,font*4.3))
  const tx=right?986:14
  nameTag.textContent=titles[sourceIndex]
  nameTag.setAttribute('text-anchor',right?'end':'start')
  nameTag.setAttribute('x',tx)
  nameTag.setAttribute('y',ty)
  nameTag.setAttribute('font-size',font)
  const end=tx+(right?-1:1)*(nameTag.getComputedTextLength()+11)
  const bend=end+(right?-1:1)*31
  tag.querySelectorAll('path').forEach(p=>p.setAttribute('d','M'+x+' '+y+' L'+bend+' '+ty+' H'+end))
  const dot=tag.querySelector('circle')
  dot.setAttribute('cx',x)
  dot.setAttribute('cy',y)
}
const kitchenView=pointView(scan,kitchenPoints,{
  kind:'kitchen',center:[-.10,1.13,-.79],span:6.68,height:2.48,size:[4.5,3.43],yaw:.36,pitch:.44,
  eye:24,radii:[.0146,.0128,.0128,.021],mode:1
},placeTag)
function displayMode(mode='mask'){
  const key=titles[sourceIndex].toLowerCase()
  const show=mode==='mask'
  study.dataset.source=key
  study.dataset.display=mode
  modes.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.display===mode))
  kitchenView.setMode(show?sourceIndex+1:0)
  const hint=show?'The '+key+' is active. Blue points indicate its instance mask.':'The '+key+' is active. The listener remains in the same position for both recordings.'
  scan.setAttribute('aria-label','Kitchen point cloud. '+hint)
  document.getElementById('viewHint').textContent=hint
}
modes.forEach(btn=>btn.addEventListener('click',()=>displayMode(btn.dataset.display)))
function setStudy(i){
  const resume=!recording.paused
  recording.pause()
  sourceIndex=i
  const key=titles[i].toLowerCase()
  displayMode(study.dataset.display)
  recording.src=key+'.mp3'
  sourceTitle.textContent=titles[i]
  document.querySelector('#clipNumber').textContent=(i+1)+' / 2'
  bars.innerHTML=stereoLevels[i].map(v=>'<i style="height:'+v+'%"></i>').join('')
  progressStudy()
  if(resume)listenStudy()
}
listen.onclick=()=>recording.paused?listenStudy():recording.pause()
document.getElementById('backClip').onclick=document.getElementById('nextClip').onclick=()=>setStudy(1-sourceIndex)
for(const key of ['timeupdate','loadedmetadata','play','pause','ended'])recording.addEventListener(key,progressStudy)
slider.oninput=()=>{
  if(!Number.isFinite(recording.duration))return
  const fraction=slider.value/slider.max
  recording.currentTime=fraction===1?Math.max(0,recording.duration-.1):recording.duration*fraction
}
document.addEventListener('play',e=>{if(e.target!==recording)recording.pause()},true)
setStudy(0)
