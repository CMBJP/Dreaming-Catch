import {$} from './effects.js'
import {historyList} from './history.js'
import {slots,defaults} from './save.js'

let timer
export function toast(text) {
  clearTimeout(timer)
  $('toast').textContent = text
  timer = setTimeout(()=>$('toast').textContent='',2300)
}

export async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { toast('브라우저의 전체화면 메뉴를 사용해 주세요.') }
}

const titles = {menu:'일시정지',save:'저장',load:'불러오기',config:'환경설정',log:'대화 기록',credits:'크레딧'}
const choices = {log:'대화 기록',save:'저장',load:'불러오기',qs:'퀵 세이브',ql:'퀵 로드',config:'환경설정',title:'타이틀로 돌아가기',close:'게임 계속하기'}
const options = {master:'전체 음량',bgm:'배경음',se:'효과음',voice:'음성',mute:'전체 음소거',
  textSpeed:'텍스트 속도',autoSpeed:'자동 진행 속도',opacity:'대화창 불투명도',
  readOnly:'읽은 대사만 스킵',shake:'화면 흔들림',soft:'강한 빛 효과 완화'}
const ranges = {textSpeed:[5,100],autoSpeed:[25,240],opacity:[10,100]}

function button(parent,label,fn) {
  const el = document.createElement('button')
  el.textContent = label
  el.onclick = fn
  parent.append(el)
  return el
}

export function interfaceFor(engine,audio) {
  const modal = $('modal'), panel = $('panel'), cfg = engine.settings, db = engine.storage
  const playing = ()=>engine.mode==='play'
  const cont = document.querySelector('[data-do=continue]')
  function active() {
    for(const key of ['skip','auto','mute']) {
      const on = key==='skip'?engine.fast:key==='mute'?cfg.mute:engine.auto
      const el = document.querySelector('[data-do='+key+']')
      el.classList.toggle('active',!!on)
      el.setAttribute('aria-pressed',!!on)
    }
  }
  function apply() {
    $('game').style.setProperty('--opacity',cfg.opacity/100)
    $('world').classList.toggle('tremble',!!(cfg.shake && engine.frame?.state.train && !engine.frame.state.slow))
    audio.volume()
    active()
    db.write('config',cfg)
  }
  function hide(on) {
    engine.hidden = on
    $('dialog').hidden = on
  }
  function close() {
    modal.hidden = true
    engine.paused = false
    $('stage').inert = $('title').inert = false
    $('game').classList.remove('paused')
    cont.disabled = !db.latest()
    document.activeElement.blur()
  }
  function mode(m) {
    close()
    hide(false)
    $('game').dataset.mode = m
    if (m==='title') audio.scene({bgm:'title'},true)
    if (m==='play') audio.cut()
  }
  function go(pos,save) { engine.jump(pos,save) }
  function load(s) {
    const pos = engine.frames.findIndex(f=>f.scene===s?.scene && f.index===s.index)
    if (pos<0 || s.text!==engine.frames[pos].text || !Array.isArray(s.history)) return toast('호환되는 저장 기록이 없습니다.')
    go(pos,s)
  }
  function save(id) {
    if (db.load(id) && !confirm('기존 기록을 덮어쓸까요?')) return
    if (db.save(id,engine.snapshot())) { toast('저장했습니다.'); close() }
  }
  function slotPanel(key) {
    panel.className = 'slots'
    for (const id of slots) {
      const wrap = document.createElement('div')
      const s = db.load(id)
      const title = id==='auto'?'자동 저장':id==='quick'?'퀵 세이브':id.padStart(2,'0')
      const el = button(wrap,'',()=>key==='save'?save(id):load(s))
      el.disabled = key==='save'?id==='auto':!s
      const label = document.createElement('b')
      label.textContent = title+(s?'　'+s.name:'')
      const desc = document.createElement('span')
      desc.textContent = s?.text || '빈 슬롯'
      const time = document.createElement('time')
      time.textContent = s ? new Date(s.time).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'medium'}) : ''
      el.append(label,desc,time)
      if (s) button(wrap,'삭제',()=>{
        if (confirm('이 저장 기록을 삭제할까요?')) { db.save(id,null); open(key) }
      }).className = 'del'
      panel.append(wrap)
    }
  }
  function config() {
    panel.className = 'options'
    for(const [key,label] of Object.entries(options)) {
      const row = document.createElement('label'), input = document.createElement('input')
      const val = document.createElement('output')
      const toggle = typeof cfg[key]==='boolean'
      row.append(label,input)
      if (toggle) {
        input.type='checkbox'
        input.checked=cfg[key]
      } else {
        input.type='range'
        const [min,max]=ranges[key] || [0,100]
        input.min=min
        input.max=max
        input.value=cfg[key]
        val.value=cfg[key]
        row.append(val)
      }
      input.oninput=()=>{
        cfg[key]=toggle?input.checked:Number(input.value)
        val.value=cfg[key]
        apply()
      }
      panel.append(row)
    }
    button(panel,'전체화면 전환',fullscreen)
    button(panel,'설정 초기화',()=>{Object.assign(cfg,defaults);apply();open('config')})
  }
  // 모달이 열려 있는 동안 엔진의 글자 출력, AUTO, SKIP을 모두 멈춘다.
  function open(key) {
    $('toast').textContent=''
    engine.stop()
    engine.paused = true
    $('stage').inert = $('title').inert = true
    $('game').classList.add('paused')
    modal.hidden = false
    modal.querySelector('h2').textContent = titles[key]
    panel.replaceChildren()
    panel.className = 'simple'
    if (key==='log') historyList(engine,panel,go)
    if (key==='load' || key==='save') slotPanel(key)
    if (key==='config') config()
    if (key==='menu') for (const [id,label] of Object.entries(choices)) button(panel,label,()=>action(id))
    if (key==='credits') panel.innerHTML='<b>Dreaming Catch</b><p>드리밍 캐치 · 프롤로그</p><p>기획 · 시나리오 · 서목하 원화<br>드리밍 캐치 프로젝트</p><p>배경 일러스트　OpenAI ImageGen<br>음악 · 효과음　Web Audio</p>'
  }
  function action(key) {
    if (engine.pending && key!=='full') return
    if (key==='close') return close()
    if (key==='full') return fullscreen()
    if (key==='mute') { cfg.mute=!cfg.mute; return apply() }
    if (key==='start') return engine.start()
    if (key==='continue') return load(db.latest())
    if (key==='title') {
      if (playing() && !confirm('타이틀로 돌아갈까요?')) return
      engine.reset()
      engine.mode='title'
      return mode('title')
    }
    if (titles[key]) return open(key)
    if (key==='ql') return load(db.load('quick'))
    if (!playing()) return
    if (key==='hide') { engine.stop(); return hide(!engine.hidden) }
    if (key==='qs') return save('quick')
    const enable = !engine[key]
    engine.stop()
    if (key==='skip' && enable && !engine.canSkip) return toast('읽지 않은 대사입니다.')
    engine[key] = enable
    active()
  }
  apply()
  return {mode,active,action,go,close}
}
