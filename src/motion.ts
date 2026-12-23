import { newQuickJSWASMModuleFromVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-browser-release-sync'

let engine:ReturnType<typeof newQuickJSWASMModuleFromVariant>|undefined

// Accept only arithmetic. A slash can follow a value, never start a regexp.
function arithmetic(source: string): boolean {
  if (typeof source !== 'string' || source.length > 96 || /\+\+|--/.test(source)) return false
  const token = / +|Math\.(?:sin|cos|abs) *\(|Math\.PI|t|\d+\.?\d*|\.\d+|[()+*/%-]/y
  let depth = 0, needValue = true
  while (token.lastIndex < source.length) {
    const part = token.exec(source)?.[0]
    if (!part) return false
    if (part[0] === ' ') continue
    if (needValue) {
      if (part === '-' || part === '+') continue
      if (part.endsWith('(')) { depth++; continue }
      if (/^[)*/%]$/.test(part)) return false
      needValue = false
    } else if (part === ')') {
      if (--depth < 0) return false
    } else {
      if (!/^[+*/%-]$/.test(part)) return false
      needValue = true
    }
  }
  return !needValue && depth === 0
}

// QuickJS creates a fresh guest VM with no host functions for each evaluation.
// Only a bounded numeric lookup table crosses into the physics loop.
export async function sampleMotion(expression: string): Promise<readonly number[]> {
  if (!arithmetic(expression)) throw new Error('Use up to 96 characters of arithmetic with t, Math.sin, Math.cos, Math.abs or Math.PI.')
  let samples: unknown
  try {
    const vm = await (engine ??= newQuickJSWASMModuleFromVariant(variant))
    samples = vm.evalCode(`"use strict"; Array.from({length:180}, (_, i) => {
      const t = 2 * Math.PI * i / 180
      return (${expression})
    })`, {
      memoryLimitBytes: 1024 * 1024,
      maxStackSizeBytes: 64 * 1024,
      shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 30),
    })
  } catch {
    throw new Error('Could not run that motion. Try a simpler expression.')
  }
  if (!Array.isArray(samples) || samples.length !== 180 || !samples.every(Number.isFinite))
    throw new Error('Motion must be finite throughout the cycle.')
  return Object.freeze(samples.map(value => Math.max(-1.65, Math.min(1.65, value))))
}
