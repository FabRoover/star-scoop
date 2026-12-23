import{W as l,w as s,L as i}from"./wllama-DaLODyXu.js";const c="https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_0.gguf";async function d(o,n){const e=new l({default:new URL(s,location.href).href},{suppressNativeLog:!0,allowOffline:!0});try{await e.loadModelFromUrl(c,{n_ctx:512,n_threads:1,n_gpu_layers:0,n_parallel:1,log_level:i.ERROR,signal:n,progressCallback:({loaded:t,total:a})=>o(Math.round(100*t/a))})}catch(t){throw await e.exit(),t}let r;return{close:()=>(r?.abort(),e.exit()),async write(t,a){return r?.abort(),r=new AbortController,(await e.createCompletion({abortSignal:r.signal,prompt:`<|im_start|>system
Write two arcade rules, then a JavaScript velocity using time t. Reward catches. Help weak pilots with shield, magnet or slow and challenge good pilots with surge or drift.<|im_end|>
<|im_start|>user
`+t+`<|im_end|>
<|im_start|>assistant
`,grammar:a,max_tokens:64,temperature:1.05,top_p:1,top_k:0,min_p:0})).choices[0].text.trim()}}}export{d as load};
