if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href^="/"]')) {
    const path = link.getAttribute('href')
    if (path === '/challenge') link.href = 'challenge.html'
    if (path === '/' || path.startsWith('/#')) link.href = 'index.html' + path.slice(1)
  }
} else if (location.pathname === '/index.html' || location.pathname === '/challenge.html') {
  const path = new URL(document.querySelector('link[rel="canonical"]').href).pathname
  history.replaceState(history.state, '', path + location.search + location.hash)
}

const menu=document.querySelector('.toggle')
const nav=document.querySelector('nav')
function toggle(open){
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', open)
  menu.querySelector('use').setAttribute('href', open ? '#X' : '#Menu')
}
menu.onclick=()=>toggle(!nav.classList.contains('open'))
document.addEventListener('click', e=>{if(!menu.contains(e.target))toggle(false)})
document.addEventListener('keydown', e=>{
  if(e.key==='Escape' && nav.classList.contains('open')){toggle(false);menu.focus()}
})

