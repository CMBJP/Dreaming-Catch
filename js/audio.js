// 각 마디의 베이스와 선율을 MIDI 음높이로 정의한다. 0은 쉼표다.
const scores = {
  title:[.43,[50,45,47,43,50,45,43,45],[78,81,85,0,83,81,76,0,74,78,81,0,79,76,73,0]],
  daily:[.32,[48,43,45,40,41,48,41,43],[76,0,79,81,83,79,0,74,76,72,76,79,0,74,71,0]],
  station:[.46,[47,43,50,45],[74,0,0,78,76,0,73,0,71,0,74,0,0,69,0,0]],
  dream:[.82,[38,34,41,36],[69,0,0,0,65,0,0,0,64,0,0,0,0,0,0,0]],
  morning:[.39,[53,48,50,46],[81,79,77,0,76,72,0,0,74,77,81,0,82,0,79,0]]
}
const hz = n=>440*2**((n-69)/12)

export class Audio {
  constructor(settings,files) {
    this.cfg = settings
    this.files = files
    this.buffers = {}
    this.state = {bgm:'title'}
    this.sources = new Set()
  }
  // 첫 사용자 입력에서만 오디오 장치를 연다.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state==='suspended') this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = this.ctx = new AudioContext()
    this.master = c.createGain()
    this.master.connect(c.destination)
    this.filter = c.createBiquadFilter()
    this.filter.connect(this.master)
    for(const id of ['bgm','se','voice']) {
      this[id] = c.createGain()
      this[id].connect(id==='voice'?this.master:this.filter)
    }
    this.noise = c.createBuffer(1,c.sampleRate*3,c.sampleRate)
    const buf = this.noise.getChannelData(0)
    for(let i=0;i<buf.length;i++) buf[i] = Math.random()*2-1
    this.volume()
    this.scene(this.state,true)
    for(const [key,url] of Object.entries(this.files)) {
      fetch(url).then(r=>r.arrayBuffer()).then(b=>c.decodeAudioData(b)).then(b=>{
        this.buffers[key]=b
        if (this.state.bgm===key) this.music(key,true)
      }).catch(()=>console.warn('합성음 사용',url))
    }
  }
  volume() {
    if (!this.ctx) return
    for(const key of ['master','bgm','se','voice']) this.set(this[key],this.cfg.mute?0:this.cfg[key]/100,.03)
  }
  set(node,value,delay) { node.gain.setTargetAtTime(value,this.ctx.currentTime,delay) }
  source(node,target,at,duration) {
    node.connect(target)
    this.sources.add(node)
    node.onended = ()=>this.sources.delete(node)
    node.start(at)
    if (duration) node.stop(at+duration)
    return node
  }
  tone(freq,len,level,out=this.se,delay=0,attack=.012) {
    const c = this.ctx, t = c.currentTime+delay
    const env = c.createGain(), osc = c.createOscillator()
    env.connect(out)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(level,t+attack)
    env.gain.exponentialRampToValueAtTime(.0001,t+len)
    osc.frequency.value = freq
    return this.source(osc,env,t,len)
  }
  wind(out,cutoff) {
    const c = this.ctx, src = c.createBufferSource(), lp = c.createBiquadFilter()
    src.buffer = this.noise
    src.loop = true
    lp.frequency.value = cutoff
    lp.connect(out)
    return this.source(src,lp,c.currentTime)
  }
  sample(key,target,loop=false) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.buffers[key]
    src.loop = loop
    return this.source(src,target,this.ctx.currentTime)
  }
  // 페이드 인과 페이드 아웃이 겹쳐도 이전 마디의 음이 새 트랙에 남지 않게 한다.
  music(key,instant) {
    if (this.track===key && !instant) return
    clearInterval(this.timer)
    if (this.bus) {
      this.set(this.bus,0,instant ? .005 : .28)
      this.loop?.stop(this.ctx.currentTime+(instant ? .03 : 1.4))
      this.loop = null
    }
    this.track = key
    if (!key) return
    const bus = this.bus = this.ctx.createGain()
    bus.gain.value = 0
    bus.connect(this.bgm)
    this.set(bus,1,.45)
    if (this.buffers[key]) { this.loop = this.sample(key,bus,true); return }
    const [step,roots,notes] = scores[key]
    let beat = 0
    const playBeat = ()=>{
      const bass = roots[Math.floor(beat/4)%roots.length], note = notes[beat%notes.length]
      if (!(beat%4)) {
        this.tone(hz(bass),step*7,.19,bus,0,.09)
        this.tone(hz(bass+7),step*6,.085,bus,step,.1)
      }
      if (note) {
        this.tone(hz(note),step*4,.115,bus,0,.025)
        this.tone(hz(note+12),step*2,.018,bus)
        this.tone(hz(note),step*4,.028,bus,step*.75,.06)
      }
      beat++
    }
    playBeat()
    this.timer = setInterval(playBeat,step*1000)
  }
  cut() {
    if (!this.ctx) return
    clearInterval(this.timer)
    for (const src of this.sources) src.stop()
    this.sources.clear()
    this.loop = this.track = this.room = this.rail = this.bus = null
  }
  // 지속 환경음은 같은 장면에서 끊지 않고 게인만 변화시킨다.
  scene(s,restore=false) {
    this.state = s
    if (!this.ctx) return
    if (restore) this.cut()
    const c = this.ctx
    this.music(s.bgm,restore)
    this.filter.frequency.setTargetAtTime(s.muffled?460:s.quiet?720:s.dream?1300:17500,c.currentTime,.09)
    this.set(this.ambientBus ||= this.makeAmbient(),s.quiet ? .08 : s.muffled ? .25 : 1,.15)
    if (!this.room) {
      this.room = c.createGain()
      this.rail = c.createGain()
      for (const bus of [this.room,this.rail]) { bus.gain.value=0; bus.connect(this.ambientBus) }
      this.wind(this.room,760)
      this.wind(this.rail,310)
      this.wind(this.rail,1100)
      const hum = c.createOscillator()
      hum.frequency.value = 53
      const gain = c.createGain()
      gain.gain.value = .17
      gain.connect(this.rail)
      this.source(hum,gain,c.currentTime)
    }
    this.set(this.room,s.ambient==='platform' ? .23 : s.ambient ? .16 : s.dream ? .1 : 0,.38)
    this.set(this.rail,[0,.09,.2,.46,.62][s.train||0],s.train ? .86 : .05)
    this.set(this.bgm,this.cfg.mute?0:this.cfg.bgm/100*(s.quiet ? .12 : s.muffled ? .22 : 1),.18)
  }
  makeAmbient() {
    const out = this.ctx.createGain()
    out.connect(this.se)
    return out
  }
  play(id,channel='se') {
    if (!this.ctx) return
    if (this.buffers[id]) return this.sample(id,this[channel])
    const notes = {select:[820,1230],card:[1250],announce:[523,659,784,1047],alarm:[870,870,870],beep:[730],ring:[1670]}[id]
    if (notes) {
      const ring = id==='ring', short = id==='select'
      notes.forEach((n,i)=>this.tone(n,ring ? 1.9 : short ? .14 : id==='announce' ? .92 : .34,
        ring ? .046 : short ? .08 : .18,this.se,i*(short ? .06 : .21),ring ? .085 : .009))
    } else {
      const hit = id==='hit' || id==='crash'
      const len = id==='crash' ? .47 : hit ? .31 : 1.6
      const amp = this.ctx.createGain(), t = this.ctx.currentTime
      amp.connect(this.se)
      amp.gain.setValueAtTime(hit ? .72 : .26,t)
      amp.gain.exponentialRampToValueAtTime(.001,t+len)
      this.wind(amp,hit?1280:620).stop(t+len)
      if (hit) this.tone(125,len,.28).frequency.exponentialRampToValueAtTime(40,t+len)
    }
  }
}
