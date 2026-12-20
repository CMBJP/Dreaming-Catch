import {$} from './effects.js'

export function debug(engine,view,audio) {
  const box=document.createElement('details')
  box.id='debug'
  box.innerHTML='<summary>DEBUG</summary><pre></pre>'
  $('game').append(box)
  const info=box.querySelector('pre')
  const {data,frames}=engine
  function update(){
    const f=engine.frame
    info.textContent=f && engine.mode==='play' ?
      [data.chapter+' / '+f.scene+' · '+f.name,
        '이벤트 '+(f.index+1)+' / '+f.total+' · 대사 '+(engine.pos+1)+' / '+frames.length,
        data.people[f.speaker]?.name || '나레이션',f.state.bg,f.state.face,f.state.bgm,
        JSON.stringify(engine.vars)].join('\n') : engine.mode
  }
  const draw=view.draw
  view.draw=(...args)=>{draw(...args);update()}
  box.ontoggle=update
  function button(label,fn){
    const b=document.createElement('button')
    b.textContent=label
    b.onclick=fn
    box.append(b)
  }
  function select(label,values,fn) {
    const sel=document.createElement('select')
    sel.add(new Option(label,''))
    for(const v of values) sel.add(new Option(v,v))
    sel.onchange=()=>{if(sel.value) fn(sel.value);sel.selectedIndex=0}
    box.append(sel)
  }
  const go=i=>engine.jump(i)
  select('장면',data.scenes.map(s=>s.id),id=>go(frames.findIndex(f=>f.scene===id)))
  const num=document.createElement('input')
  num.type='number'
  num.min=1
  num.value=1
  box.append(num)
  button('이벤트 이동',()=>{
    const id=engine.frame?.scene || frames[0].scene
    const target=frames.findIndex(f=>f.scene===id && f.index+1>=Number(num.value))
    const last=frames.findLastIndex(f=>f.scene===id)
    go(target<0?Math.min(last+1,frames.length-1):target)
  })
  button('이전',()=>go(engine.pos-1))
  button('다음',()=>go(engine.pos+1))
  function preview(patch){
    if(engine.mode!=='play') go(0)
    view.draw({...engine.frame,state:{...engine.frame.state,...patch}},true,false)
    info.textContent+='\n미리보기 '+JSON.stringify(patch)
  }
  select('표정',Object.keys(data.people.mokha.anchors),face=>preview({face}))
  select('배경',Object.keys(data.resources.backgrounds),bg=>preview({bg}))
  select('효과음',data.resources.sounds,id=>audio.play(id))
  select('배속',[.5,1,2,4,10],v=>{
    engine.speed=Number(v)
    $('game').style.setProperty('--speed',v)
  })
  button('저장 초기화',()=>{
    if(confirm('이 게임의 저장 기록과 읽음 표시를 지울까요?')) {
      engine.storage.clear()
      engine.read.clear()
      view.close()
    }
  })
}
