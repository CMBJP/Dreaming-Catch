// 새 배경이 완전히 덮인 뒤에 이전 레이어를 정리한다.
export function background(data,layer) {
  let id
  return (state,instant,speed) => {
    layer.classList.toggle('memory',!!state.blur)
    layer.classList.toggle('pan',!!state.pan)
    layer.classList.toggle('dim',!!state.dim)
    if (id===state.bg && (!instant || layer.children.length<=1)) return
    const first = !id
    id = state.bg
    const old = [...layer.children]
    if (instant || !id) layer.replaceChildren()
    if (!id) return
    const next = data.images[id]?.cloneNode() || document.createElement('div')
    layer.append(next)
    if (!instant) {
      const fade = next.animate([{opacity:0},{opacity:1}],(first?1450:850)/speed)
      fade.onfinish = () => old.forEach(el=>el.remove())
    }
  }
}
