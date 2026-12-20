// 서버에서 장면 목록과 원본 데이터를 읽고, 이미지 실패는 개별적으로 처리한다.
async function json(url) {
  const res = await fetch(url)
  if (!res.ok) throw Error(url)
  return res.json()
}

export async function loadData(chapter = 'ch0') {
  const [resources, people] = await Promise.all(['resources','characters'].map(x => json('data/'+x+'.json')))
  const scenes = await Promise.all(resources.chapters[chapter].map(id => json('data/scenarios/'+chapter+'/'+id+'.json')))
  const actor = people.mokha
  const images = {...resources.backgrounds}
  for (const key in actor.anchors) images[key] = actor.path + key + '.png'
  const failed = []
  await Promise.all(Object.entries(images).map(async ([id,url]) => {
    const img = new Image()
    img.src = url
    try { await img.decode(); images[id] = img }
    catch { failed.push(url); images[id] = null }
  }))
  return {chapter, resources, people, images, failed, scenes, frames: compile(scenes,actor)}
}

const initial = {bg:null, bgm:null, face:null, scale:1.21, x:50, ambient:null, light:0, train:0, dream:0}
const effects = {
  cake:{pan:true}, resetPan:{pan:false}, blur:{blur:true}, unblur:{blur:false},
  pause:{quiet:true}, resume:{quiet:false}, close:{scale:1.47,x:42},
  approach:{train:1}, light:{light:1}, near:{light:2,train:2}, focus:{muffled:false},
  dim:{dim:true}, slow:{slow:true}, glare:{light:5}, sink:{bgm:'dream',dream:1},
  glow:{dream:2}, pulse:{dream:3}, dawn:{dream:4}, morning:{bgm:'morning'},
  phone:{phone:true}, putDown:{phone:false}
}

// 대사 직전의 지속 상태와 일회성 동작을 분리해 중간 복구 시 효과음 재실행을 막는다.
function compile(scenes,actor) {
  const frames = []
  let state = {...initial}, cues = []
  for (const {events,id,name} of scenes) {
    for (const [index,e] of events.entries()) {
      if (e.type === 'dialogue') {
        frames.push({scene:id,name,index,total:events.length, state:{...state}, cues, ...e})
        cues = []
        continue
      }
      if (e.type === 'background') {
        const station = e.id.startsWith('subway_') && !e.id.includes('entrance')
        const platform = e.id === 'subway_platform'
        state = {...initial,bg:e.id,x:platform?45:50,bgm:state.bgm,ambient:platform?'platform':station?'station':null}
      }
      if (e.type === 'bgm') state.bgm = e.id
      if (e.type === 'show') {
        state.face = actor.aliases[e.expression] || e.expression
        if (state.face.includes('놀람')) cues.push('jump')
      }
      if (e.type === 'hide') {
        state.face = null
        if (e.fall) cues.push('fall')
      }
      if (e.type === 'se') {
        if (e.id === 'rush') state.train = state.light = Math.min(4,state.train+1)
        if (e.id === 'ring') state.muffled = true
        cues.push(e.id)
      }
      if (e.type === 'effect') {
        if (e.id === 'black') state = {...initial}
        Object.assign(state,effects[e.id])
        cues.push(e.id)
      }
    }
  }
  return frames
}
