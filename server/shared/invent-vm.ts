import { newQuickJSWASMModuleFromVariant, Scope, type QuickJSHandle } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-browser-release-sync'

const JSON_LIMIT = 24_000

function bounded(value: string, limit: number) {
  return typeof value === 'string' && value.length <= limit && !value.includes('\0')
}

// Capture the trusted entry point and codecs before evaluating any game code.
// Input is always data. Only a bounded string may leave the guest.
const bridge = `(() => {
  const run = globalThis.__step.bind(globalThis)
  const {parse, stringify} = JSON
  return input => {
    const result = stringify(run(parse(input)))
    if (typeof result !== 'string' || result.length > ${JSON_LIMIT}) throw null
    return result
  }
})()`

// The browser uses elapsed time. A server worker may supply its own CPU clock
// so time waiting for a scheduling slice does not count as guest execution.
export async function startVM(bootstrap: string, code: string, now = () => performance.now()) {
  if (!bounded(bootstrap, 32_768) || !bounded(code, 32_768)) throw new Error('Invalid or oversized game script.')
  const engine = await newQuickJSWASMModuleFromVariant(variant)
  const vm = engine.newContext()
  let deadline = now() + 70
  const expired = () => now() >= deadline
  vm.runtime.setMemoryLimit(4 * 1024 * 1024)
  vm.runtime.setMaxStackSize(128 * 1024)
  vm.runtime.setInterruptHandler(expired)

  let run: QuickJSHandle
  function close() {
    if (!vm.alive) return
    run?.dispose()
    vm.dispose()
  }

  // Never inspect thrown guest objects. Even their getters may execute code.
  function evaluate(source: string) {
    const result = vm.evalCode(source, 'game.js', {type: 'global'})
    if (result.error || expired()) {
      result.dispose()
      throw new Error('Could not start the game script. Check its syntax and complexity.')
    }
    return result.value
  }

  try {
    evaluate(bootstrap).dispose()
    run = evaluate(bridge)
    evaluate(code).dispose()
  } catch (error) {
    close()
    throw error
  }

  function step(json: string): string {
    if (!vm.alive) throw new Error('Game script is closed.')
    deadline = now() + 15
    try {
      if (!bounded(json, JSON_LIMIT)) throw new Error()
      return Scope.withScope(scope => {
        const input = scope.manage(vm.newString(json))
        const result = scope.manage(vm.callFunction(run, vm.undefined, input))
        if (result.error || expired()) throw new Error()
        const output = vm.getString(result.value)
        if (!output || output.length > JSON_LIMIT || expired()) throw new Error()
        return output
      })
    } catch {
      close()
      throw new Error('Game script failed or exceeded its frame limits.')
    }
  }

  return {step, close}
}
