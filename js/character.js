// 원본별 양 눈의 중점과 배율을 기준으로 이미지를 맞춘다.
export function portrait(data,id) {
  const face = data.images[id] ? id : '기본'
  const img = data.images[face]?.cloneNode()
  if (!img) return document.createElement('span')
  const [x,y,k] = data.people.mokha.anchors[face]
  img.style.width = 832*k/1920*100+'%'
  img.style.left = (50-x*k/1920*100)+'%'
  img.style.top = (28-y*k/1080*100)+'%'
  img.alt = '서목하 · '+face
  return img
}

export function character(data,layer) {
  let face
  return (state,cues,instant,speed) => {
    layer.style.transform = 'translateX('+(state.x-50)+'%) scale('+state.scale+')'
    if (face!==state.face || instant && layer.children.length!==Number(!!face)) {
      const prev = layer.lastElementChild
      const ms = instant ? 0 : (face && state.face ? 150 : 340)/speed
      const fall = cues.includes('fall')
      if (instant) layer.replaceChildren()
      else if (prev) {
        const end = fall ? {opacity:0,transform:'translate(18%,24%)',filter:'blur(6px)'} : {opacity:0}
        const anim = prev.animate([{opacity:1},end],{duration:fall?780/speed:ms,fill:'forwards',easing:fall?'ease-in':'linear'})
        anim.onfinish = () => prev.remove()
      }
      face = state.face
      if (face) {
        const next = portrait(data,face)
        layer.append(next)
        if (ms) next.animate([{opacity:0},{opacity:1}],ms)
        if (!instant && cues.includes('jump')) next.animate([{translate:'0 0'},{translate:'0 -1%'},{translate:'0 0'}],300/speed)
      }
    }
  }
}
