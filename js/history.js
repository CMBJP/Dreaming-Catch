// 원본 순서와 실제 방문 이력을 구분해서 로그에서 돌아간 뒤의 기록을 자른다.
export function historyList(engine,panel,go) {
  panel.className = 'history'
  for (const [i,pos] of engine.history.entries()) {
    const f = engine.frames[pos]
    const row = document.createElement('button')
    const name = document.createElement('b')
    name.textContent = engine.data.people[f.speaker]?.name || '나레이션'
    name.dataset.id = f.speaker || ''
    row.append(name,document.createTextNode(f.text))
    row.onclick = ()=>go(pos,{vars:engine.vars,history:engine.history.slice(0,i+1)})
    panel.append(row)
  }
  panel.scrollTop = panel.scrollHeight
}
