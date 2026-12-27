const figure=document.querySelector('.recital')
const clips=Array.from(figure.querySelectorAll('audio'))
const places=Array.from(figure.querySelectorAll('.environments button'))
const transport=document.querySelector('#sound')
const scrub=document.querySelector('#position')
const message=document.querySelector('#problem')
const reflect=document.querySelector('#reflect')
const graphic=figure.querySelector('.acoustics')
const room=document.querySelector('#room')
let seat=0, reflections=true, track=clips[0], camera
let paths=[],canvasAspect=.77
function diagram(view=camera,aspect=canvasAspect){
  canvasAspect=aspect
  graphic.setAttribute("viewBox","0 0 1000 "+(aspect*1000))
  camera=view
  const {project}=view
  const {listener,wall,times,length}=acoustics.seats[places[seat].id]
  const source=acoustics.source
  const [s,b,e]=[source,wall,listener].map(project)
  const line=(points,color,dash)=>`<path d="M${points.join('L')}" stroke="white" stroke-opacity=".89" stroke-width="7"/><path d="M${points.join('L')}" stroke="${color}" stroke-width="${dash?3.7:4.6}" ${dash?'stroke-dasharray="9 10"':''}/>`
  const dot=(p,r,color)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" stroke="white" stroke-width="3.4" fill="${color}"/>`
  const direction=(a,b,t)=>{
    const orient=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
    return `translate(${a[0]+t*(b[0]-a[0])} ${a[1]+t*(b[1]-a[1])}) rotate(${orient})`
  }
  const arrow=(a,b,t,color)=>`<path transform="${direction(a,b,t)}" d="M-9 -8L10 0L-9 8L-5 0Z" stroke="white" stroke-width="3" paint-order="stroke" fill="${color}"/>`
  const direct='#0077bb',echo='#16477c'
  let arcs=''
  for(const radius of [.24,.41,.58,.75]){
    let points=[]
    for(let i=-20;i<=20;i++){
      const angle=.33+i*.055
      points.push(project([source[0]+radius*Math.sin(angle),source[1],source[2]-radius*Math.cos(angle)]))
    }
    arcs+=`<path d="M${points.join('L')}" stroke="#f4fcff" stroke-width="6" opacity=".66"/><path d="M${points.join('L')}" stroke="#019edb" stroke-width="3.6"/>`
  }
  graphic.innerHTML=`<g class="fronts">${arcs}</g>`+
    (reflections?line([s,b,e],echo,true)+arrow(s,b,.66,echo)+dot(b,7.5,echo):'')+
    line([s,e],direct,false)+arrow(s,e,.75,direct)+dot(s,11,'#00a9e6')+
    dot(e,8.4,'#112d57')+dot(e,2.2,'white')+
    '<circle class="traveller" r="6.2" fill="#01b5ef" stroke="#fff" stroke-width="2"/>'+
    (reflections?'<circle class="traveller" r="6" fill="#12396e" stroke="#fff" stroke-width="2"/>':'')
  const first=Math.hypot(...source.map((v,i)=>v-wall[i]))
  paths=Array.from(graphic.querySelectorAll('.traveller'),(el,i)=>({el,points:i?[source,wall,listener]:[source,listener],first:i?first:length[0],distance:length[i]}))
  figure.classList.toggle('direct-only',!reflections)
  const legendKey=seat+'-'+reflections
  if(figure.dataset.acoustics===legendKey){positionDots();return}
  figure.dataset.acoustics=legendKey
  document.querySelector('#arrival').textContent=times[0].toFixed(1)+' ms'
  document.querySelector('#bounce').textContent=reflections?times[1].toFixed(1)+' ms':'off'
  room.setAttribute('aria-label','Living room point cloud. Sound from the TV reaches the '+places[seat].id+' in '+times[0]+' milliseconds.'+(reflections?' The side-wall reflection arrives after '+times[1]+' milliseconds.':''))
  positionDots()
}
function seatedListener({cushion,listener,forward}){
  const points=[]
  const [cx,cy,cz]=cushion,[s,,c]=forward
  const coat=[37,145,208],navy=[28,64,108],porcelain=[196,226,245],phones=[12,39,79]
  function shell(x,y,z,a,b,d,tilt,colour,count){
    const ca=Math.cos(tilt),sa=Math.sin(tilt)
    for(let j=0;j<count;j++){
      const l=1-(2*j+1)/count,r=Math.sqrt(1-l*l)
      const u=r*Math.cos(j*2.39996323),v=r*Math.sin(j*2.39996323)
      const X=x+a*u,Y=y+b*l*ca-d*v*sa,Z=z+b*l*sa+d*v*ca
      const k=.87+.15*(l*ca-v*sa)+.08*u+.03*Math.sin(j*37.19)
      points.push([cx+c*X+s*Z,cy+Y,cz-s*X+c*Z,...colour.map(v=>Math.round(v*k))])
    }
  }
  const ear=listener[1]-cy
  shell(0,.111,0,.183,.127,.14,0,navy,980)
  shell(0,.30,-.027,.18,.256,.131,-.09,coat,1970)
  shell(0,.463,-.035,.214,.101,.12,0,coat,1200)
  shell(0,.554,-.02,.064,.086,.064,.25,porcelain,410)
  shell(0,ear,0,.096,.126,.108,0,porcelain,1080)
  shell(0,ear+.038,-.024,.102,.102,.10,-.14,navy,1030)
  for(const side of [-1,1]){
    shell(.10*side,ear,0,.026,.055,.043,0,phones,280)
    shell(.12*side,ear,0,.012,.035,.032,0,coat,180)
    shell(.20*side,.348,.003,.061,.173,.064,-.28,coat,720)
    shell(.186*side,.195,.148,.056,.157,.053,-1.23,coat,780)
    shell(.157*side,.154,.291,.045,.077,.035,-1.22,porcelain,320)
    shell(.108*side,.088,.218,.088,.278,.093,1.53,navy,1150)
    shell(.114*side,-.163,.471,.067,.245,.073,-.08,navy,1030)
    shell(.114*side,.062-cy,.547,.077,.058,.148,0,phones,690)
  }
  return points
}

