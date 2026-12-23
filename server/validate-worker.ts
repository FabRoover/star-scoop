import { parentPort, workerData } from 'node:worker_threads'
import { bootstrap, readFrame, rehearse, snippet } from './shared/game-api.js'
import { startVM } from './shared/invent-vm.js'

// Worker input is just the candidate. Guest code executes only inside QuickJS.
// Never pass guest text (including exceptions) back into a model instruction.
// Free hosts can deschedule the worker for longer than a whole frame.
const cpuClock = process.platform === 'linux' && typeof process.threadCpuUsage === 'function'
function now() {
  if (!cpuClock) return performance.now()
  const {user, system} = process.threadCpuUsage()
  return (user + system) / 1000
}
let frames = 0, maxWall = 0, maxCPU = 0
async function validate(code: string) {
  let vm
  try {
    vm = await startVM(bootstrap, snippet(code), now)
  } catch {
    return 'Invalid or oversized function body. Check syntax and keep it short.'
  }
  try {
    let drawn = false, interacted = false
    await rehearse(json => {
      const start = performance.now(), cpu = now()
      try {
        const output = vm.step(json)
        frames++
        const frame = readFrame(output)
        if (workerData.fusion) {
          if (frame.births?.length || frame.points || frame.task || frame.life) throw Error('Invalid bonus')
          if (frame.art.some(a => a.x >= 0 && a.x <= 10 && a.y >= 0 && a.y <= 10)) drawn = true
          if (frame.edits.some(e => e.vx !== undefined || e.vy !== undefined || (e.id === 2 && e.remove))) interacted = true
        }
        return frame
      } finally {
        maxWall = Math.max(maxWall, performance.now() - start)
        maxCPU = Math.max(maxCPU, now() - cpu)
      }
    })
    if (workerData.fusion && (!drawn || !interacted))
      return 'Draw moving art AND influence real objects in the first three seconds. Include a broad pull on star velocity or repel passing rocks.'
    return null
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('No visible change')) {
      return 'Nothing visible in three seconds. Draw the requested effect immediately.'
    }
    return 'Failed simulation. Check API names, arguments, finite numbers and loop bounds.'
  } finally {
    vm.close()
  }
}

const failure = await validate(workerData.code)
parentPort!.postMessage({failure, frames, cpuClock, maxWall:Math.round(maxWall), maxCPU:Math.round(maxCPU)})
