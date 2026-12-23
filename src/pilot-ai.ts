import { LogLevel, Wllama } from '@wllama/wllama'
import wasm from '@wllama/wllama/esm/wasm/wllama.wasm?url'

const MODEL = 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_0.gguf'

export async function load(progress:(percent:number)=>void,signal:AbortSignal) {
  const model = new Wllama({default: new URL(wasm, location.href).href}, {suppressNativeLog:true,allowOffline:true})
  try {
    await model.loadModelFromUrl(MODEL, {
      n_ctx:512, n_threads:1, n_gpu_layers:0, n_parallel:1, log_level:LogLevel.ERROR,
      signal, progressCallback:({loaded,total})=>progress(Math.round(100*loaded/total))
    })
  } catch(error) {
    await model.exit()
    throw error
  }
  let pending:AbortController|undefined
  return {
    close:()=>{pending?.abort();return model.exit()},
    async write(status:string, grammar:string) {
      pending?.abort()
      pending=new AbortController()
      const reply = await model.createCompletion({
        abortSignal:pending.signal,
        prompt:'<|im_start|>system\nWrite two arcade rules, then a JavaScript velocity using time t. Reward catches. Help weak pilots with shield, magnet or slow and challenge good pilots with surge or drift.<|im_end|>\n<|im_start|>user\n'+status+'<|im_end|>\n<|im_start|>assistant\n',
        grammar, max_tokens:64,temperature:1.05,top_p:1,top_k:0,min_p:0,
      })
      return reply.choices[0].text.trim()
    }
  }
}
