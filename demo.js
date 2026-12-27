const $=s=>document.querySelector(s)
function speakerColor(tag,light){
 const c=n=>Math.min(255,Math.round(n))
 return tag===1
   ? c(145+.47*light)|(c(51+.38*light)<<8)|(c(18+.27*light)<<16)
   : c(5+.08*light)|(c(53+.42*light)<<8)|(c(91+.67*light)<<16)
}
function createSpeakerViewer(){
 const decode=pointBuffer
 try{
  pointBuffer=(...args)=>{
   const cloud=decode(...args)
   for(let i=0;i<cloud.fixed;i++){
    const rgb=cloud.normal[i], light=(rgb>>8)&255
    if(cloud.tag[i])cloud.mark[i]=speakerColor(cloud.tag[i],light)
    cloud.muted[i]=(108+Math.round(.54*(rgb&255)))|((118+Math.round(.52*light))<<8)|((123+Math.round(.51*(rgb>>16)))<<16)
   }
   return cloud
  }
  return pointView($('#cloud'),packedScene,{
    kind:'speakers',center:[0,1.39,-.39],span:7.35,height:2.92,size:[5.8,3.0],yaw:-.34,pitch:.30,
    eye:24,radii:[.0115,.0115,.0115,.012]
  })
 }finally{
  pointBuffer=decode
 }
}
const demoView=createSpeakerViewer()
const choices=[...document.querySelectorAll('.clip')]
let clip=choices.findIndex(btn=>btn.getAttribute('aria-current')==='true'),masks=true
const clipNames=choices.map(button=>button.children[1].textContent)
const maskModes={left_speaker:1,right_speaker:2,both_speakers:3,silence:4}
const audio=$('.viewer audio'), play=$('#play'), reveal=$('#reveal')
function revealMasks(on){
 masks=on
 reveal.setAttribute('aria-pressed', on)
 reveal.lastChild.nodeValue=on?' Hide masks':' Show masks'
 const mode=maskModes[choices[clip].dataset.clip]
 const legend=$('#explain')
 legend.replaceChildren()
 if(!on || mode===4){
   legend.textContent=mode===4?'Both speakers are silent.':clipNames[clip]
 }else{
   for(const [bit,side] of [[1,'Left'],[2,'Right']]){
     if(!(mode & bit))continue
     const item=document.createElement('span')
     item.className=side.toLowerCase()
     item.textContent=side+' speaker'
     legend.append(item)
   }
 }
 const label=clipNames[clip]+'. '+(on?choices[clip].lastElementChild.textContent+'.':'Masks hidden.')
 $('#cloud').setAttribute('aria-label','Loudspeaker point cloud. '+label)
 demoView.setMode(on?mode:0)
}
reveal.onclick=()=>revealMasks(!masks)
function changeClip(diff){
 audio.pause()
 clip=(clip+diff+choices.length)%choices.length
 audio.src=choices[clip].dataset.clip+'.wav'
 $('#count').textContent=(clip+1)+' of '+choices.length
 $('#wave').innerHTML=envelopes[clip].map(v=>'<i style="height:'+Math.max(6,Math.sqrt(v/20000)*100)+'%"></i>').join('')
 revealMasks(masks)
 progress()
}
$('#prev').onclick=()=>changeClip(-1)
$('#next').onclick=()=>changeClip(1)
choices.forEach((button,i)=>button.onclick=()=>{
 if(clip!==i)changeClip(i-clip)
 if(!masks)revealMasks(true)
 play.click()
 const view=$('#cloud').getBoundingClientRect()
 if(view.top<64 && view.bottom<button.getBoundingClientRect().top)
   $('#example').scrollIntoView({block:'start'})
})
play.onclick=async()=>{
 if(!audio.paused){audio.pause();return}
 try{await audio.play()}catch(e){if(e.name!=='AbortError')$('#explain').textContent='Unable to play this clip.'}
}
function progress(){
 const playing=!audio.paused
 play.setAttribute('aria-label',(playing?'Pause':'Play')+' '+clipNames[clip].toLowerCase())
 play.querySelector('use').setAttribute('href',playing?'#Pause':'#Play')
 choices.forEach((button,i)=>{
   const current=i===clip
   button.setAttribute('aria-current',String(current))
   button.querySelector('use').setAttribute('href',current&&playing?'#Pause':'#Play')
   button.setAttribute('aria-label',(current&&playing?'Pause ':'Play ')+clipNames[i].toLowerCase()+', '+button.lastElementChild.textContent)
 })
 const sec=audio.ended ? 0 : audio.currentTime||0
 const duration=audio.duration
 const remain=Math.max(0,Math.ceil(duration-sec))
 $('#time').textContent=Number.isFinite(remain)?Math.floor(remain/60)+':'+String(remain%60).padStart(2,'0'):'–:––'
 const wave=$('#wave')
 Array.from(wave.children).forEach((el,i)=>el.classList.toggle('played',i<sec/duration*wave.childElementCount))
}
for(let e of ['play','pause','ended','timeupdate','loadedmetadata']) audio.addEventListener(e,progress)
changeClip(0)

const sections=[...document.querySelectorAll('nav a')].map(link=>[link,$(link.hash)])
function highlightSection(){
  const atEnd=scrollY+innerHeight>=document.documentElement.scrollHeight-3
  const current=atEnd?sections.at(-1):sections.filter(([,s])=>s.getBoundingClientRect().top<=115).at(-1)||sections[0]
  for(const pair of sections){
    if(pair===current)pair[0].setAttribute('aria-current','location')
    else pair[0].removeAttribute('aria-current')
  }
}
addEventListener('scroll',highlightSection,{passive:true})
addEventListener('resize',highlightSection)
highlightSection()