const roomView=pointView(room,hallPoints,{
  poses:places.map(p=>seatedListener(acoustics.seats[p.id])),activePose:()=>seat,
  kind:'hall',center:[0,1.18,0],span:8.27,height:2.83,size:[5.1,4.62],
  yaw:-.73,pitch:.505,eye:26,
  radii:[.014,.011,.017,.021],relief:.19
},diagram)

function positionDots(){
  const distance=(track.currentTime%2.11)*3.43
  for(const {el,points,first,distance:total} of paths){
    el.style.visibility=distance>total?'hidden':'visible'
    const i=distance>first && points.length===3?1:0
    const t=i?(distance-first)/(total-first):distance/first
    const [x,y]=camera.project(points[i].map((n,k)=>n+(points[i+1][k]-n)*t))
    el.setAttribute('cx',x)
    el.setAttribute('cy',y)
  }
}
const quiet=matchMedia('(prefers-reduced-motion: reduce)')
let frame
function motion(){
  frame=0
  if(!track.paused&&!track.ended&&!quiet.matches){
    positionDots()
    frame=requestAnimationFrame(motion)
  }
}
function sync(){
  const playing=!track.paused&&!track.ended
  figure.classList.toggle('playing',playing)
  if(!frame&&playing)motion()
  const time=track.ended?0:track.currentTime
  scrub.value=Math.round(time*1000)
  scrub.style.setProperty('--elapsed',(time/13*100)+'%')
  scrub.setAttribute('aria-valuetext',Math.floor(time)+' of 13 seconds')
  transport.setAttribute('aria-label',(playing?'Pause':'Play')+' TV audio')
  transport.querySelector('use').setAttribute('href',playing?'#Pause':'#Play')
}
async function start(){
  message.hidden=true
  const requested=track
  try{await requested.play()}catch(err){
    if(requested===track&&err.name!=='AbortError'){
      message.textContent='Audio unavailable.'
      message.hidden=false
    }
  }
}
function selectMix(){
  const next=clips[seat*2+(reflections?0:1)]
  if(track===next)return
  const shouldPlay=!track.paused
  const t=track.ended?0:track.currentTime
  track.pause()
  track=next
  track.currentTime=t
  places.forEach((b,j)=>b.setAttribute('aria-pressed',seat===j))
  reflect.setAttribute('aria-pressed',reflections)
  roomView.redraw()
  sync()
  if(shouldPlay)start()
}
places.forEach((button,i)=>button.onclick=()=>{seat=i;selectMix()})
reflect.onclick=()=>{reflections=!reflections;selectMix()}
transport.onclick=()=>track.paused?start():track.pause()
scrub.oninput=()=>{
  const duration=Number.isFinite(track.duration)?track.duration:13
  const fraction=scrub.value/scrub.max
  track.currentTime=fraction===1?Math.max(0,duration-.1):duration*fraction
  sync()
}
for(const a of clips)for(const event of ['timeupdate','loadedmetadata','play','pause','ended'])a.addEventListener(event,sync)
sync()
