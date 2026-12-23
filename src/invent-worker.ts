import { startVM } from './invent-vm'

let vm: Awaited<ReturnType<typeof startVM>> | undefined
let started = false

self.onmessage = async ({data}) => {
  try {
    if (!started && data?.type === 'init') {
      started = true
      vm = await startVM(data.bootstrap, data.code)
      self.postMessage({type: 'ready'})
    } else if (vm && data?.type === 'step') {
      self.postMessage({type: 'frame', json: vm.step(data.json)})
    } else {
      throw new Error('Unexpected game script message.')
    }
  } catch (error) {
    self.postMessage({type: 'error', message: error instanceof Error ? error.message : 'Game script failed.'})
    vm?.close()
    self.close()
  }
}
