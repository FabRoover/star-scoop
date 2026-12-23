import { parentPort, workerData } from 'node:worker_threads'
import { bootstrap, readFrame, rehearse, snippet } from './shared/game-api.js'
import { startVM } from './shared/invent-vm.js'

// Worker input is just the candidate. Guest code executes only inside QuickJS.
// Never pass guest text (including exceptions) back into a model instruction.
async function validate(code: string) {
  let vm
  try {
    vm = await startVM(bootstrap, snippet(code))
  } catch {
    return 'Invalid or oversized function body. Check syntax and keep it short.'
  }
  try {
    await rehearse(json => readFrame(vm.step(json)))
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

parentPort!.postMessage(await validate(workerData))
