// 긴 원고는 한 페이지에 두 줄 안팎으로 나눈다. 원문의 공백과 문자를 보존한다.
function pages(text) {
  const result = []
  while (text.length > 68) {
    let at = text.lastIndexOf(' ',67)+1
    if (at < 40) at = 68
    result.push(text.slice(0,at))
    text = text.slice(at)
  }
  return [...result,text]
}

export class Engine {
  constructor(data,view,storage) {
    Object.assign(this,{data,view,storage,frames:data.frames,settings:storage.settings,
      mode:'title',speed:1,paused:false,hidden:false,read:new Set(storage.read('seen',[]))})
    this.reset()
    let last = performance.now()
    const tick = now => {
      if (!this.paused && !this.hidden && !document.hidden && this.mode === 'play')
        this.update(Math.min(100,now-last)*this.speed)
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
  reset() {
    this.pos = -1
    this.vars = {}
    this.history = []
    this.pending = null
    this.stop()
  }
  stop() { this.auto = this.skip = this.ctrl = false; this.view.active?.() }
  get fast() { return this.skip || this.ctrl }
  get frame() { return this.frames[this.pos] }
  get complete() { return this.count >= this.text.length }
  get key() { return this.frame.scene+'-'+this.frame.index }
  get canSkip() { return !this.settings.readOnly || this.read.has(this.key) }
  start() {
    this.reset()
    this.mode = 'play'
    this.view.mode('play')
    this.enter(0)
  }
  // 암전과 충돌 사이에는 대사 진행을 잠시 보류한다.
  next() {
    if (this.pending) return
    if (this.page+1 < this.parts.length) return this.showPage(this.page+1)
    const next = this.frames[this.pos+1]
    const type = !next ? 'end' : ['crash','dip','wake'].find(x=>next.cues.includes(x))
    if (!type || this.fast && next) return this.enter(this.pos+1)
    this.pending = {type,elapsed:0,hit:false}
    this.view.transition(type)
  }
  update(dt) {
    const p = this.pending
    if (p) {
      p.elapsed += dt
      if (p.type==='crash' && !p.hit && p.elapsed >= 160) {
        p.hit = true
        this.view.impact()
      }
      if (p.elapsed >= ({crash:1650,dip:430,wake:900,end:1800})[p.type]) {
        this.pending = null
        if (p.type !== 'end') this.enter(this.pos+1)
        else { this.mode = 'end'; this.stop(); this.view.mode('end') }
      }
      return
    }
    if (this.fast && !this.canSkip) this.stop()
    this.elapsed += dt
    if (this.fast) {
      if (this.elapsed >= 85) this.next()
    } else if (!this.complete) {
      this.reveal(Math.floor(this.elapsed*this.settings.textSpeed/1000))
    } else if (this.auto && this.elapsed > (1100+this.text.length*65)*100/this.settings.autoSpeed) {
      this.next()
    }
  }
  advance() {
    if (this.pending) return
    const fast = this.fast
    this.stop()
    if (!this.complete) this.reveal(this.text.length)
    else if (!fast) this.next()
  }
  enter(pos,restore=false,page=0,state) {
    this.pos = pos
    if (this.fast && !this.canSkip) this.stop()
    const f = this.frame
    if (!restore) this.history.push(pos)
    this.parts = pages(f.text)
    this.view.draw(state ? {...f,state} : f,restore,this.fast)
    this.showPage(page,restore)
  }
  showPage(page,restore=false) {
    this.page = page
    this.text = this.parts[page]
    this.elapsed = 0
    this.count = -1
    this.reveal(restore || this.fast || this.settings.textSpeed>=100 ? this.text.length : 0)
    this.storage.save('auto',this.snapshot())
  }
  reveal(n) {
    if (n === this.count) return
    this.count = n
    this.view.print(this.text.slice(0,n),this.complete)
    if (this.complete) {
      this.elapsed = 0
      if (this.page===this.parts.length-1 && !this.read.has(this.key)) {
        this.read.add(this.key)
        this.storage.write('seen',[...this.read])
      }
    }
  }
  snapshot() {
    const {scene,index,state,name,text,speaker} = this.frame
    return {chapter:this.data.chapter,scene,index,state,name,text,speaker,page:this.page,
      history:this.history,vars:this.vars,time:Date.now()}
  }
  // 로그, 세이브 및 디버그 이동은 같은 경로로 복원한다.
  jump(pos,save) {
    if (!this.frames[pos]) return
    this.reset()
    this.mode = 'play'
    this.vars = save?.vars || {}
    this.history = save?.history || Array.from({length:pos+1},(_,i)=>i)
    this.view.mode('play')
    this.enter(pos,true,save?.page || 0,save?.state)
  }
}
