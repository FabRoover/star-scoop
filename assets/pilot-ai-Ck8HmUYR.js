var bt=Object.defineProperty,vt=Object.defineProperties,kt=Object.getOwnPropertyDescriptors,oe=Object.getOwnPropertySymbols,Ve=Object.prototype.hasOwnProperty,Qe=Object.prototype.propertyIsEnumerable,ke=(t,e)=>(e=Symbol[t])?e:Symbol.for("Symbol."+t),Nt=Math.pow,Ne=(t,e,r)=>e in t?bt(t,e,{enumerable:!0,configurable:!0,writable:!0,value:r}):t[e]=r,v=(t,e)=>{for(var r in e||(e={}))Ve.call(e,r)&&Ne(t,r,e[r]);if(oe)for(var r of oe(e))Qe.call(e,r)&&Ne(t,r,e[r]);return t},O=(t,e)=>vt(t,kt(e)),Pe=(t,e)=>{var r={};for(var n in t)Ve.call(t,n)&&e.indexOf(n)<0&&(r[n]=t[n]);if(t!=null&&oe)for(var n of oe(t))e.indexOf(n)<0&&Qe.call(t,n)&&(r[n]=t[n]);return r},f=(t,e,r)=>Ne(t,typeof e!="symbol"?e+"":e,r),c=(t,e,r)=>new Promise((n,s)=>{var a=i=>{try{o(r.next(i))}catch(d){s(d)}},l=i=>{try{o(r.throw(i))}catch(d){s(d)}},o=i=>i.done?n(i.value):Promise.resolve(i.value).then(a,l);o((r=r.apply(t,e)).next())}),Y=function(t,e){this[0]=t,this[1]=e},Re=(t,e,r)=>{var n=(l,o,i,d)=>{try{var m=r[l](o),p=(o=m.value)instanceof Y,w=m.done;Promise.resolve(p?o[0]:o).then(u=>p?n(l==="return"?l:"next",o[1]?{done:u.done,value:u.value}:u,i,d):i({value:u,done:w})).catch(u=>n("throw",u,i,d))}catch(u){d(u)}},s=l=>a[l]=o=>new Promise((i,d)=>n(l,o,i,d)),a={};return r=r.apply(t,e),a[ke("asyncIterator")]=()=>a,s("next"),s("throw"),s("return"),a},Xe=(t,e,r)=>(e=t[ke("asyncIterator")])?e.call(t):(t=t[ke("iterator")](),e={},r=(n,s)=>(s=t[n])&&(e[n]=a=>new Promise((l,o,i)=>(a=s.call(t,a),i=a.done,Promise.resolve(a.value).then(d=>l({value:d,done:i}),o)))),r("next"),r("return"),e),Ze={maxFileSize:4*1024*1024*1024-1,shardSize:2*1024*1024*1024},et=1179993927,tt="general.alignment",At="split.no",nt="split.count",Mt="split.tensors.count",St={0:1,1:1,2:2,3:2,4:4,5:4,6:4,7:1,10:8,11:8,12:8},rt=class extends Error{},Rt=class{constructor(t){this.bytes=t,f(this,"pos",0),f(this,"view"),this.view=new DataView(t.buffer,t.byteOffset,t.byteLength)}need(t){if(this.pos+t>this.bytes.byteLength)throw new rt}u32(){this.need(4);const t=this.view.getUint32(this.pos,!0);return this.pos+=4,t}u16(){this.need(2);const t=this.view.getUint16(this.pos,!0);return this.pos+=2,t}u64(){this.need(8);const t=Number(this.view.getBigUint64(this.pos,!0));return this.pos+=8,t}skip(t){this.need(t),this.pos+=t}str(){const t=this.u64();this.need(t);const e=new TextDecoder().decode(this.bytes.subarray(this.pos,this.pos+t));return this.pos+=t,e}skipValue(t){if(t===8)this.skip(this.u64());else if(t===9){const e=this.u32(),r=this.u64();if(e===8||e===9)for(let n=0;n<r;n++)this.skipValue(e);else this.skip(r*this.typeSize(e))}else this.skip(this.typeSize(t))}slice(t){return this.bytes.slice(t,this.pos)}typeSize(t){const e=St[t];if(e===void 0)throw new Error(`Unknown GGUF type ${t}`);return e}},Et=t=>{const e=new Rt(t);if(e.u32()!==et)throw new Error("Not a GGUF file");const r=e.u32();if(r<2)throw new Error(`Unsupported GGUF version ${r}`);const n=e.u64(),s=e.u64(),a=[];let l=32,o=0,i="",d="";for(let w=0;w<s;w++){const u=e.pos,h=e.str(),S=e.u32();h===tt&&S===4?l=e.u32():h===nt&&S===2?o=e.u16():h==="general.architecture"&&S===8?i=e.str():h==="general.type"&&S===8?d=e.str():e.skipValue(S),a.push({key:h,raw:e.slice(u)})}const m=[];for(let w=0;w<n;w++){const u=e.pos,h=e.str(),S=e.u32();e.skip(S*8+4);const A=e.slice(u);m.push({name:h,raw:A,offset:e.u64()})}const p=Math.ceil(e.pos/l)*l;return{version:r,splitCount:o,arch:i,type:d,kvs:a,tensors:m,alignment:l,dataStart:p}},st=t=>c(void 0,null,function*(){let e=8388608;for(;;){e=Math.min(e,t.size);const r=new Uint8Array(yield t.slice(0,e).arrayBuffer());try{return Et(r)}catch(n){if(!(n instanceof rt)||e===t.size)throw n;e*=4}}}),xt=t=>c(void 0,null,function*(){const e=yield st(t);return{arch:e.arch,type:e.type,splitCount:e.splitCount,tensorNames:e.tensors.map(r=>r.name)}}),Ct=class{constructor(){f(this,"parts",[]),f(this,"length",0)}bytes(t){this.parts.push(t),this.length+=t.byteLength}num(t,e,r){const n=new Uint8Array(e);r(new DataView(n.buffer)),this.bytes(n)}u16(t){this.num(t,2,e=>e.setUint16(0,t,!0))}u32(t){this.num(t,4,e=>e.setUint32(0,t,!0))}i32(t){this.num(t,4,e=>e.setInt32(0,t,!0))}u64(t){this.num(t,8,e=>e.setBigUint64(0,BigInt(t),!0))}str(t){const e=new TextEncoder().encode(t);this.u64(e.byteLength),this.bytes(e)}finish(t){const e=Math.ceil(this.length/t)*t,r=new Uint8Array(e);let n=0;for(const s of this.parts)r.set(s,n),n+=s.byteLength;return r}},Pt=t=>c(void 0,null,function*(){const{maxFileSize:e,shardSize:r}=Ze;if(t.size<e)return[t];const n=yield st(t);if(n.splitCount>1)throw new Error("A shard of a split GGUF is bigger than 4GB, please split the model into smaller shards");const{tensors:s,alignment:a,dataStart:l}=n,o=t.size-l,i=[];let d=0;s.forEach((u,h)=>{const S=h+1<s.length?s[h+1].offset:o;if(S<u.offset||h===0&&u.offset!==0)throw new Error("GGUF tensors are not stored in order");(i.length===0||S-d>r)&&(i.push([]),d=u.offset),i[i.length-1].push(u)});const m=n.kvs.find(u=>u.key===tt),p=(t.name||"model").replace(/\.gguf$/i,""),w=u=>String(u).padStart(5,"0");return i.map((u,h)=>{const S=u[0].offset,A=h+1<i.length?i[h+1][0].offset:o,_=h===0?n.kvs.filter(F=>!F.key.startsWith("split.")):m?[m]:[],N=new Ct;N.u32(et),N.u32(n.version),N.u64(u.length),N.u64(_.length+3);for(const F of _)N.bytes(F.raw);N.str(At),N.u32(2),N.u16(h),N.str(nt),N.u32(2),N.u16(i.length),N.str(Mt),N.u32(5),N.i32(s.length);for(const F of u)N.bytes(F.raw),N.u64(F.offset-S);const T=N.finish(a),L=t.slice(l+S,l+A);return new File([T,L],`${p}-${w(h+1)}-of-${w(i.length)}.gguf`)})}),at=1,lt={erro_evt:{name:"erro_evt",structName:"glue_msg_error",className:"GlueMsgError",fields:[{type:"str",name:"message",isNullable:!1}]},load_req:{name:"load_req",structName:"glue_msg_load_req",className:"GlueMsgLoadReq",fields:[{type:"arr_str",name:"model_paths",isNullable:!1},{type:"str",name:"mmproj_path",isNullable:!0},{type:"bool",name:"n_ctx_auto",isNullable:!1},{type:"bool",name:"use_mmap",isNullable:!1},{type:"bool",name:"use_mlock",isNullable:!1},{type:"int",name:"n_gpu_layers",isNullable:!1},{type:"bool",name:"token_embd_on_gpu",isNullable:!0},{type:"bool",name:"moe_cpu",isNullable:!0},{type:"bool",name:"moe_disk",isNullable:!0},{type:"int",name:"moe_cache_mib",isNullable:!0},{type:"int",name:"rpc_mem_max",isNullable:!0},{type:"int",name:"n_ctx",isNullable:!1},{type:"int",name:"n_threads",isNullable:!1},{type:"str",name:"model_alias",isNullable:!0},{type:"int",name:"log_level",isNullable:!0},{type:"bool",name:"embeddings",isNullable:!0},{type:"bool",name:"offload_kqv",isNullable:!0},{type:"int",name:"n_batch",isNullable:!0},{type:"int",name:"n_ubatch",isNullable:!0},{type:"int",name:"n_parallel",isNullable:!0},{type:"str",name:"pooling_type",isNullable:!0},{type:"str",name:"rope_scaling_type",isNullable:!0},{type:"float",name:"rope_freq_base",isNullable:!0},{type:"float",name:"rope_freq_scale",isNullable:!0},{type:"float",name:"yarn_ext_factor",isNullable:!0},{type:"float",name:"yarn_attn_factor",isNullable:!0},{type:"float",name:"yarn_beta_fast",isNullable:!0},{type:"float",name:"yarn_beta_slow",isNullable:!0},{type:"int",name:"yarn_orig_ctx",isNullable:!0},{type:"str",name:"cache_type_k",isNullable:!0},{type:"str",name:"cache_type_v",isNullable:!0},{type:"bool",name:"kv_unified",isNullable:!0},{type:"bool",name:"flash_attn",isNullable:!0},{type:"bool",name:"swa_full",isNullable:!0},{type:"int",name:"n_ctx_checkpoints",isNullable:!0},{type:"int",name:"checkpoint_min_step",isNullable:!0},{type:"str",name:"chat_template",isNullable:!0},{type:"bool",name:"jinja",isNullable:!0},{type:"arr_str",name:"default_template_kwargs_keys",isNullable:!0},{type:"arr_str",name:"default_template_kwargs_vals",isNullable:!0},{type:"bool",name:"reasoning",isNullable:!0},{type:"int",name:"image_min_tokens",isNullable:!0},{type:"int",name:"image_max_tokens",isNullable:!0},{type:"bool",name:"warmup",isNullable:!0},{type:"bool",name:"no_kv_offload",isNullable:!0},{type:"bool",name:"mmproj_offload",isNullable:!0},{type:"bool",name:"cont_batching",isNullable:!0},{type:"int",name:"n_keep",isNullable:!0},{type:"bool",name:"ctx_shift",isNullable:!0},{type:"bool",name:"cache_idle_slots",isNullable:!0},{type:"int",name:"n_cache_reuse",isNullable:!0},{type:"arr_str",name:"lora_paths",isNullable:!0},{type:"arr_float",name:"lora_scales",isNullable:!0},{type:"bool",name:"lora_init_without_apply",isNullable:!0},{type:"str",name:"spec_draft_model",isNullable:!0},{type:"int",name:"spec_draft_ngl",isNullable:!0},{type:"int",name:"spec_draft_n_max",isNullable:!0},{type:"int",name:"spec_draft_n_min",isNullable:!0},{type:"float",name:"spec_draft_p_min",isNullable:!0},{type:"int",name:"spec_draft_threads",isNullable:!0},{type:"int",name:"spec_draft_threads_batch",isNullable:!0},{type:"str",name:"spec_type",isNullable:!0},{type:"int",name:"spec_ngram_simple_size_n",isNullable:!0},{type:"int",name:"spec_ngram_simple_size_m",isNullable:!0},{type:"int",name:"spec_ngram_simple_min_hits",isNullable:!0},{type:"int",name:"spec_ngram_mod_n_min",isNullable:!0},{type:"int",name:"spec_ngram_mod_n_max",isNullable:!0},{type:"int",name:"spec_ngram_mod_n_match",isNullable:!0},{type:"arr_str",name:"kv_overrides_keys",isNullable:!0},{type:"arr_str",name:"kv_overrides_vals",isNullable:!0},{type:"int",name:"reasoning_budget_tokens",isNullable:!0},{type:"str",name:"reasoning_budget_message",isNullable:!0},{type:"str",name:"reasoning_format",isNullable:!0},{type:"bool",name:"skip_chat_parsing",isNullable:!0},{type:"bool",name:"prefill_assistant",isNullable:!0}]},load_res:{name:"load_res",structName:"glue_msg_load_res",className:"GlueMsgLoadRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"int",name:"n_rpc_workers",isNullable:!1},{type:"int",name:"n_ctx",isNullable:!1},{type:"int",name:"n_batch",isNullable:!1},{type:"int",name:"n_ubatch",isNullable:!1},{type:"int",name:"n_vocab",isNullable:!1},{type:"int",name:"n_ctx_train",isNullable:!1},{type:"int",name:"n_embd",isNullable:!1},{type:"int",name:"n_layer",isNullable:!1},{type:"arr_str",name:"metadata_key",isNullable:!1},{type:"arr_str",name:"metadata_val",isNullable:!1},{type:"int",name:"token_bos",isNullable:!1},{type:"int",name:"token_eos",isNullable:!1},{type:"int",name:"token_eot",isNullable:!1},{type:"arr_int",name:"list_tokens_eog",isNullable:!1},{type:"bool",name:"add_bos_token",isNullable:!1},{type:"bool",name:"add_eos_token",isNullable:!1},{type:"bool",name:"has_encoder",isNullable:!1},{type:"int",name:"token_decoder_start",isNullable:!1},{type:"str",name:"media_marker",isNullable:!1},{type:"bool",name:"has_image_input",isNullable:!1},{type:"bool",name:"has_audio_input",isNullable:!1},{type:"bool",name:"has_video_input",isNullable:!1},{type:"bool",name:"has_audio_output",isNullable:!1},{type:"bool",name:"has_chat",isNullable:!1},{type:"bool",name:"has_audio_stream",isNullable:!1},{type:"bool",name:"has_live_asr",isNullable:!1},{type:"bool",name:"has_audio_duplex",isNullable:!1},{type:"int",name:"audio_input_rate",isNullable:!1},{type:"int",name:"audio_output_rate",isNullable:!1},{type:"int",name:"audio_output_channels",isNullable:!1},{type:"arr_str",name:"audio_voices",isNullable:!1}]},cmpl_req:{name:"cmpl_req",structName:"glue_msg_completion_req",className:"GlueMsgCompletionReq",fields:[{type:"bool",name:"is_chat",isNullable:!1},{type:"bool",name:"is_asr",isNullable:!1},{type:"str",name:"data_json",isNullable:!1},{type:"arr_raw",name:"files",isNullable:!1}]},cmpl_res:{name:"cmpl_res",structName:"glue_msg_completion_res",className:"GlueMsgCompletionRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},embd_req:{name:"embd_req",structName:"glue_msg_embedding_req",className:"GlueMsgEmbeddingReq",fields:[{type:"str",name:"data_json",isNullable:!1},{type:"arr_raw",name:"files",isNullable:!1}]},embd_res:{name:"embd_res",structName:"glue_msg_embedding_res",className:"GlueMsgEmbeddingRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"str",name:"message",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},rrnk_req:{name:"rrnk_req",structName:"glue_msg_rerank_req",className:"GlueMsgRerankReq",fields:[{type:"str",name:"data_json",isNullable:!1}]},rrnk_res:{name:"rrnk_res",structName:"glue_msg_rerank_res",className:"GlueMsgRerankRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},sys1_req:{name:"sys1_req",structName:"glue_msg_systemone_req",className:"GlueMsgSystemoneReq",fields:[{type:"str",name:"data_json",isNullable:!1}]},sys1_res:{name:"sys1_res",structName:"glue_msg_systemone_res",className:"GlueMsgSystemoneRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},tts__req:{name:"tts__req",structName:"glue_msg_tts_req",className:"GlueMsgTtsReq",fields:[{type:"str",name:"data_json",isNullable:!1},{type:"arr_raw",name:"files",isNullable:!1}]},tts__res:{name:"tts__res",structName:"glue_msg_tts_res",className:"GlueMsgTtsRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"str",name:"message",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},rtst_req:{name:"rtst_req",structName:"glue_msg_realtime_start_req",className:"GlueMsgRealtimeStartReq",fields:[{type:"str",name:"data_json",isNullable:!1}]},rtst_res:{name:"rtst_res",structName:"glue_msg_realtime_start_res",className:"GlueMsgRealtimeStartRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"str",name:"message",isNullable:!1},{type:"int",name:"req_id",isNullable:!1}]},rtsd_req:{name:"rtsd_req",structName:"glue_msg_realtime_send_req",className:"GlueMsgRealtimeSendReq",fields:[{type:"int",name:"req_id",isNullable:!1},{type:"str",name:"data_json",isNullable:!1}]},rtsd_res:{name:"rtsd_res",structName:"glue_msg_realtime_send_res",className:"GlueMsgRealtimeSendRes",fields:[{type:"bool",name:"success",isNullable:!1}]},gres_req:{name:"gres_req",structName:"glue_msg_get_result_req",className:"GlueMsgGetResultReq",fields:[{type:"int",name:"req_id",isNullable:!1}]},gres_res:{name:"gres_res",structName:"glue_msg_get_result_res",className:"GlueMsgGetResultRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"bool",name:"has_more",isNullable:!1},{type:"bool",name:"is_error",isNullable:!1},{type:"str",name:"data_json",isNullable:!1},{type:"raw",name:"data_raw",isNullable:!1}]},cncl_req:{name:"cncl_req",structName:"glue_msg_cancel_req",className:"GlueMsgCancelReq",fields:[{type:"int",name:"req_id",isNullable:!1}]},cncl_res:{name:"cncl_res",structName:"glue_msg_cancel_res",className:"GlueMsgCancelRes",fields:[{type:"bool",name:"success",isNullable:!1}]},slsv_req:{name:"slsv_req",structName:"glue_msg_slot_save_req",className:"GlueMsgSlotSaveReq",fields:[{type:"int",name:"id_slot",isNullable:!1}]},slsv_res:{name:"slsv_res",structName:"glue_msg_slot_save_res",className:"GlueMsgSlotSaveRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"str",name:"message",isNullable:!1},{type:"int",name:"n_tokens",isNullable:!1},{type:"raw",name:"data",isNullable:!1}]},slrs_req:{name:"slrs_req",structName:"glue_msg_slot_restore_req",className:"GlueMsgSlotRestoreReq",fields:[{type:"int",name:"id_slot",isNullable:!1},{type:"raw",name:"data",isNullable:!1}]},slrs_res:{name:"slrs_res",structName:"glue_msg_slot_restore_res",className:"GlueMsgSlotRestoreRes",fields:[{type:"bool",name:"success",isNullable:!1},{type:"str",name:"message",isNullable:!1},{type:"int",name:"n_tokens",isNullable:!1}]},tokn_req:{name:"tokn_req",structName:"glue_msg_tokenize_req",className:"GlueMsgTokenizeReq",fields:[{type:"str",name:"data_json",isNullable:!1}]},tokn_res:{name:"tokn_res",structName:"glue_msg_tokenize_res",className:"GlueMsgTokenizeRes",fields:[{type:"str",name:"data_json",isNullable:!1}]},dtkn_req:{name:"dtkn_req",structName:"glue_msg_detokenize_req",className:"GlueMsgDetokenizeReq",fields:[{type:"str",name:"data_json",isNullable:!1}]},dtkn_res:{name:"dtkn_res",structName:"glue_msg_detokenize_res",className:"GlueMsgDetokenizeRes",fields:[{type:"str",name:"data_json",isNullable:!1}]},tbop_req:{name:"tbop_req",structName:"glue_msg_test_backend_ops_req",className:"GlueMsgTestBackendOpsReq",fields:[{type:"arr_str",name:"args",isNullable:!1}]},tbop_res:{name:"tbop_res",structName:"glue_msg_test_backend_ops_res",className:"GlueMsgTestBackendOpsRes",fields:[{type:"int",name:"retcode",isNullable:!1},{type:"bool",name:"success",isNullable:!1}]}},te=new Uint8Array([71,76,85,69]),Ee=0,Ut=1,It=2,Tt=3,Lt=4,Ft=5,qt=6,Dt=7,Ot=8,zt=9,Wt=10,ot={str:Lt,int:It,float:Tt,bool:Ut,raw:Ft,arr_str:zt,arr_int:Dt,arr_float:Ot,arr_bool:qt,arr_raw:Wt,null:Ee};function jt(t){let e=0;const r=new DataView(t.buffer),n=()=>{const _=r.getUint32(e,!0);return e+=4,_},s=()=>{const _=r.getInt32(e,!0);return e+=4,_},a=()=>{const _=r.getFloat32(e,!0);return e+=4,_},l=()=>n()!==0,o=_=>{const N=_??n(),T=new TextDecoder().decode(t.slice(e,e+N));return e+=N,T},i=()=>{const _=n(),N=t.slice(e,e+_);return e+=_,N},d=_=>{const N=n(),T=new Array(N);for(let L=0;L<N;L++)T[L]=_();return T},m=()=>null,p=_=>{switch(_.type){case"str":return o();case"int":return s();case"float":return a();case"bool":return l();case"raw":return i();case"arr_str":return d(o);case"arr_int":return d(s);case"arr_float":return d(a);case"arr_bool":return d(l);case"arr_raw":return d(i);case"null":return m()}},w=t[0]===te[0]&&t[1]===te[1]&&t[2]===te[2]&&t[3]===te[3];if(e+=4,!w)throw new Error("Invalid magic number");if(n()!==at)throw new Error("Invalid version number");const h=o(8),S=lt[h];if(!S)throw new Error(`Unknown message name: ${h}`);const A={_name:h};for(const _ of S.fields){const N=n();if(N===Ee){if(!_.isNullable)throw new Error(`${h}: Expect field ${_.name} to be non-nullable`);A[_.name]=null;continue}if(N!==ot[_.type])throw new Error(`${h}: Expect field ${_.name} to have type ${_.type}`);A[_.name]=p(_)}return A}function Gt(t){const e=lt[t._name];if(!e)throw new Error(`Unknown message name: ${t._name}`);const r=[],n=u=>{const h=new ArrayBuffer(4);new DataView(h).setUint32(0,u,!0),r.push(new Uint8Array(h))},s=u=>{const h=new ArrayBuffer(4);new DataView(h).setInt32(0,u,!0),r.push(new Uint8Array(h))},a=u=>{const h=new ArrayBuffer(4);new DataView(h).setFloat32(0,u,!0),r.push(new Uint8Array(h))},l=u=>{n(u?1:0)},o=u=>{const h=new TextEncoder().encode(u);n(h.byteLength),r.push(h)},i=u=>{n(u.byteLength),r.push(u)},d=(u,h)=>{n(u.length);for(const S of u)h(S)};r.push(te),n(at);{const u=new TextEncoder().encode(t._name);r.push(u)}for(const u of e.fields){const h=t[u.name];if(!u.isNullable&&h==null)throw new Error(`${t._name}: Expect field ${u.name} to be non-nullable`);if(h==null){n(Ee);continue}switch(n(ot[u.type]),u.type){case"str":o(h);break;case"int":s(h);break;case"float":a(h);break;case"bool":l(h);break;case"raw":i(h);break;case"arr_str":d(h,o);break;case"arr_int":d(h,s);break;case"arr_float":d(h,a);break;case"arr_bool":d(h,l);break;case"arr_raw":d(h,i);break}}const m=r.reduce((u,h)=>u+h.byteLength,0),p=new Uint8Array(m);let w=0;for(const u of r)p.set(u,w),w+=u.byteLength;return p}new TextDecoder;var Ue=/-(\d{5})-of-(\d{5})\.gguf(?:\?.*)?$/,Ie=t=>{const e=t.match(Ue);return e?{baseURL:t.replace(Ue,""),current:parseInt(e[1]),total:parseInt(e[2])}:{baseURL:t,current:1,total:1}},$t=t=>{t.every(r=>!!r.name)&&t.length>1&&t.sort((n,s)=>{const a=Ie(n.name),l=Ie(s.name);return a.current-l.current})},Bt=t=>new Promise(e=>setTimeout(e,t)),Te=t=>typeof document>"u"?new URL(t,self.location.href).href:new URL(t,document.baseURI).href,Le=(t,e)=>Array(Math.max(e-String(t).length+1,0)).join("0")+t,he=t=>t.reduce((e,r)=>e+r,0),ce=t=>!!t?.startsWith,it="mmproj.gguf",ct="draft.gguf",Fe=t=>c(void 0,null,function*(){let e;try{e=yield xt(t)}catch{return{role:"model"}}if(e.arch==="clip")return{role:"mmproj"};if(e.type==="adapter")return{role:"lora"};if(e.arch==="dflash")return{role:"draft",spec_type:"draft-dflash"};if(e.arch==="eagle3")return{role:"draft",spec_type:"draft-eagle3"};if(e.splitCount<=1){const r=new Set,n=new Set;for(const s of e.tensorNames){const a=s.match(/^blk\.(\d+)\.(nextn\.)?/);a&&(r.add(a[1]),a[2]&&n.add(a[1]))}if(n.size>0&&[...r].every(s=>n.has(s)))return{role:"draft",spec_type:"draft-mtp"}}return{role:"model"}}),Ht=(t,e,...r)=>c(void 0,[t,e,...r],function*(n,s,a=[]){const l=[];let o=null,i=null;const d=[...a],m=(A,_)=>{if(i)throw new Error("More than one speculative draft model is given");i={blob:A,spec_type:_}};if(s){const A=yield Fe(s);m(s,A.role==="draft"?A.spec_type:"draft-simple")}for(const A of n){const _=yield Fe(A);if(_.role==="mmproj"){if(o)throw new Error("More than one mmproj file is given");o=A}else _.role==="lora"?d.push(A):_.role==="draft"?m(A,_.spec_type):l.push(A)}if(l.length===0)throw new Error("No model file is given");l.length===1&&l.splice(0,1,...yield Pt(l[0])),$t(l);const p=l.map((A,_)=>({blob:A,name:`model-${Le(_+1,5)}-of-${Le(l.length,5)}.gguf`})),w=o?{blob:o,name:it}:null,u=i,h=u?{blob:u.blob,name:ct,spec_type:u.spec_type}:null,S=d.map((A,_)=>({blob:A,name:`lora-${_+1}.gguf`}));return{llm:p,mmproj:w,draft:h,loras:S,all:[...p,...w?[w]:[],...h?[{blob:h.blob,name:h.name}]:[],...S]}}),qe=()=>(t=>c(void 0,null,function*(){try{return typeof MessageChannel<"u"&&new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)),WebAssembly.validate(t)}catch{return!1}}))(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11])),Jt=()=>c(void 0,null,function*(){return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,8,1,6,0,6,64,25,11,11]))}),Yt=()=>c(void 0,null,function*(){return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}),ie=()=>!!WebAssembly.Suspending,De=()=>!!navigator.gpu,dt=()=>WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,15,1,13,0,65,0,253,15,65,0,253,15,253,128,2,11])),Kt=()=>c(void 0,null,function*(){if(!(yield Jt()))throw new Error("WebAssembly runtime does not support exception handling");if(!(yield Yt()))throw new Error("WebAssembly runtime does not support SIMD")}),fe=()=>!!navigator.userAgent.match(/Firefox\/([0-9\.]+)(?:\s|$)/),Vt=/^.*\.gguf(?:\?.*)?$/,Qt=t=>Vt.test(t),ut=()=>!!navigator.userAgent.match(/Version\/([0-9\._]+).*Mobile.*Safari.*/),ht=t=>{const e=URL.createObjectURL(ce(t)?new Blob([t],{type:"text/javascript"}):t);return new Worker(e,{type:"module"})},Xt=t=>(...e)=>{let r=[],n,s;return r.push(new Promise((a,l)=>{n=a,s=l})),t(...e,(a,l,o)=>{if(o){s(o);return}n([a,l]),r.push(new Promise((i,d)=>{n=i,s=d}))}),(function(){return Re(this,null,function*(){let a;for(let l=0,o=!1;!o;l++)[a,o]=yield new Y(r[l]),delete r[l],a!==void 0&&(yield a)})})()},Ae=t=>ie()||t,Zt=()=>!ie()||!dt(),Oe=16,me={autoMinSize:2.5*1024*1024*1024,mainMemMax:3584,singleThreadMemMax:4096},pe="b13358-08c00f2",en=`// Start the main llama.cpp
let wllamaMalloc;
let wllamaStart;
let wllamaAction;
let wllamaExit;
let wllamaDebug;
let wllamaRpcServe;

let Module = null;
let lastStack = '';
let isAborted = false;
let hasMultithread = false;

//////////////////////////////////////////////////////////////
// UTILS
//////////////////////////////////////////////////////////////

// send message back to main thread
const msg = (data, transfer) => postMessage(data, transfer);

// Convert CPP log into JS log
const cppLogToJSLog = (line) => {
  const matched = line.match(/@@(DEBUG|INFO|WARN|ERROR)@@(.*)/);
  return !!matched
    ? {
        level: (matched[1] === 'INFO' ? 'debug' : matched[1]).toLowerCase(),
        text: matched[2],
      }
    : { level: 'log', text: line };
};

const getHeapU8 = () => {
  const buffer = Module.wasmMemory.buffer;
  return new Uint8Array(buffer);
};

// Get module config that forwards stdout/err to main thread
const getWModuleConfig = (_argMainScriptBlob, wasmModule) => {
  var pathConfig = RUN_OPTIONS.pathConfig;
  var pthreadPoolSize = RUN_OPTIONS.nbThread;
  var argMainScriptBlob = _argMainScriptBlob;

  hasMultithread = pthreadPoolSize > 1;

  msg({
    verb: 'console.debug',
    args: [
      \`Multithread enabled: \${hasMultithread}, pthreadPoolSize: \${pthreadPoolSize}\`,
    ],
  });

  if (!pathConfig['wllama.wasm']) {
    throw new Error('"wllama.wasm" is missing in pathConfig');
  }
  return {
    noInitialRun: true,
    // wasm is compiled by main thread; onSuccess needs the module to share it with pthreads
    instantiateWasm: function (imports, onSuccess) {
      WebAssembly.instantiate(wasmModule, imports)
        .then((instance) => onSuccess(instance, wasmModule))
        .catch(handleError);
      return {};
    },
    print: function (text) {
      if (arguments.length > 1)
        text = Array.prototype.slice.call(arguments).join(' ');
      msg({ verb: 'console.log', args: [text] });
    },
    printErr: function (text) {
      if (arguments.length > 1)
        text = Array.prototype.slice.call(arguments).join(' ');
      if (text.startsWith('@@STACK@@')) {
        lastStack = text.slice('@@STACK@@'.length);
        return;
      }
      const logLine = cppLogToJSLog(text);
      msg({ verb: 'console.' + logLine.level, args: [logLine.text] });
    },
    locateFile: function (filename, basePath) {
      const p = pathConfig[filename];
      const truncate = (str) =>
        str.length > 128 ? \`\${str.substr(0, 128)}...\` : str;
      if (filename.match(/wllama\\.worker\\.js/)) {
        msg({
          verb: 'console.error',
          args: [
            '"wllama.worker.js" is removed from v2.2.1. Hint: make sure to clear browser\\'s cache.',
          ],
        });
      } else {
        msg({
          verb: 'console.debug',
          args: [\`Loading "\${filename}" from "\${truncate(p)}"\`],
        });
        return p;
      }
    },
    mainScriptUrlOrBlob: hasMultithread
      ? argMainScriptBlob
      : 'throw new Error("Multithreading is not enabled")',
    pthreadPoolSize: hasMultithread ? pthreadPoolSize : 0,
    wasmMemory: hasMultithread ? getWasmMemory() : null,
    onAbort: function (reason) {
      isAborted = true;
      rpcFailAll();
      // the reason can be an Error (for example a failed wasm instantiate)
      const message = reason?.message ?? String(reason);
      msg({ verb: 'signal.abort', args: ['abort', message, lastStack, null] });
    },
    onExit: function (code) {
      isAborted = true;
      const callstack = new Error().stack.toString();
      msg({
        verb: 'signal.abort',
        args: ['abort', 'exit(' + code + ')', callstack, null],
      });
    },
  };
};

// Get the memory to be used by wasm. (Only used in multi-thread mode)
// Because we have a weird OOM issue on iOS, we need to try some values
// See: https://github.com/emscripten-core/emscripten/issues/19144
//      https://github.com/godotengine/godot/issues/70621
const getWasmMemory = () => {
  let minBytes = 128 * 1024 * 1024;
  let maxBytes = 4096 * 1024 * 1024;
  let stepBytes = 128 * 1024 * 1024;
  while (maxBytes > minBytes) {
    try {
      const wasmMemory = new WebAssembly.Memory({
        initial: minBytes / 65536,
        maximum: maxBytes / 65536,
        shared: true,
      });
      return wasmMemory;
    } catch (e) {
      maxBytes -= stepBytes;
      continue; // retry
    }
  }
  throw new Error('Cannot allocate WebAssembly.Memory');
};

//////////////////////////////////////////////////////////////
// MODEL FILES
//////////////////////////////////////////////////////////////

// name -> { size, blob }. The worker has the blob only without async read, see _wllama_js_file_read_sync
const fsFiles = {};

// Called from EM_JS stub in cpp/wllama-patch.cpp, returns -1 if there is no such file
const _wllama_js_file_size = (path) =>
  fsFiles[_stripModelsPrefix(path)]?.size ?? -1;

//////////////////////////////////////////////////////////////
// ASYNC FILE READ
//////////////////////////////////////////////////////////////

let isAwaitReading = false;
let pendingReadPromise = null;
let pendingReadResolve = null;
let pendingReadReject = null;

const _stripModelsPrefix = (path) => path.replace(/^\\/?models\\//, '');

// reads are split in chunks of READ_CHUNK at most (postMessage cannot send an ArrayBuffer bigger than 2GB).
// Each chunk is a new ArrayBuffer, garbage once copied to the heap: small chunks keep that garbage small while loading.
// llama.cpp uploads the weights to the GPU and to rpc workers in reads of 1MB, one round trip to the main thread each,
// so sequential reads get a read-ahead that grows (8 times the read, then 4 times more each time) up to READ_CHUNK; other reads (small tensors, the loader jumps between them) get only what they ask for
const READ_CHUNK = 32 * 1024 * 1024;
let readAhead = null; // { name, offset, bytes }: the rest of the last chunk
let seqName = null; // the next sequential read is name at seqNext
let seqNext = -1;
let seqWindow = 0;

// Files of the OPFS cache are read with a sync access handle, straight into the heap: no Blob, no round trip to the main thread
// (12-25x faster on Android). It is opened when needed and closed after each wasm call, so the cache can change the file in between
const opfsFiles = {}; // name -> { path (in OPFS), size, access, failed }

// returns the number of bytes read, or -1 to read the Blob instead
const opfsRead = async (name, offset, req_size, out_ptr) => {
  const f = opfsFiles[name];
  if (!f || f.failed) return -1;
  try {
    if (!f.access) {
      let dir = await navigator.storage.getDirectory();
      for (const d of f.path.slice(0, -1))
        dir = await dir.getDirectoryHandle(d);
      const handle = await dir.getFileHandle(f.path[f.path.length - 1]);
      f.access = await handle.createSyncAccessHandle({ mode: 'read-only' });
      if (f.access.getSize() !== f.size) {
        throw new Error('the file in the cache changed');
      }
      if (!f.used) {
        f.used = true;
        msg({
          verb: 'console.debug',
          args: [\`Reading \${name} with an OPFS sync access handle\`],
        });
      }
    }
    return f.access.read(getHeapU8().subarray(out_ptr, out_ptr + req_size), {
      at: offset,
    });
  } catch (err) {
    // for example: another tab has the file open, or the browser does not have sync access handles
    f.failed = true;
    msg({
      verb: 'console.warn',
      args: [
        \`Cannot read \${name} with an OPFS sync access handle, reading the Blob instead: \${err}\`,
      ],
    });
    return -1;
  }
};

const opfsCloseAll = () => {
  for (const f of Object.values(opfsFiles)) {
    if (f.access) {
      try {
        f.access.close();
      } catch {}
      f.access = null;
    }
  }
};

// Called from EM_ASYNC_JS stub in cpp/wllama-patch.cpp (path is already a JS string)
const _wllama_js_file_read = async (path, offset, req_size, out_ptr) => {
  const name = _stripModelsPrefix(path);
  const n = await opfsRead(name, offset, req_size, out_ptr);
  if (n >= 0) return n;
  let total = 0;
  while (total < req_size) {
    const pos = offset + total;
    const left = req_size - total;
    const ra = readAhead;
    if (
      ra &&
      ra.name === name &&
      pos >= ra.offset &&
      pos < ra.offset + ra.bytes.length
    ) {
      const start = pos - ra.offset;
      const n = Math.min(left, ra.bytes.length - start);
      getHeapU8().set(ra.bytes.subarray(start, start + n), out_ptr + total);
      total += n;
      seqName = name;
      seqNext = pos + n;
      continue;
    }
    const sequential = name === seqName && pos === seqNext;
    seqWindow = sequential ? Math.max(seqWindow * 4, left * 8) : 0;
    const size = Math.min(READ_CHUNK, Math.max(left, seqWindow));
    const bytes = await readFileBytes(name, pos, size);
    const n = Math.min(left, bytes.length);
    getHeapU8().set(bytes.subarray(0, n), out_ptr + total);
    total += n;
    readAhead = bytes.length > n ? { name, offset: pos, bytes } : null;
    seqName = name;
    seqNext = pos + n;
    if (n < left && bytes.length < size) break; // end of file
  }
  return total;
};

const readFileBytes = async (name, offset, req_size) => {
  pendingReadPromise = new Promise((res, rej) => {
    pendingReadResolve = res;
    pendingReadReject = rej;
  });
  isAwaitReading = true;

  postMessage({ verb: 'fs.read_req', args: [name, offset, req_size] });

  let data;
  try {
    data = await pendingReadPromise;
  } finally {
    isAwaitReading = false;
    pendingReadPromise = null; // do not keep the read buffer alive
    pendingReadResolve = null;
    pendingReadReject = null;
  }
  return new Uint8Array(data);
};

// Called from EM_JS stub in cpp/wllama-patch.cpp. Without async read (no JSPI, not compat), the wasm cannot wait for the main thread,
// so the worker reads the Blob itself. Returns the number of bytes read, or -1 on error
const _wllama_js_file_read_sync = (path, offset, req_size, out_ptr) => {
  const name = _stripModelsPrefix(path);
  try {
    const reader = new FileReaderSync();
    const blob = fsFiles[name].blob;
    let total = 0;
    while (total < req_size) {
      const pos = offset + total;
      const size = Math.min(READ_CHUNK, req_size - total);
      const bytes = new Uint8Array(
        reader.readAsArrayBuffer(blob.slice(pos, pos + size))
      );
      getHeapU8().set(bytes, out_ptr + total);
      total += bytes.length;
      if (bytes.length < size) break; // end of file
    }
    return total;
  } catch (err) {
    msg({ verb: 'console.error', args: [\`Cannot read \${name}: \${err}\`] });
    return -1;
  }
};

//////////////////////////////////////////////////////////////
// MAIN CODE
//////////////////////////////////////////////////////////////

const callWrapper = (name, ret, args, isAsync) => {
  const fn = Module.cwrap(
    name,
    ret,
    args,
    isAsync ? { async: true } : undefined
  );
  return async (action, req) => {
    // console.log(\`Calling \${name} with action:\`, action, 'and req:', req);
    let result;
    try {
      if (args.length === 2) {
        result = isAsync ? await fn(action, req) : fn(action, req);
      } else {
        result = fn();
      }
    } catch (ex) {
      console.error(ex);
      throw ex;
    }
    return result;
  };
};

// re-entering the wasm while a call is suspended (JSPI / asyncify) corrupts its state, so only one call runs at a time and the rest wait in the queue
let wasmCallBusy = false;
const wasmCallQueue = [];

const runWasmCall = async (callbackId, fn) => {
  if (isAborted) {
    // the wasm is dead, fail fast instead of calling into it
    msg({ callbackId, err: 'wllama has crashed, please reload the module' });
    return;
  }
  if (wasmCallBusy) {
    wasmCallQueue.push({ callbackId, fn });
    return;
  }
  wasmCallBusy = true;
  try {
    await fn();
  } finally {
    opfsCloseAll();
    wasmCallBusy = false;
    if (isAborted) {
      // do not touch the wasm again after it aborted; the main thread already rejected the queued tasks
      wasmCallQueue.length = 0;
    } else {
      const next = wasmCallQueue.shift();
      if (next) runWasmCall(next.callbackId, next.fn);
    }
  }
};

const runAction = async (data) => {
  const { args, callbackId } = data;
  const argAction = args[0];
  const argEncodedMsg = args[1];
  try {
    // >>> 0: a wasm32 pointer above 2GB arrives as a negative number
    const inputPtr = (await wllamaMalloc(argEncodedMsg.byteLength, 0)) >>> 0;
    // copy data to wasm heap
    const inputBuffer = new Uint8Array(
      getHeapU8().buffer,
      Number(inputPtr),
      argEncodedMsg.byteLength
    );
    inputBuffer.set(argEncodedMsg, 0);
    const outputPtr = (await wllamaAction(argAction, inputPtr)) >>> 0;
    if (!Number(outputPtr)) {
      msg({
        callbackId,
        err: \`Action "\${argAction}" failed, see the native log\`,
      });
      return;
    }
    // length of output buffer is written at the first 4 bytes of input buffer
    const outputLen = new Uint32Array(
      getHeapU8().buffer,
      Number(inputPtr),
      1
    )[0];
    // copy the output buffer to JS heap
    const outputBuffer = new Uint8Array(outputLen);
    const outputSrcView = new Uint8Array(
      getHeapU8().buffer,
      Number(outputPtr),
      outputLen
    );
    outputBuffer.set(outputSrcView, 0); // copy it
    msg({ callbackId, result: outputBuffer }, [outputBuffer.buffer]);
  } catch (err) {
    handleError(err);
  }
};

function handleError(err) {
  // If WASM already aborted, onAbort already sent signal.abort; skip to avoid
  // re-reporting the resulting WebAssembly.RuntimeError as a JS exception.
  if (isAborted) return;

  const message = err ? err.message || String(err) : 'Unknown error';
  const stack = err ? err.stack || String(err) : '';
  msg({
    verb: 'signal.abort',
    args: ['exception', message, stack, err],
  });
}

onmessage = async (e) => {
  if (!e.data) return;
  const { verb, args, callbackId } = e.data;

  // fs.read_res arrives while wasm is JSPI-suspended; resolve the pending promise.
  if (verb === 'fs.read_res') {
    if (pendingReadResolve) {
      pendingReadResolve(args[0]);
    }
    return;
  }

  // Guard: while awaiting a file read, reject any other incoming task.
  if (isAwaitReading) {
    if (callbackId) {
      msg({
        callbackId,
        err: 'Worker is suspended waiting for file data (JSPI)',
      });
    }
    return;
  }

  if (!callbackId) {
    msg({ verb: 'console.error', args: ['callbackId is required', e.data] });
    return;
  }

  if (verb === 'module.init') {
    const argMainScriptBlob = args[0];
    const argUseAsyncFile = args[1];
    const argWasmModule = args[2];
    const argRpc = args[3]; // { env, channels } of the rpc workers
    try {
      Module = getWModuleConfig(argMainScriptBlob, argWasmModule);
      if (argRpc) {
        rpcSetChannels(argRpc.channels);
        // ggml-rpc does its I/O in a thread per server: send the channels to the pthread workers, and add one thread per server (the exception to the pool size rule, see README-dev.md)
        const BaseWorker = self.Worker;
        self.Worker = class extends BaseWorker {
          constructor(...a) {
            super(...a);
            this.postMessage({ cmd: 'wllamaRpc', channels: argRpc.channels });
          }
        };
        if (Module.pthreadPoolSize) {
          Module.pthreadPoolSize += argRpc.channels.length;
        }
      }
      Module.preRun = () => {
        if (argUseAsyncFile) {
          Module.ENV['USE_ASYNC_FILE'] = '1';
        }
        Object.assign(Module.ENV, argRpc?.env ?? {});
      };
      Module.onRuntimeInitialized = () => {
        // async call once module is ready
        // init cwrap
        const pointer = 'number';
        // TODO: note sure why emscripten cannot bind if there is only 1 argument
        wllamaMalloc = callWrapper('wllama_malloc', pointer, [
          'number',
          pointer,
        ]);
        wllamaStart = callWrapper('wllama_start', 'string', [], true);
        wllamaAction = callWrapper(
          'wllama_action',
          pointer,
          ['string', pointer],
          true
        );
        wllamaExit = callWrapper('wllama_exit', 'string', []);
        wllamaDebug = callWrapper('wllama_debug', 'string', []);
        wllamaRpcServe = Module.cwrap(
          'wllama_rpc_serve',
          null,
          ['number', 'number'],
          { async: true }
        );
        msg({ callbackId, result: null });
      };
      wModuleInit();
    } catch (err) {
      handleError(err);
    }
    return;
  }

  if (verb === 'fs.add') {
    const [argFilename, argSize, argBlob, argOpfsPath] = args;
    fsFiles[argFilename] = { size: argSize, blob: argBlob };
    if (argOpfsPath) {
      opfsFiles[argFilename] = {
        path: argOpfsPath,
        size: argSize,
        access: null,
        failed: false,
      };
    }
    msg({ callbackId, result: null });
    return;
  }

  // rpc worker: serve the CPU backend to the main wasm, this call never returns
  if (verb === 'rpc.serve') {
    const [port, nThreads] = args;
    msg({ callbackId, result: null });
    wllamaRpcServe(port, nThreads).catch((err) => {
      rpcFailAll();
      handleError(err);
    });
    return;
  }

  if (verb === 'wllama.start') {
    await runWasmCall(callbackId, async () => {
      try {
        const result = await wllamaStart();
        msg({ callbackId, result });
      } catch (err) {
        handleError(err);
      }
    });
    return;
  }

  if (verb === 'wllama.action') {
    await runWasmCall(callbackId, () => runAction(e.data));
    return;
  }

  if (verb === 'wllama.exit') {
    await runWasmCall(callbackId, async () => {
      try {
        const result = await wllamaExit();
        msg({ callbackId, result });
      } catch (err) {
        handleError(err);
      }
    });
    return;
  }

  if (verb === 'wllama.debug') {
    await runWasmCall(callbackId, async () => {
      try {
        const result = await wllamaDebug();
        msg({ callbackId, result });
      } catch (err) {
        handleError(err);
      }
    });
    return;
  }
};
`,tn=`let accessHandle;
let fileHandler;
let writePos = 0;
let abortController = new AbortController();

// keep the first \`offset\` bytes, the next writes go after them
async function openFile(filename, offset = 0) {
  const opfsRoot = await navigator.storage.getDirectory();
  const cacheDir = await opfsRoot.getDirectoryHandle('cache', { create: true });
  fileHandler = await cacheDir.getFileHandle(filename, { create: true });
  accessHandle = await fileHandler.createSyncAccessHandle();
  accessHandle.truncate(offset);
  writePos = offset;
}

async function writeFile(buf) {
  await writeFileAt(buf, writePos);
  writePos += buf.byteLength;
}

async function writeFileAt(buf, pos) {
  let n;
  try {
    n = accessHandle.write(buf, { at: pos });
  } catch (e) {
    // iOS Safari can close the handle in the middle of a download, open a new one and try once more
    if (e?.name !== 'InvalidStateError') throw e;
    accessHandle = await fileHandler.createSyncAccessHandle();
    n = accessHandle.write(buf, { at: pos });
  }
  // Chrome stops a file at 2000MB in an incognito window, the write returns a wrong count instead of throwing
  if (n !== buf.byteLength) {
    throw new DOMException(
      \`Cannot write past \${pos} bytes, the storage is full\`,
      'QuotaExceededError'
    );
  }
}

async function closeFile() {
  accessHandle.flush();
  accessHandle.close();
}

async function writeTextFile(filename, str) {
  await openFile(filename);
  await writeFile(new TextEncoder().encode(str));
  await closeFile();
}

const throttled = (func, delay) => {
  let lastRun = 0;
  return (...args) => {
    const now = Date.now();
    if (now - lastRun > delay) {
      lastRun = now;
      func.apply(null, args);
    }
  };
};

const assertNonNull = (val) => {
  if (val === null || val === undefined) {
    throw new Error('OPFS Worker: Assertion failed');
  }
};

// respond to main thread
const resOK = () => postMessage({ ok: true });
const resProgress = (loaded, total) =>
  postMessage({ progress: { loaded, total } });
const resErr = (err) => postMessage({ err });

onmessage = async (e) => {
  try {
    if (!e.data) return;

    /**
     * @param {Object} e.data
     *
     * Fine-control FS actions:
     * - { action: 'open', filename: 'string', offset: number }
     * - { action: 'write', buf: ArrayBuffer }
     * - { action: 'close' }
     *
     * Simple write API:
     * - { action: 'write-simple', filename: 'string', buf: ArrayBuffer }
     *
     * Download API:
     * - { action: 'download', url: 'string', filename: 'string', options: Object, metadataFileName: 'string' }
     * - { action: 'download-abort' }
     */
    const {
      action,
      filename,
      buf,
      url,
      options,
      metadataFileName,
      metadataAdditional,
    } = e.data;

    if (action === 'open') {
      assertNonNull(filename);
      await openFile(filename, e.data.offset ?? 0);
      return resOK();
    } else if (action === 'write') {
      assertNonNull(buf);
      await writeFile(buf);
      return resOK();
    } else if (action === 'write-at') {
      assertNonNull(buf);
      await writeFileAt(buf, e.data.pos);
      return resOK();
    } else if (action === 'close') {
      await closeFile();
      return resOK();
    } else if (action === 'write-simple') {
      assertNonNull(filename);
      assertNonNull(buf);
      await openFile(filename);
      await writeFile(buf);
      await closeFile();
      return resOK();
    } else if (action === 'download') {
      assertNonNull(url);
      assertNonNull(filename);
      assertNonNull(metadataFileName);
      assertNonNull(options);
      assertNonNull(options.aborted);
      abortController = new AbortController();
      if (options.aborted) abortController.abort();
      const response = await fetch(url, {
        ...options,
        signal: abortController.signal,
      });
      const contentLength = response.headers.get('content-length');
      const etag = (response.headers.get('etag') || '').replace(
        /[^A-Za-z0-9]/g,
        ''
      );
      const total = parseInt(contentLength, 10);
      const reader = response.body.getReader();
      await openFile(filename);
      let loaded = 0;
      const throttledProgress = throttled(resProgress, 100);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        loaded += value.byteLength;
        await writeFile(value);
        throttledProgress(loaded, total);
      }
      resProgress(total, total); // 100% done
      await closeFile();
      // make sure this is in-sync with CacheEntryMetadata
      await writeTextFile(
        metadataFileName,
        JSON.stringify({
          originalURL: url,
          originalSize: total,
          etag,
          ...metadataAdditional,
        })
      );
      return resOK();
    } else if (action === 'download-abort') {
      if (abortController) {
        abortController.abort();
      }
      return;
    }

    throw new Error('OPFS Worker: Invalid action', e.data);
  } catch (err) {
    return resErr(err);
  }
};
`,nn=`// Firefox resolves WebGPU promises (onSubmittedWorkDone, mapAsync) only on a 100 ms timer: https://bugzilla.mozilla.org/show_bug.cgi?id=1870699
// A read back of a WebGPU canvas makes Firefox poll the device at once, and the poll also resolves our pending promises.
// So after each wait starts, we draw a 1x1 WebGPU canvas into a 2D canvas. See "Patches" in README-dev.md
(() => {
  if (
    typeof GPUAdapter === 'undefined' ||
    !/Firefox\\//.test(navigator.userAgent)
  ) {
    return;
  }

  let device = null;
  let gpuCanvas = null;
  let gpuCtx = null;
  let ctx2d = null;

  const requestDevice = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (...args) {
    device = await requestDevice.apply(this, args);
    return device;
  };

  const poll = () => {
    if (!device) {
      return;
    }
    try {
      if (!gpuCanvas) {
        gpuCanvas = new OffscreenCanvas(1, 1);
        gpuCtx = gpuCanvas.getContext('webgpu');
        gpuCtx.configure({
          device,
          format: navigator.gpu.getPreferredCanvasFormat(),
          alphaMode: 'opaque',
        });
        ctx2d = new OffscreenCanvas(1, 1).getContext('2d');
      }
      // without new work on the canvas, Firefox gives the last frame and does not poll
      const encoder = device.createCommandEncoder();
      encoder
        .beginRenderPass({
          colorAttachments: [
            {
              view: gpuCtx.getCurrentTexture().createView(),
              loadOp: 'clear',
              storeOp: 'store',
            },
          ],
        })
        .end();
      device.queue.submit([encoder.finish()]);
      ctx2d.drawImage(gpuCanvas, 0, 0);
    } catch (e) {
      // stop polling, the waits use the 100 ms timer again
      console.warn('wllama: WebGPU poll patch disabled:', e);
      device = null;
    }
  };

  const onSubmittedWorkDone = GPUQueue.prototype.onSubmittedWorkDone;
  GPUQueue.prototype.onSubmittedWorkDone = function (...args) {
    const promise = onSubmittedWorkDone.apply(this, args);
    poll();
    return promise;
  };

  const mapAsync = GPUBuffer.prototype.mapAsync;
  GPUBuffer.prototype.mapAsync = function (...args) {
    const promise = mapAsync.apply(this, args);
    poll();
    return promise;
  };
})();
`,ze=`// transport for ggml-rpc between wasm instances, see cpp/wllama-rpc-transport.cpp
// this code runs in the main worker and in the pthread workers: on the client, ggml-rpc does its I/O in its own thread

// a channel links the client wasm to one server wasm, see cpp/wllama-rpc-transport.cpp
// int32 header: connection id, closed connection id, head and tail of the client->server and server->client rings,
// accepted connection id, and a flag set when the server is gone
const RPC_CONN = 0;
const RPC_CLOSED = 1;
const RPC_RING_IDX = [2, 3, 4, 5];
const RPC_ACCEPTED = 6;
const RPC_FAILED = 7;
const RPC_HEADER_BYTES = 64;
const RPC_WAIT_MS = 100;
const rpcChannels = {}; // port -> channel

// main worker: Module.wasmMemory; pthread worker: the emscripten global wasmMemory
const rpcHeapU8 = () =>
  new Uint8Array(
    (typeof wasmMemory !== 'undefined' ? wasmMemory : Module.wasmMemory).buffer
  );

const rpcSetChannels = (channels) => {
  for (const { port, sab, role } of channels) {
    const cap = (sab.byteLength - RPC_HEADER_BYTES) / 2; // power of 2
    const c2s = {
      head: 2,
      tail: 3,
      data: new Uint8Array(sab, RPC_HEADER_BYTES, cap),
    };
    const s2c = {
      head: 4,
      tail: 5,
      data: new Uint8Array(sab, RPC_HEADER_BYTES + cap, cap),
    };
    rpcChannels[port] = {
      hdr: new Int32Array(sab, 0, RPC_HEADER_BYTES / 4),
      cap,
      tx: role === 'client' ? c2s : s2c,
      rx: role === 'client' ? s2c : c2s,
      served: 0,
    };
  }
};

const rpcIsOpen = (ch, conn) =>
  Atomics.load(ch.hdr, RPC_CONN) === conn &&
  Atomics.load(ch.hdr, RPC_CLOSED) !== conn &&
  Atomics.load(ch.hdr, RPC_FAILED) === 0;

const rpcWakeAll = (hdr) => {
  for (const i of [RPC_CONN, ...RPC_RING_IDX, RPC_ACCEPTED]) {
    Atomics.notify(hdr, i);
  }
};

const _wllama_rpc_has = (port) => (rpcChannels[port] ? 1 : 0);

// server: wait for the next connection from the client
// the previous connection is done here, so the rings are reset here and not by the client:
// otherwise the server could still read the new connection's data for the previous one
const _wllama_rpc_accept = (port) => {
  const ch = rpcChannels[port];
  if (!ch) return 0;
  while (true) {
    const conn = Atomics.load(ch.hdr, RPC_CONN);
    if (conn > ch.served) {
      ch.served = conn;
      for (const i of RPC_RING_IDX) Atomics.store(ch.hdr, i, 0);
      Atomics.store(ch.hdr, RPC_ACCEPTED, conn);
      Atomics.notify(ch.hdr, RPC_ACCEPTED);
      return conn;
    }
    Atomics.wait(ch.hdr, RPC_CONN, conn, RPC_WAIT_MS);
  }
};

// client: start a new connection, and wait for the server to accept it (it resets the rings)
const _wllama_rpc_connect = (port) => {
  const ch = rpcChannels[port];
  if (!ch) return 0;
  const conn = Atomics.add(ch.hdr, RPC_CONN, 1) + 1;
  // the server can be waiting for data of the previous connection
  rpcWakeAll(ch.hdr);
  while (true) {
    if (Atomics.load(ch.hdr, RPC_FAILED) !== 0) return 0;
    const accepted = Atomics.load(ch.hdr, RPC_ACCEPTED);
    // a newer connection was accepted: this one is already closed
    if (accepted >= conn) return accepted === conn ? conn : 0;
    Atomics.wait(ch.hdr, RPC_ACCEPTED, accepted, RPC_WAIT_MS);
  }
};

// head and tail count bytes and wrap at 2^31, (head - tail) | 0 is still the used size
const _wllama_rpc_send = (port, conn, ptr, size) => {
  const ch = rpcChannels[port];
  const { hdr, cap, tx } = ch;
  let done = 0;
  while (done < size) {
    if (!rpcIsOpen(ch, conn)) return 0;
    const head = Atomics.load(hdr, tx.head);
    const tail = Atomics.load(hdr, tx.tail);
    const free = cap - ((head - tail) | 0);
    if (free === 0) {
      Atomics.wait(hdr, tx.tail, tail, RPC_WAIT_MS);
      continue;
    }
    const pos = head & (cap - 1);
    const n = Math.min(free, size - done, cap - pos);
    tx.data.set(rpcHeapU8().subarray(ptr + done, ptr + done + n), pos);
    Atomics.store(hdr, tx.head, (head + n) | 0);
    Atomics.notify(hdr, tx.head);
    done += n;
  }
  return 1;
};

const _wllama_rpc_recv = (port, conn, ptr, size) => {
  const ch = rpcChannels[port];
  const { hdr, cap, rx } = ch;
  let done = 0;
  while (done < size) {
    const head = Atomics.load(hdr, rx.head);
    const tail = Atomics.load(hdr, rx.tail);
    const used = (head - tail) | 0;
    if (used === 0) {
      if (!rpcIsOpen(ch, conn)) return 0;
      Atomics.wait(hdr, rx.head, head, RPC_WAIT_MS);
      continue;
    }
    const pos = tail & (cap - 1);
    const n = Math.min(used, size - done, cap - pos);
    rpcHeapU8().set(rx.data.subarray(pos, pos + n), ptr + done);
    Atomics.store(hdr, rx.tail, (tail + n) | 0);
    Atomics.notify(hdr, rx.tail);
    done += n;
  }
  return 1;
};

const _wllama_rpc_close = (port, conn) => {
  const ch = rpcChannels[port];
  if (!ch) return;
  Atomics.store(ch.hdr, RPC_CLOSED, conn);
  rpcWakeAll(ch.hdr);
};

// server: the wasm failed, so the client fails its pending and next calls instead of waiting forever
const rpcFailAll = () => {
  for (const ch of Object.values(rpcChannels)) {
    Atomics.store(ch.hdr, RPC_FAILED, 1);
    rpcWakeAll(ch.hdr);
  }
};

// pthread workers get the channels as their first message, see the Worker wrapper in llama-cpp.js
self.addEventListener('message', (e) => {
  if (e.data?.cmd === 'wllamaRpc') {
    rpcSetChannels(e.data.channels);
    e.stopImmediatePropagation();
  }
});
`,ft=new WeakMap,rn=t=>ft.get(t),sn=class{isSupported(){var t;return typeof navigator<"u"&&"storage"in navigator&&!!((t=navigator.storage)!=null&&t.getDirectory)}read(t){return c(this,null,function*(){try{const n=yield(yield(yield re()).getFileHandle(t)).getFile();return ft.set(n,[mt,t]),n}catch{return null}})}write(t,e,r,n=0){return c(this,null,function*(){const s=yield We(t,n),a=e.getReader();try{for(;;){const{done:l,value:o}=yield a.read();if(l)break;yield s.write(o)}}finally{yield s.close()}})}canWriteAt(){return!0}openWriter(t,e){return c(this,null,function*(){const r=yield We(t,e);let n=Promise.resolve();const s=a=>n=n.then(a,a);return{write:(a,l)=>s(()=>r.writeAt(a,l)),close:()=>s(()=>r.close())}})}getSize(t){return c(this,null,function*(){try{return(yield(yield(yield re()).getFileHandle(t)).getFile()).size}catch{return-1}})}list(){return c(this,null,function*(){const t=yield re(),e=[];try{for(var r=Xe(t.entries()),n,s,a;n=!(s=yield r.next()).done;n=!1){const[l,o]=s.value;if(o.kind==="file"){const i=yield o.getFile();e.push({key:l,size:i.size})}}}catch(l){a=[l]}finally{try{n&&(s=r.return)&&(yield s.call(r))}finally{if(a)throw a[0]}}return e})}delete(t){return c(this,null,function*(){try{yield(yield re()).removeEntry(t)}catch(e){if(e?.name!=="NotFoundError")throw e}})}},mt="cache";function re(){return c(this,null,function*(){return(yield navigator.storage.getDirectory()).getDirectoryHandle(mt,{create:!0})})}function We(t,e){return c(this,null,function*(){const r=ht(tn);let n,s;r.onmessage=l=>{l.data.ok?n(null):l.data.err&&s(l.data.err)},r.onerror=l=>{var o;return s?.((o=l.message)!=null?o:l)};const a=l=>new Promise((o,i)=>{n=o,s=i,r.postMessage(l,ut()?void 0:{transfer:"buf"in l&&l.buf?[l.buf.buffer]:[]})});return yield a({action:"open",filename:t,offset:e}),{write:l=>a({action:"write",buf:l}),writeAt:(l,o)=>a({action:"write-at",buf:o,pos:l}),close:()=>c(this,null,function*(){yield a({action:"close"}),r.terminate()})}})}var an="fs.read_req",je="wllama_js",ln=`
if (!WebAssembly.Suspending) {
  // JSPI not available - stubs that keep the import/export tables valid.
  // Suspending wraps imports: identity is fine since async imports won't be called.
  WebAssembly.Suspending = function (fn) {
    // console.log(fn.toString());
    return fn;
  };
  // promising wraps exports: must return a Promise so ccall's ret.then() works.
  WebAssembly.promising = function (fn) {
    return function (...args) {
      try {
        return Promise.resolve(fn(...args));
      } catch (e) {
        return Promise.reject(e);
      }
    };
  };
}
`,_e=class{constructor(t,e,r,n){f(this,"resources"),f(this,"logger"),f(this,"suppressNativeLog"),f(this,"taskQueue",[]),f(this,"taskId",1),f(this,"resultQueue",[]),f(this,"busy",!1),f(this,"exited",!1),f(this,"failure"),f(this,"exitCtrl",new AbortController),f(this,"worker"),f(this,"multiThread"),f(this,"nbThread"),f(this,"useAsyncFile"),f(this,"fileBlobs",new Map),this.resources=t,this.nbThread=e,this.multiThread=e>0,this.logger=n,this.suppressNativeLog=r,this.useAsyncFile=Ae(t.compat)}compileWasm(){return c(this,null,function*(){const t=this.resources.wasmPath,e=()=>fetch(t,{credentials:"same-origin",signal:this.exitCtrl.signal});if(typeof WebAssembly.compileStreaming=="function")try{return yield WebAssembly.compileStreaming(e())}catch(n){this.throwIfExited(),this.logger.warn(`wasm streaming compile failed: ${n}; falling back to ArrayBuffer instantiation`)}const r=yield e();if(!r.ok)throw new Error(`Failed to fetch wasm from ${t}`);return yield WebAssembly.compile(yield r.arrayBuffer())})}getModuleCode(t){return c(this,null,function*(){let e;if(this.resources.jsPath)if(this.resources.jsPath.code)e=this.resources.jsPath.code;else if(ce(this.resources.jsPath)){const r=yield fetch(this.resources.jsPath,{signal:this.exitCtrl.signal});if(!r.ok)throw new Error(`Failed to fetch worker code from ${this.resources.jsPath}`);e=yield r.text()}else throw new Error("No JS code provided for worker");else return this.getEmbeddedModuleCode(t);return e.includes("var Module")?e:(this.logger.warn('The worker JS has no emscripten code, using the JS embedded in the wasm file. The "worker" option of setCompat() is no longer needed.'),this.getEmbeddedModuleCode(t))})}getEmbeddedModuleCode(t){const e=WebAssembly.Module.customSections(t,je);if(e.length===0)throw new Error(`The wasm file "${this.resources.wasmPath}" does not contain the JS code ("${je}" section). Make sure the wasm file comes from the same version of wllama.`);return new TextDecoder().decode(e[0])}throwIfExited(){if(this.exited)throw new g("The model was unloaded","model_not_loaded")}moduleInit(t,e){return c(this,null,function*(){let r,n;try{r=yield this.compileWasm(),n=ln+(yield this.getModuleCode(r))}catch(i){throw this.throwIfExited(),i}this.throwIfExited(),this.resources.noWebGPU&&(n='try{Object.defineProperty(WorkerNavigator.prototype,"gpu",{get:()=>({requestAdapter:async()=>null})});}catch(e){}'+n);let s=n.replace("var Module","var ___Module");const a={pathConfig:{"wllama.wasm":this.resources.wasmPath},nbThread:this.nbThread,compat:this.resources.compat},l=[`const RUN_OPTIONS = ${JSON.stringify(a)};`,nn,`function wModuleInit() { ${s}; return Module; }`,ze,en].join(`;

`);this.worker=ht(l),this.worker.onmessage=this.onRecvMsg.bind(this),this.worker.onerror=i=>{const d=typeof i.message=="string"&&i.message?i.message:"Wllama worker failed";this.abort(d,""),this.logger.error(i)};const o=yield this.pushTask({verb:"module.init",args:[new Blob([ze,`;
`,n],{type:"text/javascript"}),this.useAsyncFile,r,e],callbackId:this.taskId++});for(const i of t)yield this.fileAdd(i.name,i.blob.size,this.useAsyncFile?void 0:i.blob,this.useAsyncFile?rn(i.blob):void 0),this.useAsyncFile&&this.fileBlobs.set(i.name,i.blob);return o})}wllamaStart(){return c(this,null,function*(){const t=yield this.pushTask({verb:"wllama.start",args:[],callbackId:this.taskId++});return this.parseResult(t)})}wllamaAction(t,e){return c(this,null,function*(){const r=Gt(e),n=yield this.pushTask({verb:"wllama.action",args:[t,r],callbackId:this.taskId++}),s=jt(n);if(s._name==="erro_evt")throw new g(s.message,"inference_error");return s})}wllamaExit(){return c(this,null,function*(){this.worker&&this.worker.terminate(),this.exited=!0,this.exitCtrl.abort(),this.rejectAll(new g("The model was unloaded","model_not_loaded"))})}rpcServe(t,e){return c(this,null,function*(){yield this.pushTask({verb:"rpc.serve",args:[t,e],callbackId:this.taskId++})})}wllamaDebug(){return c(this,null,function*(){const t=yield this.pushTask({verb:"wllama.debug",args:[],callbackId:this.taskId++});return JSON.parse(t)})}fileAdd(t,e,r,n){return c(this,null,function*(){yield this.pushTask({verb:"fs.add",args:[t,e,r,n],callbackId:this.taskId++})})}fileReadResponse(t,e,r){return c(this,null,function*(){try{const n=this.fileBlobs.get(t);if(!n)throw new Error(`blob not found for name="${t}"`);const a=yield n.slice(e,e+r).arrayBuffer();this.worker.postMessage({verb:"fs.read_res",args:[a]},{transfer:[a]})}catch(n){this.logger.error("fileReadResponse failed, terminating worker:",n),this.abort(`File read failed: ${n}`,n.stack||"")}})}parseResult(t){const e=JSON.parse(t);if(e&&e.error)throw new Ke("Unknown error, please see console.log","");return e}pushTask(t,e){return new Promise((r,n)=>{if(this.exited){n(new g("The model was unloaded","model_not_loaded"));return}if(this.failure){n(this.failure);return}this.taskQueue.push({resolve:r,reject:n,param:t,buffers:e}),this.runTaskLoop()})}runTaskLoop(){return c(this,null,function*(){var t;if(!this.busy){for(this.busy=!0;;){const e=this.taskQueue.shift();if(!e)break;this.resultQueue.push(e),this.worker.postMessage(e.param,ut()?void 0:{transfer:(t=e.buffers)!=null?t:[]})}this.busy=!1}})}onRecvMsg(t){if(!t.data)return;const{verb:e,args:r}=t.data;if(e&&e.startsWith("console.")){if(this.suppressNativeLog)return;e.endsWith("debug")&&this.logger.debug(...r),e.endsWith("log")&&this.logger.log(...r),e.endsWith("warn")&&this.logger.warn(...r),e.endsWith("error")&&this.logger.error(...r);return}else if(e==="signal.abort"){const[l,o,i,d]=r;let p=(typeof o=="string"?o:typeof o?.message=="string"?o.message:"Wllama runtime aborted").replace("Build with -sASSERTIONS for more info.",""),w=typeof i=="string"?i:"";l==="abort"&&(p=`(ABORT) ${p}`,w=w.replace(/\|/g,`
`)),this.abort(p,w,l!=="exception");try{d&&this.logger.error(d),this.logger.error(`Stack trace (${l}):
`+w)}catch{}return}if(e===an){const[l,o,i]=r;this.fileReadResponse(l,o,i).catch(()=>{});return}const{callbackId:n,result:s,err:a}=t.data;if(n){const l=this.resultQueue.findIndex(o=>o.param.callbackId===n);if(l!==-1){const o=this.resultQueue.splice(l,1)[0];a?o.reject(a):o.resolve(s)}else this.logger.error(`Cannot find waiting task with callbackId = ${n}`)}}abort(t,e,r=!0){var n,s;const a=new Ke(t.length==0?"(unknown error)":t,e);r&&((n=this.worker)==null||n.terminate(),this.worker=void 0,(s=this.failure)!=null||(this.failure=a)),this.rejectAll(a)}rejectAll(t){for(this.busy=!1;this.resultQueue.length>0;){const e=this.resultQueue.pop();if(!e)break;e.reject(t)}for(;this.taskQueue.length>0;){const e=this.taskQueue.pop();if(!e)break;e.reject(t)}}},Me="https://huggingface.co",on=["Q4_K_M","Q8_0"];function cn(t,e){return c(this,null,function*(){var r;const n=`${Me}/api/models/${t}/tree/main?recursive=true`,s={Accept:"application/json"};e&&(s.Authorization=`Bearer ${e}`);const a=yield fetch(n,{headers:s});if(!a.ok){let l=a.statusText;try{l=(r=(yield a.json()).error)!=null?r:l}catch{}throw new Error(`HF API error (${a.status}): ${l}`)}return a.json()})}function ge(t,e){const r=e.match(/^(.+)-(\d{5})-of-(\d{5})\.gguf$/i);if(!r)return e;const n=`${r[1]}-00001-of-${r[3]}.gguf`;return t.some(s=>s.path===n)?n:e}function Ge(t,e,r){const n=t.filter(s=>{if(s.type!=="file"||!s.path.toLowerCase().endsWith(".gguf"))return!1;const a=s.path.toLowerCase().includes("mmproj");return r?a:!a});if(n.length===0)return null;if(e){const s=e.toUpperCase(),a=n.find(l=>l.path.toUpperCase().includes(s));return a?ge(n,a.path):null}for(const s of on){const a=n.find(l=>l.path.toUpperCase().includes(s));if(a)return ge(n,a.path)}return ge(n,n[0].path)}function dn(t){return c(this,null,function*(){const{repo:e,file:r,quant:n,mmprojFile:s,mmprojQuant:a,hfToken:l}=t,i=!r||a!==void 0&&!s?yield cn(e,l):[],d=r??Ge(i,n,!1);if(!d)throw new Error(`No GGUF file found in repo "${e}"`);const m={url:`${Me}/${e}/resolve/main/${d}`};if(s||a!==void 0){const p=s??Ge(i,a,!0);p&&(m.mmprojUrl=`${Me}/${e}/resolve/main/${p}`)}if(l){const p=new URLSearchParams({token:l});m.url+=`?${p}`,m.mmprojUrl&&(m.mmprojUrl+=`?${p}`)}return m})}function un(t,e,r){return c(this,null,function*(){if(r?.throwIfAborted(),!t.includes("/resolve/"))return;const n=t.replace("/resolve/","/raw/");try{const a=(yield fetch(n,{headers:e,signal:r??null}).then(l=>l.text())).match(/^oid sha256:([0-9a-f]{64})$/m);return a?a[1]:void 0}catch{r?.throwIfAborted();return}})}function we(t){return{algorithm:"SHA-256",value:t}}var hn=class{constructor(){f(this,"notAllowed",!1)}isSupported(){var t;return!this.notAllowed&&typeof navigator<"u"&&typeof((t=navigator.crossOriginStorage)==null?void 0:t.getFileHandle)=="function"}read(t){return c(this,null,function*(){try{return(yield navigator.crossOriginStorage.getFileHandle(we(t))).getFile()}catch(e){return this.checkNotAllowed(e),null}})}write(t,e){return c(this,null,function*(){const n=yield(yield navigator.crossOriginStorage.getFileHandle(we(t),{create:!0,origins:"*"}).catch(a=>{throw this.checkNotAllowed(a),a})).createWritable(),s=e.getReader();try{for(;;){const{done:a,value:l}=yield s.read();if(a)break;yield n.write(l)}}finally{yield n.close()}})}getSize(t){return c(this,null,function*(){try{return(yield(yield navigator.crossOriginStorage.getFileHandle(we(t))).getFile()).size}catch(e){return this.checkNotAllowed(e),-1}})}checkNotAllowed(t){t?.name==="NotAllowedError"&&(this.notAllowed=!0)}list(){return c(this,null,function*(){throw new Error("not implemented")})}delete(t){return c(this,null,function*(){throw new Error("not implemented")})}},fn=class{constructor(){f(this,"cos",new hn),f(this,"priv",new sn)}isSupported(){return this.priv.isSupported()}read(t,e){return c(this,null,function*(){if(e?.sha256&&this.cos.isSupported()){const r=yield this.cos.read(e.sha256);if(r)return r}return this.priv.read(t)})}write(t,e,r,n=0){return c(this,null,function*(){if(r?.sha256&&this.cos.isSupported()){if(n>0)throw new Error("COS backend cannot write at an offset");try{yield this.cos.write(r.sha256,e);return}catch(s){if(this.cos.isSupported())throw s}}yield this.priv.write(t,e,void 0,n)})}canWriteAt(t){return!(t?.sha256&&this.cos.isSupported())}openWriter(t,e,r){if(!this.canWriteAt(r))throw new Error("COS backend cannot write at an offset");return this.priv.openWriter(t,e)}getSize(t,e){return c(this,null,function*(){if(e?.sha256&&this.cos.isSupported()){const r=yield this.cos.getSize(e.sha256);if(r!==-1)return r}return this.priv.getSize(t)})}list(){return c(this,null,function*(){return this.priv.list()})}delete(t){return c(this,null,function*(){return this.priv.delete(t)})}},H="__metadata__",ee="__partial__",mn=5,pn=4,ye={partsMinSize:64*1024*1024,partSize:32*1024*1024,savePrefixEvery:256*1024*1024},_n="polyfill_for_older_version";function se(t){if(t&&t.sha256)return{sha256:t.sha256}}var gn=class{constructor(t=[new fn]){f(this,"sb");for(const e of t)if(e.isSupported()){this.sb=e;return}throw new Error("No supported storage backend found")}getNameFromURL(t){return c(this,null,function*(){return ve(t,"")})}write(t,e,r){return c(this,null,function*(){yield this.sb.write(t,e),yield this.writeMetadata(t,r)})}download(t){return c(this,arguments,function*(e,r={}){var n,s,a,l,o,i,d,m,p,w,u,h,S,A,_,N,T,L,F,J,q;(n=r.signal)==null||n.throwIfAborted();const U=yield ve(e,""),$=yield un(e,(s=r.headers)!=null?s:{},r.signal),z=$?{sha256:$}:void 0;let C=0,W="";const R=yield this.sb.getSize(U,z),P=(o=(l=(a=this.sb).canWriteAt)==null?void 0:l.call(a,z))!=null?o:!1;if(R!==-1){const B=yield this.readMetadata(U);if(B?.originalURL===e&&B.originalSize===R){const D=v(v({},B),(i=r.metadataAdditional)!=null?i:{});JSON.stringify(D)!==JSON.stringify(B)&&(yield this.writeMetadata(U,D));return}const k=B?null:yield this.readMetadata(`${ee}${U}`),V=Math.min((d=k?.contiguous)!=null?d:R,R);if(P&&k?.originalURL===e&&Je(k.etag)&&V<k.originalSize)C=V,W=k.etag;else{const D=yield fetch(e,v(v({method:"HEAD"},r.headers?{headers:r.headers}:{}),r.signal?{signal:r.signal}:{})),G=parseInt((m=D.headers.get("content-length"))!=null?m:"0",10),ne=He(D.headers.get("etag")),ue=k?.contiguous===void 0||k.contiguous===G;if(G>0&&G===R&&ue){(p=r.signal)==null||p.throwIfAborted(),yield this.writeMetadata(U,v({originalURL:e,originalSize:G,etag:ne,sha256:$},(w=r.metadataAdditional)!=null?w:{}));return}(u=r.signal)==null||u.throwIfAborted(),yield this.sb.delete(U),yield this.sb.delete(`${H}${U}`)}}const j=(h=r.retries)!=null?h:mn,I=r.progressCallback;let M=0,b=0,y=0,E=C,x=C>0,K=C,de=P;const yt=Be(r.headers);for(;;){let B=!1;try{const k=yield fetch(e,v({headers:v(v({},yt),C>0||de?{Range:`bytes=${C}-`}:{})},r.signal?{signal:r.signal}:{}));if(k.status===416&&C>0){C=0,x=!1;continue}if(!k.ok||!k.body)throw new $e(`Failed to fetch ${e}: HTTP ${k.status}`);const V=(S=k.headers.get("etag"))!=null?S:"",D=be(k);if(C>0){if(!(k.status===206&&V===W&&D?.start===C)&&(C=0,x=!1,k.status===206)){yield k.body.cancel();continue}}else if(k.status===206&&!D){if(yield k.body.cancel(),!de)throw new Error(`A partial response that cannot be checked: ${e}`);de=!1;continue}else if(k.status===206&&D&&D.start!==0)throw yield k.body.cancel(),new Error(`Wrong range from the server: ${e}`);W=V,M=k.status===206?(A=D?.total)!=null?A:0:parseInt((_=k.headers.get("content-length"))!=null?_:"0",10),x=P&&Je(W)&&M>0,x&&C===0&&(yield this.sb.delete(U),yield this.writeMetadata(`${ee}${U}`,{originalURL:e,originalSize:M,etag:W})),b=C;const G=(N=r.connections)!=null?N:pn;if(x&&k.status===206&&G>1&&M-C>=ye.partsMinSize&&this.sb.openWriter){let Q=0;if(yield this.downloadParts({url:e,fileKey:U,hint:z,response:k,offset:C,total:M,etag:W,connections:G,options:r,onBytes:X=>{b+=X;const Z=Date.now();I&&Z-Q>100&&(Q=Z,I({loaded:b,total:M}))},onPrefix:X=>K=X}),I?.({loaded:b,total:M}),b<M)throw new Error(`Incomplete download: ${b} of ${M} bytes`);break}let ne=0;const ue=new TransformStream({transform(Q,X){if(b+=Q.byteLength,I){const Z=Date.now();Z-ne>100&&(ne=Z,I({loaded:b,total:M}))}X.enqueue(Q)},flush(){I?.({loaded:b,total:M||b})}});if((T=r.signal)==null||T.throwIfAborted(),B=!0,yield this.sb.write(U,k.body.pipeThrough(ue),z,C),M>0&&b<M)throw new Error(`Incomplete download: ${b} of ${M} bytes`);break}catch(k){if(k instanceof $e||((L=r.signal)==null?void 0:L.aborted)||k?.name==="QuotaExceededError"||k?.name==="NoModificationAllowedError")throw k;const D=x?yield this.sb.getSize(U,z):0,G=Math.min(D,B?b:K);if(K=G,G>E?(y=0,E=G):y++,j===0||y>j)throw k;C=Math.max(G,0),y>0&&(yield Bt(1e3*Nt(2,y-1)),(F=r.signal)==null||F.throwIfAborted())}}const Ce=v({originalURL:e,originalSize:M||b,etag:He(W)},(J=r.metadataAdditional)!=null?J:{});$&&(Ce.sha256=$),(q=r.signal)==null||q.throwIfAborted(),yield this.writeMetadata(U,Ce),yield this.sb.delete(`${H}${ee}${U}`)})}downloadParts(t){return c(this,null,function*(){var e,r,n,s;const{url:a,fileKey:l,offset:o,total:i,etag:d}=t,m=ye.partSize,p=Math.ceil((i-o)/m),w=R=>[o+R*m,Math.min(i,o+(R+1)*m)];let u=Promise.resolve();const h=R=>u=u.then(()=>this.writeMetadata(`${ee}${l}`,{originalURL:a,originalSize:i,etag:d,contiguous:R}));yield h(o),t.onPrefix(o);const S=yield this.sb.openWriter(l,o,t.hint),A=new AbortController,_=()=>A.abort();(e=t.options.signal)==null||e.addEventListener("abort",_);const N=new Array(p).fill(!1);let T=0,L=o;const F=R=>c(this,null,function*(){for(N[R]=!0;T<p&&N[T];)T++;const P=Math.min(i,o+T*m);t.onPrefix(P),P-L>=ye.savePrefixEvery&&(L=P,yield h(P))}),J=(R,P,j)=>c(this,null,function*(){const I=R.getReader(),M=()=>I.cancel().catch(()=>{});A.signal.addEventListener("abort",M);let b=P;try{for(;b<j;){const{done:y,value:E}=yield I.read();if(y&&A.signal.aborted)throw new DOMException("Aborted","AbortError");if(y)throw new Error(`Incomplete part: ${b} of ${j} bytes`);const x=Math.min(E.byteLength,j-b);yield S.write(b,E.subarray(0,x)),b+=x,t.onBytes(x)}}finally{A.signal.removeEventListener("abort",M),I.cancel().catch(()=>{})}});let q=1;const U=()=>c(this,null,function*(){for(var R,P,j,I;q<p;){const M=q++,[b,y]=w(M),E=yield fetch(a,{headers:O(v({},Be(t.options.headers)),{Range:`bytes=${b}-${y-1}`}),signal:A.signal});if(E.status!==206||!E.body||((R=E.headers.get("etag"))!=null?R:"")!==d||((P=be(E))==null?void 0:P.start)!==b||((j=be(E))==null?void 0:j.total)!==i)throw(I=E.body)==null||I.cancel().catch(()=>{}),new Error(`The file changed on the server or the range is not supported: ${a}`);yield J(E.body,b,y),yield F(M)}}),z=[c(this,null,function*(){yield J(t.response.body,...w(0)),yield F(0),yield U()}),...Array.from({length:t.connections-1},U)].map(R=>R.catch(P=>{throw A.abort(),P})),C=yield Promise.allSettled(z);(r=t.options.signal)==null||r.removeEventListener("abort",_),yield S.close();const W=C.flatMap(R=>R.status==="rejected"?[R.reason]:[]);if(W.length>0)throw(n=t.options.signal)!=null&&n.aborted?t.options.signal.reason:(s=W.find(R=>R?.name!=="AbortError"))!=null?s:W[0]})}open(t){return c(this,null,function*(){const e=se(yield this.getMetadata(t)),r=yield this.sb.read(t,e);if(r)return r;const n=yield ve(t,""),s=se(yield this.getMetadata(n));return this.sb.read(n,s)})}getSize(t){return c(this,null,function*(){const e=se(yield this.getMetadata(t));return this.sb.getSize(t,e)})}getMetadata(t){return c(this,null,function*(){const e=yield this.readMetadata(t);if(e)return e;const r=yield this.sb.getSize(t);return r>0?{etag:_n,originalSize:r,originalURL:""}:null})}readMetadata(t){return c(this,null,function*(){const e=yield this.sb.read(`${H}${t}`);if(!e)return null;try{return yield new Response(e).json()}catch{return null}})}list(){return c(this,null,function*(){const t=yield this.sb.list(),e={};for(const{key:n}of t)if(n.startsWith(H)){const s=yield this.sb.read(n);if(s){const a=yield new Response(s).json().catch(()=>null);e[n.slice(H.length)]=a}}const r=[];for(const{key:n,size:s}of t)n.startsWith(H)||r.push({name:n,size:s,metadata:e[n]||{originalSize:s,originalURL:"",etag:""}});for(const[n,s]of Object.entries(e)){const a=se(s);if(!a||r.some(o=>o.name===n))continue;const l=yield this.sb.getSize(n,a);l!==-1&&r.push({name:n,size:l,metadata:s})}return r})}clear(){return c(this,null,function*(){yield this.deleteMany(()=>!0)})}delete(t){return c(this,null,function*(){const e=yield this.getNameFromURL(t);yield this.deleteMany(r=>r.name===t||r.name===e)})}deleteMany(t){return c(this,null,function*(){const e=yield this.list();for(const r of e)t(r)&&(yield this.sb.delete(r.name),yield this.sb.delete(`${H}${r.name}`),yield this.sb.delete(`${H}${ee}${r.name}`))})}writeMetadata(t,e){return c(this,null,function*(){const r=new Blob([JSON.stringify(e)],{type:"text/plain"});yield this.sb.write(`${H}${t}`,r.stream())})}},pt=gn,$e=class extends Error{};function Be(t){return Object.fromEntries(Object.entries(t??{}).filter(([e])=>e.toLowerCase()!=="range"))}function He(t){return(t||"").replace(/[^A-Za-z0-9]/g,"")}function Je(t){return!!t&&!t.startsWith("W/")}function be(t){var e;const r=/^bytes (\d+)-\d+\/(\d+|\*)$/.exec((e=t.headers.get("content-range"))!=null?e:"");return r?{start:parseInt(r[1],10),total:r[2]==="*"?0:parseInt(r[2],10)}:null}function ve(t,e){return c(this,null,function*(){const r=yield crypto.subtle.digest("SHA-1",new TextEncoder().encode(t)),s=Array.from(new Uint8Array(r)).map(a=>a.toString(16).padStart(2,"0")).join("");return`${e}${s}_${t.split("/").pop()}`})}var wn=3,Se=class{constructor(t,e,r,n,s={}){f(this,"modelManager"),f(this,"url"),f(this,"mmprojUrl"),f(this,"draftUrl"),f(this,"loraUrls"),f(this,"size"),f(this,"files");var a;this.modelManager=t,this.url=e,this.mmprojUrl=r,this.draftUrl=s.draftUrl,this.loraUrls=(a=s.loraUrls)!=null?a:[],n?(this.files=this.getAllFiles(n),this.size=he(this.files.map(l=>l.metadata.originalSize))):(this.files=[],this.size=0)}open(){return c(this,null,function*(){if(this.size===-1)throw new g("Model is deleted from the cache; Call ModelManager.downloadModel to re-download the model","load_error");const t=[];for(const e of this.files){const r=yield this.modelManager.cacheManager.open(e.name);if(!r)throw new Error(`Failed to open file ${e.name}; Hint: the model may be invalid, please refresh it`);t.push(r)}return t})}validate(){const t=this.getAllUrls().length;if(this.size===-1)return"deleted";if(this.size<16||this.files.length!==t)return"invalid";for(const e of this.files)if(!e.metadata||e.metadata.originalSize!==e.size)return"invalid";return"valid"}refresh(){return c(this,arguments,function*(t={}){var e;const r=this.getAllUrls(),n=r.map((d,m)=>({url:d,index:m}));this.modelManager.logger.debug("Downloading model files:",r);const s=(e=this.modelManager.params.parallelDownloads)!=null?e:wn,a=yield this.getTotalDownloadSize(r,t),l=[],o=()=>c(this,null,function*(){for(;n.length>0;){const d=n.shift();if(!d)break;yield this.modelManager.cacheManager.download(d.url,O(v({},t),{metadataAdditional:{originalURL:d.url,mmprojURL:this.mmprojUrl,draftURL:this.draftUrl,loraURLs:this.loraUrls.length?this.loraUrls:void 0},progressCallback:({loaded:m})=>{var p;l[d.index]=m,(p=t.progressCallback)==null||p.call(t,{loaded:he(l),total:a})}}))}}),i=[];for(let d=0;d<s;d++)i.push(o()),l.push(0);if(yield Promise.all(i),this.files=this.getAllFiles(yield this.modelManager.cacheManager.list()),this.files.length!==r.length)throw new Error(`Model file not found after download: ${this.url}`);this.size=this.files.reduce((d,m)=>d+m.metadata.originalSize,0)})}remove(){return c(this,null,function*(){this.files=this.getAllFiles(yield this.modelManager.cacheManager.list()),yield this.modelManager.cacheManager.deleteMany(t=>!!this.files.find(e=>e.name===t.name)),this.size=-1})}getAllUrls(){const t=[..._t.parseModelUrl(this.url)];return this.mmprojUrl&&t.push(this.mmprojUrl),this.draftUrl&&t.push(this.draftUrl),t.push(...this.loraUrls),[...new Set(t)]}getAllFiles(t){const e=[];for(const r of this.getAllUrls()){const n=t.find(s=>s.metadata.originalURL===r);n&&e.push(n)}return e}getTotalDownloadSize(t){return c(this,arguments,function*(e,r={}){var n;(n=r.signal)==null||n.throwIfAborted();const a=(yield Promise.all(e.map(l=>fetch(l,v(v({method:"HEAD"},r.headers?{headers:r.headers}:{}),r.signal?{signal:r.signal}:{}))))).map(l=>Number(l.headers.get("content-length")||"0"));return he(a)})}},_t=class gt{constructor(e={}){f(this,"cacheManager"),f(this,"params"),f(this,"logger"),this.cacheManager=e.cacheManager||new pt,this.params=e,this.logger=e.logger||console}static parseModelUrl(e){var r;if(Array.isArray(e))return e;const n=/-(\d{5})-of-(\d{5})\.gguf(?:\?.*)?$/,s=e.match(/\.gguf(\?.*)?$/),a=(r=s?.[1])!=null?r:"",l=e.match(n);if(!l)return[e];const o=e.replace(n,""),i=l[2];return Array.from({length:Number(i)},(m,p)=>(p+1).toString().padStart(5,"0")).map(m=>`${o}-${m}-of-${i}.gguf${a}`)}getModels(){return c(this,arguments,function*(e={}){var r;const n=yield this.cacheManager.list();let s=[];for(const a of n){if(!a.metadata.originalURL)continue;const l=gt.parseModelUrl(a.metadata.originalURL),o=a.metadata.mmprojURL,i=l.length===1||l[0]===a.metadata.originalURL,d=a.metadata.originalURL===a.metadata.draftURL||!!((r=a.metadata.loraURLs)!=null&&r.includes(a.metadata.originalURL));i&&!d&&s.push(new Se(this,a.metadata.originalURL,o,n,{draftUrl:a.metadata.draftURL,loraUrls:a.metadata.loraURLs}))}return e.includeInvalid||(s=s.filter(a=>a.validate()==="valid")),s})}downloadModel(e){return c(this,arguments,function*(r,n={}){const s=ce(r)?{url:r}:r;if(!Qt(s.url))throw new g(`Invalid model URL: ${s.url}; URL must ends with ".gguf"`,"download_error");const a=new Se(this,s.url,s.mmprojUrl,void 0,{draftUrl:s.draftUrl,loraUrls:s.loraUrls});return a.validate()!=="valid"&&(yield a.refresh(n)),a})}getModelOrDownload(e){return c(this,arguments,function*(r,n={}){var s;const a=yield this.getModels(),l=(i,d)=>i.length===d.length&&i.every((m,p)=>m===d[p]),o=a.find(i=>{var d;return i.url===r.url&&i.mmprojUrl===r.mmprojUrl&&i.draftUrl===r.draftUrl&&l(i.loraUrls,(d=r.loraUrls)!=null?d:[])});return o?((s=n.progressCallback)==null||s.call(n,{loaded:o.size,total:o.size}),o):this.downloadModel(r,n)})}clear(){return c(this,null,function*(){yield this.cacheManager.clear()})}},wt=(t=>(t[t.DEBUG=1]="DEBUG",t[t.INFO=2]="INFO",t[t.WARN=3]="WARN",t[t.ERROR=4]="ERROR",t))(wt||{}),Ye={wasm:"https://cdn.jsdelivr.net/npm/@wllama/wllama-compat@4.1.0/wasm/wllama.wasm"};O(v({},console),{debug:()=>{}});var g=class extends Error{constructor(t,e="unknown_error"){super(t),f(this,"type"),this.type=e}},ae=class extends Error{constructor(){super("Operation aborted"),f(this,"name","AbortError")}},Ke=class extends Error{constructor(t,e){super(t),f(this,"name","RuntimeError"),f(this,"stack"),this.stack=e}},yn=t=>{const e=new Int16Array(t.length);for(let s=0;s<t.length;s++)e[s]=Math.max(-1,Math.min(1,t[s]))*32767;const r=new Uint8Array(e.buffer);let n="";for(let s=0;s<r.length;s+=32768)n+=String.fromCharCode(...r.subarray(s,s+32768));return btoa(n)},bn=8,vn=20,kn=class{constructor(t,e){this.proxy=t,this.reqId=e,f(this,"closed",!1),f(this,"pending",[]),f(this,"wakeUp",()=>{}),f(this,"sent",!1)}send(t){return c(this,null,function*(){if(!(yield this.proxy.wllamaAction("realtime_send",{_name:"rtsd_req",req_id:this.reqId,data_json:JSON.stringify(t)})).success)throw new g("Realtime session is closed","inference_error");this.sent=!0,this.wakeUp()})}appendAudio(t){return c(this,null,function*(){yield this.send({type:"input_audio_buffer.append",audio:yn(t)})})}events(){return Re(this,null,function*(){let t=0;for(;this.pending.length>0||!this.closed;){if(this.pending.length>0){yield this.pending.shift();continue}const e=yield new Y(this.proxy.wllamaAction("get_result",{_name:"gres_req",req_id:this.reqId}));e.has_more||(this.closed=!0),this.sent&&(this.sent=!1,t=0),e.data_json?(t=0,this.pending.push(...JSON.parse(e.data_json))):++t>bn&&(yield new Y(new Promise(r=>{const n=setTimeout(r,vn);this.wakeUp=()=>{clearTimeout(n),r()}})))}})}close(){return c(this,null,function*(){this.closed||(this.closed=!0,this.pending=[],this.wakeUp(),yield this.proxy.wllamaAction("cancel",{_name:"cncl_req",req_id:this.reqId}))})}},xe=class le{constructor(e,r={}){f(this,"cacheManager"),f(this,"modelManager"),f(this,"compat",null),f(this,"proxy",null),f(this,"rpcWorkers",[]),f(this,"exitCount",0),f(this,"config"),f(this,"pathConfig"),f(this,"useMultiThread",!1),f(this,"nbThreads",1),f(this,"useEmbeddings",!1),f(this,"useRerank",!1),f(this,"loadedContextInfo",null),f(this,"seed"),f(this,"bosToken",-1),f(this,"eosToken",-1),f(this,"eotToken",-1),f(this,"eogTokens",new Set),f(this,"addBosToken",!1),f(this,"addEosToken",!1),f(this,"mediaMarker"),f(this,"chatTemplate"),f(this,"metadata"),f(this,"hasEncoder",!1),f(this,"decoderStartToken",-1),f(this,"chatTemplateKwargs",{});var n,s,a;if(Kt(),!e)throw new g("AssetsPathConfig is required");this.pathConfig=e,this.config=r,this.cacheManager=(n=r.cacheManager)!=null?n:new pt,this.modelManager=(a=r.modelManager)!=null?a:new _t({cacheManager:this.cacheManager,logger:(s=r.logger)!=null?s:console,parallelDownloads:r.parallelDownloads,allowOffline:r.allowOffline}),this.setCompat("default")}logger(){var e;return(e=this.config.logger)!=null?e:console}checkModelLoaded(){if(!this.isModelLoaded())throw new g("loadModel() is not yet called","model_not_loaded")}static getLibllamaVersion(){return pe}setCompat(e,r){this.compat=e==="default"?Ye:e}isModelLoaded(){return!!this.proxy&&!!this.metadata}getBOS(){return this.bosToken}getEOS(){return this.eosToken}getEOT(){return this.eotToken}isTokenEOG(e){return e===this.eosToken||e===this.eotToken||this.eogTokens.has(e)}getDecoderStartToken(){return this.decoderStartToken}getModelMetadata(){return this.checkModelLoaded(),this.metadata}isMultithread(){return this.checkModelLoaded(),this.useMultiThread}getNumThreads(){return this.checkModelLoaded(),this.useMultiThread?this.nbThreads:1}isEncoderDecoderArchitecture(){return this.checkModelLoaded(),this.hasEncoder}mustAddBosToken(){return this.checkModelLoaded(),this.addBosToken}mustAddEosToken(){return this.checkModelLoaded(),this.addEosToken}getChatTemplate(){var e;return this.checkModelLoaded(),(e=this.chatTemplate)!=null?e:null}isSupportWebGPU(){return De()}loadModelFromUrl(e){return c(this,arguments,function*(r,n={}){var s;const a=ce(r)?{url:r}:r,o=((s=n.useCache)!=null?s:!0)?yield this.modelManager.getModelOrDownload(a,n):yield this.modelManager.downloadModel(a,n);return yield this.loadModel(o,n)})}loadModelFromHF(e){return c(this,arguments,function*(r,n={}){const s=yield dn(r);return yield this.loadModelFromUrl(s,n)})}loadModel(e){return c(this,arguments,function*(r,n={}){var s,a,l,o,i,d,m,p,w,u,h,S,A;let _;if(r instanceof Se){const y=r;_=yield y.open();const E=y.draftUrl?y.files.findIndex(x=>x.metadata.originalURL===y.draftUrl):-1;if(E>=0){const[x]=_.splice(E,1);n=O(v({},n),{spec_draft_model:(s=n.spec_draft_model)!=null?s:x})}}else _=[...r];if(_.some(y=>y.size===0))throw new g("Input model (or splits) must be non-empty Blob or File","load_error");if(!this.pathConfig.default)throw new g('"default" is missing from pathConfig',"load_error");if(this.proxy)throw new g("Module is already initialized","load_error");const N=yield qe(),T=Math.floor((navigator.hardwareConcurrency||1)/2),L=(a=n.n_threads)!=null?a:T;this.nbThreads=L,this.useMultiThread=N&&L>1;const F=((l=n.lora_adapters)!=null?l:[]).map(y=>v({},y)),J=F.flatMap(y=>y.blob?[y.blob]:[]);let q;try{q=yield Ht(_,n.spec_draft_model instanceof Blob?n.spec_draft_model:void 0,J)}catch(y){throw new g(y.message,"load_error")}let U=0;const $=[...F.map(y=>{var E;const x=y.blob?`/models/${q.loras[U++].name}`:y.path;if(!x)throw new g("A LoRA adapter needs a path or a blob","load_error");return{path:x,scale:(E=y.scale)!=null?E:1}}),...q.loras.slice(J.length).map(y=>({path:`/models/${y.name}`,scale:1}))],z=this.getWorkerResources();n.n_gpu_layers===0?z.noWebGPU=!0:fe()&&De()&&(z.compat||ie())&&this.logger().warn("WebGPU on Firefox is slower than on other browsers, due to a Firefox bug (https://bugzilla.mozilla.org/show_bug.cgi?id=1870699). wllama works around most of it, see https://github.com/ngxson/wllama/issues/296");const C=this.pickRpcWorkers(n,z),W=n.rpc_workers===void 0?this.autoRpcMemMax(q.llm,z):void 0;this.proxy=new _e(z,this.useMultiThread?L:0,(o=this.config.suppressNativeLog)!=null?o:!1,this.logger());let R=(i=n.log_level)!=null?i:2;this.config.suppressNativeLog&&(R=9999);const P=this.proxy,j=[],I=()=>c(this,null,function*(){if(this.proxy===P)yield this.exit();else{yield P.wllamaExit();for(const y of j)yield y.wllamaExit()}});let M;try{const y=yield this.startRpcWorkers(C,z,j);yield P.moduleInit(q.all,y),this.logger().debug("Calling wllamaStart...");const E=yield P.wllamaStart();if(!E.success)throw new g(`Error while calling start function, result = ${E}`);if(yield this.checkWasmVersion(E.version),this.logger().debug("Loading model..."),M=yield P.wllamaAction("load",{_name:"load_req",log_level:R,use_mmap:!1,use_mlock:!1,n_gpu_layers:(d=n.n_gpu_layers)!=null?d:99999,token_embd_on_gpu:(m=n.token_embd_on_gpu)!=null?m:!0,moe_cpu:n.moe_cpu,moe_disk:n.moe_disk,moe_cache_mib:n.moe_cache_mib,rpc_mem_max:W,n_ctx:(p=n.n_ctx)!=null?p:1024,n_threads:this.useMultiThread?L:1,n_ctx_auto:!1,mmproj_path:q.mmproj?`/models/${it}`:void 0,model_paths:q.llm.map(x=>`models/${x.name}`),embeddings:n.embeddings,offload_kqv:n.offload_kqv,n_batch:n.n_batch,n_ubatch:n.n_ubatch,n_ctx_checkpoints:n.n_ctx_checkpoints,checkpoint_min_step:n.checkpoint_min_step,pooling_type:n.pooling_type,rope_scaling_type:n.rope_scaling_type,rope_freq_base:n.rope_freq_base,rope_freq_scale:n.rope_freq_scale,yarn_ext_factor:n.yarn_ext_factor,yarn_attn_factor:n.yarn_attn_factor,yarn_beta_fast:n.yarn_beta_fast,yarn_beta_slow:n.yarn_beta_slow,yarn_orig_ctx:n.yarn_orig_ctx,cache_type_k:n.cache_type_k,cache_type_v:n.cache_type_v,n_parallel:(w=n.n_parallel)!=null?w:4,kv_unified:(u=n.kv_unified)!=null?u:!0,flash_attn:n.flash_attn,swa_full:n.swa_full,chat_template:n.chat_template,jinja:n.jinja,reasoning:n.reasoning,image_min_tokens:n.image_min_tokens,image_max_tokens:n.image_max_tokens,warmup:n.warmup,no_kv_offload:n.no_kv_offload,mmproj_offload:n.mmproj_offload,cont_batching:n.cont_batching,n_keep:n.n_keep,ctx_shift:n.ctx_shift,cache_idle_slots:n.cache_idle_slots,n_cache_reuse:n.n_cache_reuse,lora_paths:$.length?$.map(x=>x.path):void 0,lora_scales:$.length?$.map(x=>{var K;return(K=x.scale)!=null?K:1}):void 0,lora_init_without_apply:n.lora_init_without_apply,spec_draft_model:q.draft?`/models/${ct}`:n.spec_draft_model,spec_draft_ngl:n.spec_draft_ngl,spec_draft_n_max:n.spec_draft_n_max,spec_draft_n_min:n.spec_draft_n_min,spec_draft_p_min:n.spec_draft_p_min,spec_draft_threads:n.spec_draft_threads,spec_draft_threads_batch:n.spec_draft_threads_batch,spec_type:(S=n.spec_type)!=null?S:(h=q.draft)==null?void 0:h.spec_type,spec_ngram_simple_size_n:n.spec_ngram_simple_size_n,spec_ngram_simple_size_m:n.spec_ngram_simple_size_m,spec_ngram_simple_min_hits:n.spec_ngram_simple_min_hits,spec_ngram_mod_n_min:n.spec_ngram_mod_n_min,spec_ngram_mod_n_max:n.spec_ngram_mod_n_max,spec_ngram_mod_n_match:n.spec_ngram_mod_n_match,kv_overrides_keys:n.kv_overrides?Object.keys(n.kv_overrides):void 0,kv_overrides_vals:n.kv_overrides?Object.values(n.kv_overrides):void 0,reasoning_budget_tokens:n.reasoning_budget_tokens,reasoning_budget_message:n.reasoning_budget_message,reasoning_format:n.reasoning_format,skip_chat_parsing:n.skip_chat_parsing,prefill_assistant:n.prefill_assistant}),!M.success&&!M.n_rpc_workers)throw new g("Failed to load model","load_error");if(!M.success&&!this.useMultiThread)throw new g(le.RPC_NEEDS_MULTI_THREAD,"load_error")}catch(y){throw yield I(),y}if(!M.success){this.logger().debug(`The model does not fit in one wasm instance, using ${M.n_rpc_workers} rpc workers`);const y=this.exitCount;if(yield I(),this.exitCount!==y+1)throw new g("exit() was called while the model was loading","load_error");return yield this.loadModel(_,O(v({},n),{rpc_workers:M.n_rpc_workers}))}const b=O(v({},M),{metadata:{}});for(let y=0;y<M.metadata_key.length;y++)b.metadata[M.metadata_key[y]]=M.metadata_val[y];this.seed=n.seed,this.bosToken=b.token_bos,this.eosToken=b.token_eos,this.eotToken=b.token_eot,this.useEmbeddings=!!n.embeddings,this.useRerank=n.pooling_type=="rank",this.metadata={hparams:{nVocab:b.n_vocab,nCtxTrain:b.n_ctx_train,nEmbd:b.n_embd,nLayer:b.n_layer},meta:b.metadata},this.hasEncoder=!!b.has_encoder,this.decoderStartToken=b.token_decoder_start,this.addBosToken=b.add_bos_token,this.addEosToken=b.add_eos_token,this.chatTemplate=b.metadata["tokenizer.chat_template"],this.loadedContextInfo=b,this.eogTokens=new Set(b.list_tokens_eog),this.mediaMarker=b.media_marker,this.chatTemplateKwargs=(A=n.default_template_kwargs)!=null?A:{},this.logger().debug({loadedCtxInfo:b})})}getLoadedContextInfo(){if(this.checkModelLoaded(),!this.loadedContextInfo)throw new g("Loaded context info is not available");return v({},this.loadedContextInfo)}createEmbedding(e){return c(this,null,function*(){if(this.checkModelLoaded(),!this.useEmbeddings)throw new g("Embeddings is not enabled. Please set it via LoadModelParams.embeddings");if(e.embd_normalize!==void 0&&(!Number.isInteger(e.embd_normalize)||e.embd_normalize<-1))throw new g("embd_normalize must be an integer >= -1","inference_error");const{input:r,files:n}=this.prepareEmbeddingInput(e.input),s=yield this.proxy.wllamaAction("embedding",{_name:"embd_req",data_json:JSON.stringify(O(v({},e),{input:r})),files:n.map(a=>new Uint8Array(a))});if(!s.success)throw new g(s.message||"Model failed to start inference","inference_error");return yield this.getResponse(e,!1,s.req_id)})}createRerank(e){return c(this,null,function*(){var r,n;if(this.checkModelLoaded(),!this.useEmbeddings||!this.useRerank)throw new g("Rerank is not enabled. Please set it via LoadModelParams: embeddings = true and pooling_type = rank");const s=(r=e.top_n)!=null?r:e.documents.length;let a=0;const l=[];for(let o=0;o<e.documents.length;o++){const i=yield this.proxy.wllamaAction("rerank",{_name:"rrnk_req",data_json:JSON.stringify({query:e.query,document:e.documents[o]})});if(!i.success)throw new g("Model failed to start reranking","inference_error");const{score:d,tokens_evaluated:m}=yield this.getSingleResult(i.req_id,"reranking");a+=m,l.push({index:o,score:d})}return l.sort((o,i)=>i.score-o.score),{model:(n=this.getModelMetadata().meta["general.name"])!=null?n:"",object:"list",usage:{prompt_tokens:a,total_tokens:a},results:l.slice(0,s).map(({index:o,score:i})=>({index:o,relevance_score:i}))}})}createSystemOne(e){return c(this,null,function*(){this.checkModelLoaded();const r=yield this.proxy.wllamaAction("systemone",{_name:"sys1_req",data_json:JSON.stringify(e)});if(!r.success)throw new g("Model failed to start systemone","inference_error");return yield this.getSingleResult(r.req_id,"systemone")})}createSpeech(e){return c(this,null,function*(){this.checkModelLoaded();const r=this.getSpeechChunks(e,this.proxy);if(e.stream)return r;try{for(var n=Xe(r),s,a,l;s=!(a=yield n.next()).done;s=!1){const o=a.value;if(o.final)return{audio:o.audio,sample_rate:o.sample_rate}}}catch(o){l=[o]}finally{try{s&&(a=n.return)&&(yield a.call(n))}finally{if(l)throw l[0]}}throw new g("No speech result received","inference_error")})}createTranscription(e){return c(this,null,function*(){if(this.checkModelLoaded(),!this.supportInputModality("audio"))throw new g("Audio input is not supported by the loaded model","inference_error");if(e.stream&&e.onData)yield this.createCompletionImpl(e);else return e.stream?yield this.createCompletionGenerator(e):yield this.createCompletionImpl(O(v({},e),{stream:!1}))})}createRealtimeSession(){return c(this,arguments,function*(e={}){this.checkModelLoaded();const r=this.seed!==void 0?{seed:this.seed}:{},n=yield this.proxy.wllamaAction("realtime_start",{_name:"rtst_req",data_json:JSON.stringify(v(v({},r),e))});if(!n.success)throw new g(n.message||"Model failed to start realtime session","inference_error");return new kn(this.proxy,n.req_id)})}createChatCompletion(e){return c(this,null,function*(){var r;if(Object.keys(this.chatTemplateKwargs).length>0&&(e=O(v({},e),{chat_template_kwargs:v(v({},this.chatTemplateKwargs),(r=e.chat_template_kwargs)!=null?r:{})})),e.stream&&e.onData)yield this.createCompletionImpl(e);else return e.stream?yield this.createCompletionGenerator(e):yield this.createCompletionImpl(O(v({},e),{stream:!1}))})}createCompletion(e){return c(this,null,function*(){if(e.stream&&e.onData)yield this.createCompletionImpl(e);else return e.stream?yield this.createCompletionGenerator(e):yield this.createCompletionImpl(O(v({},e),{stream:!1}))})}createCompletionImpl(e){return c(this,null,function*(){this.checkModelLoaded();const r=!!e.stream,n=!!e.messages,s=!!e.file,a={};this.seed!==void 0&&(a.seed=this.seed);let l=[];if(s){const i=e,{file:d}=i,m=Pe(i,["file"]);l=[d];const p={};for(const w of["stream","max_tokens","temperature"])m[w]!==void 0&&(p[w]=String(m[w]));e=v(v({},m),p)}if(n){const i=this.prepareMultimodalInput(e);e=i.params,l=i.files}const o=yield this.proxy.wllamaAction("completion",{_name:"cmpl_req",is_chat:n,is_asr:s,data_json:JSON.stringify(v(v({},e),a)),files:l.map(i=>new Uint8Array(i))});if(!o.success)throw new g("Model failed to start inference","inference_error");return yield this.getResponse(e,r,o.req_id)})}createCompletionGenerator(e){return new Promise(r=>{const n=Xt(s=>{this.createCompletionImpl(O(v({},e),{onData:a=>s(a)})).then(()=>s(void 0,!0)).catch(a=>s(void 0,!1,a))});r(n())})}supportInputModality(e){if(this.checkModelLoaded(),e==="image")return!!this.loadedContextInfo.has_image_input;if(e==="audio")return!!this.loadedContextInfo.has_audio_input;if(e==="video")return!!this.loadedContextInfo.has_video_input;throw new g("Unsupported modality: "+e,"unknown_error")}saveSlotState(e=0){return c(this,null,function*(){this.checkModelLoaded();const r=yield this.proxy.wllamaAction("slot_save",{_name:"slsv_req",id_slot:e});if(!r.success)throw new g(r.message||"Failed to save slot state","inference_error");return r.data})}restoreSlotState(e,r=0){return c(this,null,function*(){this.checkModelLoaded();const n=yield this.proxy.wllamaAction("slot_restore",{_name:"slrs_req",id_slot:r,data:e});if(!n.success)throw new g(n.message||"Failed to restore slot state","inference_error");return n.n_tokens})}tokenize(e){return c(this,arguments,function*(r,n={}){var s,a,l;this.checkModelLoaded();const o=yield this.proxy.wllamaAction("tokenize",{_name:"tokn_req",data_json:JSON.stringify({content:r,add_special:(s=n.addSpecial)!=null?s:!1,parse_special:(a=n.parseSpecial)!=null?a:!0,with_pieces:(l=n.withPieces)!=null?l:!1})});return JSON.parse(o.data_json).tokens})}detokenize(e){return c(this,null,function*(){this.checkModelLoaded();const r=yield this.proxy.wllamaAction("detokenize",{_name:"dtkn_req",data_json:JSON.stringify({tokens:e})});return JSON.parse(r.data_json).content})}exit(){return c(this,null,function*(){this.exitCount++;const e=this.proxy,r=this.rpcWorkers;this.proxy=null,this.rpcWorkers=[],yield e?.wllamaExit();for(const n of r)yield n.wllamaExit()})}pickRpcWorkers(e,r){if(e.rpc_workers!==void 0){const n=e.rpc_workers;if(!Number.isInteger(n)||n<0||n>Oe)throw new g(`rpc_workers must be an integer from 0 to ${Oe}`,"load_error");if(e.rpc_workers>0&&!this.useMultiThread)throw new g("rpc_workers needs multi-thread, see the Cross-Origin headers in README","load_error");if(e.rpc_workers>0&&!Ae(r.compat))throw new g(le.RPC_NEEDS_ASYNC_READ,"load_error");return e.rpc_workers}return 0}autoRpcMemMax(e,r){const n=e.reduce((s,a)=>s+a.blob.size,0);if(!(n<me.autoMinSize)){if(!Ae(r.compat)){if(n>=Ze.maxFileSize)throw new g(le.RPC_NEEDS_ASYNC_READ,"load_error");return}return this.useMultiThread?me.mainMemMax:me.singleThreadMemMax}}startRpcWorkers(e,r,n){return c(this,null,function*(){var s;if(e<=0)return;const a=16*1024*1024,l=64,o=this.useMultiThread?this.nbThreads:0,i=[];for(let m=0;m<e;m++){const p=5001+m,w=new SharedArrayBuffer(l+2*a),u=new _e(O(v({},r),{noWebGPU:!0}),o,(s=this.config.suppressNativeLog)!=null?s:!1,this.logger());this.rpcWorkers.push(u),n.push(u),yield u.moduleInit([],{env:{},channels:[{port:p,sab:w,role:"server"}]}),yield u.rpcServe(p,Math.max(o,1)),i.push({port:p,sab:w,role:"client"})}return{env:{WLLAMA_RPC_SERVERS:i.map(m=>`127.0.0.1:${m.port}`).join(",")},channels:i}})}testBackendOps(){return c(this,arguments,function*(e=[]){var r;if(!this.pathConfig.default)throw new g('"default" is missing from pathConfig',"load_error");if(!(yield qe()))throw new g("Multi-threading is required to run backend ops tests, but it is not supported in the current environment.");const n=new _e(this.getWorkerResources(),0,(r=this.config.suppressNativeLog)!=null?r:!1,this.logger());try{yield n.moduleInit([]);const s=yield n.wllamaStart();if(!s.success)throw new g(`Error while calling start function, result = ${s}`);const a=yield n.wllamaAction("test_backend_ops",{_name:"tbop_req",args:["test-backend-ops",...e]});return{retcode:a.retcode,success:a.success}}finally{yield n.wllamaExit()}})}_getDebugInfo(){return c(this,null,function*(){return this.checkModelLoaded(),yield this.proxy.wllamaDebug()})}jsonDecode(e){try{return JSON.parse(e)}catch{throw this.logger().error("Failed to parse JSON:",e),new g("Failed to parse model output","inference_error")}}replaceMedia(e,r){return e.map(n=>{if(n.type==="text")return n;if(!this.mediaMarker)throw new g("Media marker is undefined","inference_error");return r.push(n.data),{type:"text",text:this.mediaMarker}})}prepareMultimodalInput(e){const r=e.messages,n=[],s=[];for(const a of r)Array.isArray(a.content)?n.push(O(v({},a),{content:this.replaceMedia(a.content,s)})):n.push(a);return{params:O(v({},e),{messages:n}),files:s}}prepareEmbeddingInput(e){const r=[],n=o=>typeof o=="object"&&o!==null&&"type"in o&&(o.type==="text"||o.type==="image"),s=o=>Array.isArray(o)&&o.length>0&&o.every(n),a=o=>{if(o.some(d=>d.type==="text"&&typeof d.text!="string"))throw new g('Text input must contain a string in "text"',"inference_error");const i=this.replaceMedia(o,r).map(d=>d.text).join("");if(i.length===0)throw new g("Input content cannot be empty","inference_error");return i};let l=e;if(s(e)?l=a(e):Array.isArray(e)&&e.length>0&&e.every(s)&&(l=e.map(a)),r.length>0&&!this.supportInputModality("image"))throw new g("Image input is not supported by the loaded model","inference_error");return{input:l,files:r}}cancelRequest(e){return c(this,null,function*(){try{yield this.proxy.wllamaAction("cancel",{_name:"cncl_req",req_id:e})}catch(r){this.logger().warn("Failed to cancel request",e,r)}})}getSpeechChunks(e,r){return Re(this,null,function*(){const n=e,{speaker_ref:s,abortSignal:a}=n,l=Pe(n,["speaker_ref","abortSignal"]);if(a?.aborted)throw new ae;if(this.proxy!==r)throw new g("The model of this speech stream is not loaded anymore","inference_error");const o=this.seed!==void 0?{seed:this.seed}:{},i=yield new Y(r.wllamaAction("tts",{_name:"tts__req",data_json:JSON.stringify(v(v({},o),l)),files:s?[new Uint8Array(s)]:[]}));if(!i.success)throw new g(i.message||"Model failed to start speech generation","inference_error");const d=i.req_id,m=()=>c(this,null,function*(){this.proxy===r&&(yield this.cancelRequest(d))}),p=()=>{m()};a?.addEventListener("abort",p,{once:!0});let w=!1;try{for(;;){if(a?.aborted)throw new ae;const u=yield new Y(r.wllamaAction("get_result",{_name:"gres_req",req_id:d}));if(a?.aborted)throw new ae;if(w=!u.has_more,u.data_json){const h=this.jsonDecode(u.data_json);if(u.is_error)throw new g(h.message||"Unknown speech error","inference_error");yield{audio:u.data_raw.slice().buffer,sample_rate:h.sample_rate,final:h.final}}if(w)return}}finally{a?.removeEventListener("abort",p),w||(yield new Y(m()))}})}getSingleResult(e,r){return c(this,null,function*(){let n=!1;try{for(;;){const s=yield this.proxy.wllamaAction("get_result",{_name:"gres_req",req_id:e}),a=s.data_json;if(a&&a.length>0){if(s.is_error){const l=this.jsonDecode(a);throw new g(l.message||`Unknown ${r} error`,"inference_error")}return n=!0,this.jsonDecode(a)}if(!s.has_more){n=!0;break}}throw new g(`No ${r} result received`,"inference_error")}finally{n||(yield this.cancelRequest(e))}})}getResponse(e,r,n){return c(this,null,function*(){var s,a;let l=null,o=!1;try{for(;;){if((s=e.abortSignal)!=null&&s.aborted)throw new ae;const i=yield this.proxy.wllamaAction("get_result",{_name:"gres_req",req_id:n}),d=i.data_json;if(!d||d.length===0){if(i.has_more)continue;o=!0;break}if(d=="null")continue;let m=this.jsonDecode(d);if(l=m,i.is_error)throw this.logger().error("Model returned an error:",m),new g(m.message||"Unknown inference error","inference_error");if(r){Array.isArray(m)||(m=[m]);for(const p of m)(a=e.onData)==null||a.call(e,p),l=p}if(!i.has_more){o=!0;break}}}finally{o||(yield this.cancelRequest(n))}return l})}checkWasmVersion(e){return c(this,null,function*(){const r=s=>s?.split("-").pop();if(r(e)===r(pe))return;const n=`wasm file version (${e??"unknown"}) does not match the expected version (${pe})`;if(this.config.skipVersionCheck){this.logger().warn(n);return}throw yield this.exit(),new g(`${n}. Use the wasm file from the same release, or set skipVersionCheck to ignore this error`,"version_mismatch")})}getWorkerResources(){const e={wasmPath:Te(this.pathConfig.default),compat:!1};return(fe()?!dt():Zt())&&(this.compat?(this.compat.wasm===Ye.wasm&&(this.logger().warn("Compatibility mode is activated, using resources from CDN. To use local resources, please refer to @wllama/wllama-compat package."),this.logger().warn("IMPORTANT: Performance will be significantly degraded in compatibility mode.")),e.wasmPath=Te(this.compat.wasm),e.jsPath=this.compat.worker,e.compat=!0):this.logger().warn("Not using compat mode, the browser does not support JSPI or wasm relaxed SIMD: WebGPU and models over 4GB are disabled")),fe()&&!ie()&&this.logger().warn('This version of Firefox does not support JSPI, WebGPU and models over 4GB are disabled. Consider updating it, or enabling "javascript.options.wasm_js_promise_integration" in "about:config".'),e}};f(xe,"RPC_NEEDS_ASYNC_READ","The model does not fit in one wasm instance (4GB): rpc workers need a browser with JSPI, or the compat build (see setCompat)");f(xe,"RPC_NEEDS_MULTI_THREAD","The model does not fit in one wasm instance (4GB): the single-thread build does not support more than that. Bigger models need multi-thread (see the Cross-Origin headers in README, and n_threads > 1)");var Nn=xe;const An=""+new URL("wllama-PiaDxA9P.wasm",import.meta.url).href,Mn="https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_0.gguf";async function Sn(t,e){const r=new Nn({default:new URL(An,location.href).href},{suppressNativeLog:!0,allowOffline:!0});try{await r.loadModelFromUrl(Mn,{n_ctx:512,n_threads:1,n_gpu_layers:0,n_parallel:1,log_level:wt.ERROR,signal:e,progressCallback:({loaded:s,total:a})=>t(Math.round(100*s/a))})}catch(s){throw await r.exit(),s}let n;return{close:()=>(n?.abort(),r.exit()),async write(s,a){return n?.abort(),n=new AbortController,(await r.createCompletion({abortSignal:n.signal,prompt:`<|im_start|>system
Write two arcade rules, then a JavaScript velocity using time t. Reward catches. Help weak pilots with shield, magnet or slow and challenge good pilots with surge or drift.<|im_end|>
<|im_start|>user
`+s+`<|im_end|>
<|im_start|>assistant
`,grammar:a,max_tokens:64,temperature:1.05,top_p:1,top_k:0,min_p:0})).choices[0].text.trim()}}}export{Sn as load};
