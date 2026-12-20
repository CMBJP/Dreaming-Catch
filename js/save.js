export const defaults = {master:70,bgm:55,se:60,voice:75,mute:false,textSpeed:32,
  autoSpeed:100,opacity:82,readOnly:true,shake:true,soft:false}
const prefix = 'dreaming.catch.v1.'
export const slots = ['auto','quick',...Array.from({length:12},(_,i)=>String(i+1))]

export class Storage {
  constructor(warn) {
    this.warn = warn
    this.settings = {...defaults,...this.read('config',{})}
  }
  read(key,fallback=null) {
    try { return JSON.parse(localStorage.getItem(prefix+key)) ?? fallback }
    catch { return fallback }
  }
  write(key,value) {
    try {
      if (value===null) localStorage.removeItem(prefix+key)
      else localStorage.setItem(prefix+key,JSON.stringify(value))
      return true
    } catch { this.warn('저장 공간이나 브라우저 권한을 확인해 주세요.'); return false }
  }
  save(id,save) { return this.write('slot.'+id,save) }
  load(id) { return this.read('slot.'+id) }
  latest() {
    return slots.map(id=>this.load(id)).filter(Boolean).sort((a,b)=>b.time-a.time)[0]
  }
  clear() {
    for(const id of slots) this.save(id,null)
    this.write('seen',null)
  }
}
