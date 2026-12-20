import {loadData} from './scenario.js'
import {Engine} from './engine.js'
import {Storage} from './save.js'
import {Audio} from './audio.js'
import {portrait} from './character.js'
import {effects,$,particles} from './effects.js'
import {interfaceFor,toast} from './ui.js'

// 진행과 버튼 클릭을 한 경로에서 구분해 터치 후 합성 클릭도 한 번만 처리한다.
function controls(engine,ui,audio) {
  const act = ui.action
  const play = ()=>engine.mode==='play' && !engine.paused
  function advance() {
    if (play()) engine.hidden ? act('hide') : engine.advance()
  }
  for (const event of ['pointerdown','keydown']) document.addEventListener(event,()=>audio.unlock(),true)
  document.addEventListener('click',e=>{
    if (e.target.closest('#debug')) return
    const btn = e.target.closest('button')
    if (btn) {
      if (engine.mode!=='play' || !engine.pending) audio.play('select')
      if (btn.dataset.do) act(btn.dataset.do)
      if (btn.isConnected) btn.blur()
    } else if (e.target===$('modal')) act('close')
    else if (e.target.closest('#stage')) advance()
  })
  $('stage').oncontextmenu = e=>{e.preventDefault();if(play())act('hide')}
  $('stage').onwheel = e=>{if(play() && !engine.hidden && e.deltaY<0) act('log')}
  $('title').onpointermove = e=>{
    const rect = $('title').getBoundingClientRect()
    $('street').style.setProperty('--px',(.5-(e.clientX-rect.left)/rect.width)*1.6+'%')
    $('street').style.setProperty('--py',(.5-(e.clientY-rect.top)/rect.height)*1.6+'%')
  }
  const keys = {KeyA:'auto',KeyH:'hide',KeyL:'log',KeyS:'save',F5:'qs',F9:'ql',Escape:'menu'}
  document.addEventListener('keydown',e=>{
    if (e.target.closest('#debug') || e.altKey || e.metaKey) return
    const code=e.code
    if (code==='F11') {e.preventDefault();if(!e.repeat)act('full');return}
    if (engine.paused) {
      if(code==='Escape') {e.preventDefault();act('close')}
      if(code==='F5' || code==='F9') e.preventDefault()
      return
    }
    if (engine.mode==='title' && code==='F9') { e.preventDefault(); if(!e.repeat) act('ql'); return }
    if (!play() || e.ctrlKey && e.key!=='Control') return
    if (e.key==='Control') {
      if (!e.repeat && !engine.hidden && !engine.pending && engine.canSkip) {
        engine.stop();engine.ctrl=true;ui.active()
      }
      return
    }
    if (code==='Space'||code==='Enter'||code==='NumpadEnter') {
      if (e.target.closest('button') && !e.repeat) return
      e.preventDefault()
      if(!e.repeat) advance()
    } else if (keys[code]) {
      e.preventDefault()
      if(!e.repeat) act(engine.hidden?'hide':keys[code])
    }
  })
  const release = ()=>{engine.ctrl=false;ui.active()}
  window.addEventListener('keyup',e=>{if(e.key==='Control') release()})
  window.addEventListener('blur',release)
}

async function boot() {
  const data=await loadData()
  const storage=new Storage(toast)
  const audio=new Audio(storage.settings,data.resources.files)
  const view={}
  const engine=new Engine(data,view,storage)
  const ui=interfaceFor(engine,audio)
  Object.assign(view,ui,effects(data,audio,engine))
  const street=data.images.university_street_evening
  if(street) $('street').style.backgroundImage='url("'+street.src+'")'
  $('hero').append(portrait(data,'기본'))
  particles('stars',52)
  particles('dream',32)
  const phone=data.resources.phone
  const label=document.createElement('b')
  label.textContent=data.people[phone.contact].name
  $('phone').append(label)
  for (const msg of phone.messages) {
    const bubble=document.createElement('span')
    bubble.textContent=msg || ''
    $('phone').append(bubble)
  }
  controls(engine,ui,audio)
  if (new URLSearchParams(location.search).get('debug')==='1') {
    const {debug}=await import('./debug.js')
    debug(engine,view,audio)
  }
  ui.mode('title')
  if (data.failed.length) toast('이미지 로드 실패 · '+data.failed.join(', '))
}

boot().catch(err=>{
  console.error(err)
  $('game').dataset.mode='loading'
  $('loading').textContent='게임 데이터를 읽지 못했습니다. 로컬 HTTP 서버와 파일 경로를 확인해 주세요.'
})
