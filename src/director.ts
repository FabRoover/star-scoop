import { compile, type Effect, type Program } from './rules'
import type { Flight } from './physics'
import { sampleMotion } from './motion'

export const TARGET=30
export type Writer=Awaited<ReturnType<typeof import('./pilot-ai').load>>
export type Patch={program:Program, js:string, motion:readonly number[], reason:string}
export const labels:Record<Effect,string>={
  shield:'Shield',magnet:'Star magnet',slow:'Slow motion',
  drift:'Swerving rocks',surge:'Speed boost',double:'Twin stars',rockets:'Homing rockets'
}
export class RequestError extends Error {}

export const describe=(rule:Program['lines'][number],remaining=rule.seconds)=>{
  const {event,every,effect,seconds}=rule
  if(event==='start')return labels[effect]+' · '+(remaining?Math.ceil(remaining)+'s left':'finished')
  const noun=every===1?event:({wave:'waves',catch:'catches',hit:'hits',miss:'misses'})[event]
  return labels[effect]+' for '+seconds+'s every '+(every===1?'':every+' ')+noun
}

export async function validate(code:string,js:string,reason:string):Promise<Patch>{
  const program=compile(code)
  const motion=await sampleMotion(js)
  return {program,js,motion,reason}
}

export const snapshot=(f:Flight)=>({stars:f.stars,lives:f.lives,misses:f.misses})
type Stats=ReturnType<typeof snapshot>

// Narrow the model's choices to playable rules for the last stretch of the run.
// The model samples the two handlers and the actual JS expression in one pass.
export function plan(stats:Stats,prior:Stats,previous:Patch|undefined,request:string){
  const {stars,lives,misses}=stats
  const caught=stars-prior.stars, lost=misses-prior.misses
  const rescue=lives<prior.lives||lives===1||lost>caught
  const push=!rescue&&caught>=4
  const text=request.toLowerCase()
  const easier=/\b(easy|easier|help|gentle|calm)\b/.test(text)
  const harder=/\b(hard(er)?|challeng\w*|tricky|tough(er)?)\b/.test(text)
  const ease=easier||(!harder&&rescue)
  const intense=harder||(!easier&&push)
  const reason=request?'Your request':ease?'Helping hand':intense?'Extra challenge':previous?'Fresh mix':'Warm-up'
  const wants:Record<Effect,RegExp>={
    rockets:/\b(rockets?|missiles?)\b/,
    shield:/\b(shield|protect|invinc)/,magnet:/\b(magnet|attract|pull)/,slow:/\b(slow|freeze)/,
    drift:/\b(drift|zigzag|swerv)/,surge:/\b(speed|faster|surge)/,double:/\b(twin|double|more stars)/
  }
  const effects=(Object.keys(wants) as Effect[]).filter(e=>wants[e].test(text))
  if(request&&!effects.length&&!easier&&!harder&&!/\b(surprise|random|remix)\b/.test(text)){
    throw new RequestError('I don’t recognise that request. Your rules haven’t changed. Try “send rockets” or “make it harder”.')
  }
  if(effects.length>2)throw new RequestError('Choose up to two effects at a time. Your rules haven’t changed.')
  const last=previous?.program.lines[0].effect
  const choose=(options:string[])=>'('+options.map(o=>JSON.stringify(o)).join(' | ')+')'
  const pool=ease?['shield','magnet','slow']:intense?['surge','drift']:['double','slow','magnet']
  const first=effects[0]?[effects[0]]:pool.filter(e=>e!==last)
  const second=effects[1]?[effects[1]]:(intense?['double','magnet','shield']:['shield','double','magnet','slow']).filter(e=>!first.includes(e))
  const trigger=/\bmiss(es|ed|ing)?\b/.test(text)?'miss':/\b(on|after|every|each|get|got|take|when) (?:\w+ )?(hits?|damage)\b/.test(text)?'hit':/catch|collect|(?:every|after) \w+ stars?/.test(text)?'catch':'wave'
  const nth=text.match(/(?:every|after|catch|collect)\s+([1-5]|one|two|three|four|five)\b/)?.[1]
  const every=nth?String(Number(nth)||['','one','two','three','four','five'].indexOf(nth)):/\b(every|each|when|whenever|on)\b/.test(text)?'1':null
  const duration=text.match(/\b(\d+)\s*s(?:ecs?|econds?)?\b/)?.[1]
  if(duration&&!/^[1-8]$/.test(duration))throw new RequestError('Effects last 1–8 seconds. Try a shorter duration.')
  const prompt='Stars '+stars+' of 30, lives '+lives+' of 3. Recent catches '+caught+', misses '+lost+'. '+reason+'. '+request
  const main=choose(first)
  const bonus=choose(second)
  const frequency=every?JSON.stringify(every):ease?'[12]':'[23]'
  const immediate=effects.length>0&&!every&&trigger==='wave'&&!/\bwaves?\b/.test(text)
  const lead=immediate?'"on start -> "':'"on '+trigger+' every " '+frequency+' " -> "'
  const seconds=duration?JSON.stringify(duration):immediate?'[6-8]':ease?'[34]':'[12]'
  const other=trigger==='wave'?'("catch" | "miss")':'"wave"'
  const extra=effects.length===2?lead+' '+bonus+' " " '+seconds:'"on " '+other+' " every " [12] " -> " '+bonus+' " " [23]'
  const strength=ease?'"0." [3-6]':intense?'"1." [2-6]':'"0." [6-9]'
  const grammar='root ::= '+lead+' '+main+' " " '+seconds+' "\\n" '+extra+' "\\nMath." ("sin" | "cos") "(t*" [1-4] ")*" '+strength
  return {prompt,grammar,reason}
}

export async function direct(writer:Writer,stats:Stats,prior:Stats,previous?:Patch,request=''){
  const {prompt,grammar,reason}=plan(stats,prior,previous,request)
  const lines=(await writer.write(prompt,grammar)).split('\n')
  if(lines.length!==3)throw Error('Incomplete rules')
  return validate(lines.slice(0,2).join('\n'),lines[2],reason)
}
