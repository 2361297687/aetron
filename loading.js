// This entry point paints before the game engine or any map is requested.
const game = document.getElementById('game')
const loader = document.getElementById('loader')
const message = document.getElementById('loadingText')
const bar = document.getElementById('progress')
const percent = document.getElementById('percent')
const retry = document.getElementById('retry')

// Each milestone is reached by completed work. Give the browser a paint
// between batches of procedural texture strokes and geometry construction.
function progress(value) {
  bar.style.setProperty('--progress', value + '%')
  bar.setAttribute('aria-valuenow', value)
  percent.textContent = value + '%'
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

async function enter(name) {
  game.inert = true
  loader.hidden = false
  message.textContent = '正在进入' + name + '。。。'
  try {
    await progress(0)
    const { prepareMap } = await import('./main.js')
    await progress(5)
    const play = await prepareMap(name, progress, enter)
    await progress(100)
    game.inert = false
    loader.hidden = true
    play()
  } catch (error) {
    console.error(error)
    message.textContent = name + '加载失败'
    retry.hidden = false
    retry.onclick = () => location.reload()
  }
}
enter('射手村')
