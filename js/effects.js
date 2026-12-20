import {character} from './character.js'
import {background} from './background.js'

export const $ = id=>document.getElementById(id)
export function particles(id,n) {
  for(let i=0;i<n;i++){
    const dot = document.createElement('i')
    dot.style.cssText = 'top:'+Math.random()*100+'%;left:'+Math.random()*100+'%;animation-delay:-'+Math.random()*8+'s;animation-duration:'+(5+Math.random()*7)+'s'
    $(id).append(dot)
  }
}

// 타이머는 엔진이 소유하며, 복귀 시에는 화면만 즉시 다시 그린다.
export function effects(data,audio,engine) {
  const actor = character(data,$('actor')), bg = background(data,$('bg'))
  const cover = $('cover'), world = $('world'), stage = $('stage')
  const config = engine.settings
  function curtain(color,from,to,ms) {
    cover.getAnimations().forEach(a=>a.cancel())
    cover.style.background = color
    cover.style.opacity = to
    if (ms) cover.animate([{opacity:from},{opacity:to}],ms/engine.speed)
  }
  function draw(f,restore,fast) {
    const s = f.state, instant = restore || fast
    const cues = instant ? [] : f.cues
    const has = id=>cues.includes(id)
    const speed = engine.speed
    stage.classList.toggle('instant',instant)
    if (instant) stage.getAnimations({subtree:true}).forEach(a=>a.cancel())
    if (instant) void stage.offsetWidth
    $('dialog').hidden = false
    const dip = has('dip'), wake = has('wake')
    curtain(wake?'white':'black',wake?(config.soft?.24:1):1,0,dip?580:wake?1700:0)
    bg(s,instant || dip || wake,speed)
    actor(s,cues,instant || dip,speed)
    world.classList.toggle('ringing',!!s.muffled && !s.dim)
    world.classList.toggle('slow',!!s.slow)
    world.classList.toggle('tremble',config.shake && !!s.train && !s.slow)
    if (wake) world.animate([{filter:'blur(1.4cqw)'},{filter:'none'}],2500/speed)
    if (has('hit') && config.shake) world.animate([0,-1,.8,-.5,.25,0].map(x=>({transform:'translate('+x+'%,'+x/2+'%) scale(1.035)'})),330/speed)
    const lights = $('lights')
    lights.style.opacity = s.light ? (config.soft?.48:.96) : 0
    lights.style.transform = 'scale('+[0,.32,.75,1.85,3.4,7][s.light]+')'
    $('dream').style.opacity = [0,.11,.22,.34,.63][s.dream]
    $('dream').hidden = !s.dream
    $('phone').hidden = !s.phone
    $('text').classList.toggle('cry',f.cues.includes('cry'))
    $('name').textContent = data.people[f.speaker]?.name || ''
    $('name').dataset.id = f.speaker || ''
    audio.scene(s,restore)
    if (!instant && f.voice && audio.buffers[f.voice]) audio.play(f.voice,'voice')
    for (const id of cues) if (data.resources.sounds.includes(id) && id!=='crash') audio.play(id)
  }
  return {
    draw,
    transition(type) {
      $('dialog').hidden = true
      if (type==='wake' || type==='crash') curtain('white',0,config.soft?.24:1,type==='wake'?900:160)
      else curtain('black',0,1,type==='end'?1770:420)
      if (type==='end') audio.scene({})
    },
    impact() { curtain('black',1,1,0); audio.cut(); audio.play('crash') },
    print(t,done) { $('text').textContent = t; $('next').hidden = !done }
  }
}
