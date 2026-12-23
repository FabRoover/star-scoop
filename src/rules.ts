export type EventName = 'start' | 'wave' | 'catch' | 'hit' | 'miss'
export type Effect = 'shield' | 'magnet' | 'slow' | 'drift' | 'surge' | 'double' | 'rockets'
type Line = Readonly<{ event: EventName; every: number; effect: Effect; seconds: number }>

export interface Program {
  readonly source: string
  readonly lines: readonly Line[]
  readonly fire: (event: EventName) => { effect: Effect; seconds: number }[]
}

// The entire language is a list of event handlers. No expressions or host calls.
const instruction = /^on (?:start|(wave|catch|hit|miss) every ([1-5])) -> (shield|magnet|slow|drift|surge|double|rockets) ([1-8])$/

export function compile(source: string): Program {
  if (typeof source !== 'string' || source.length > 256) throw Error('Use at most 256 characters.')
  const code = source.trim().split(/\r?\n/).map(s => s.trim().replace(/[ \t]+/g, ' '))
  if (!code[0] || code.length > 3) throw Error('Write one to three rules.')

  const lines = Object.freeze(code.map((text, i): Line => {
    const match = instruction.exec(text)
    if (!match) throw Error(`Check line ${i + 1}. Try “on catch every 2 -> shield 3”.`)
    const [, event='start', every='1', effect, seconds] = match
    return Object.freeze({ event: event as EventName, every: +every, effect: effect as Effect, seconds: +seconds })
  }))

  // Each handler has its own private, bounded counter. Recompiling starts fresh.
  const remaining = lines.map(line => line.every)
  return Object.freeze({
    source: code.join('\n'),
    lines,
    fire(event: EventName) {
      const actions = []
      for (const [i, line] of lines.entries()) {
        if (event !== line.event || --remaining[i] > 0) continue
        remaining[i] = line.every
        actions.push({ effect: line.effect, seconds: line.seconds })
      }
      return actions
    }
  })
}
