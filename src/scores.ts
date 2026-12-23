const el=(id:string)=>document.getElementById(id)!
const btn=(id:string)=>el(id) as HTMLButtonElement
const board=el('board') as HTMLDialogElement
const nameInput=el('pilotName') as HTMLInputElement
const namePattern=/^[\p{L}\p{N} _.-]{1,16}$/u
const badName='Use 1–16 letters, numbers, spaces, dots, dashes or underscores.'
const formatTime=(ms:number)=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')

type Entry={name:string;rank:number;stars:number;timeMs:number;createdAt:string}
type Page={rows:Entry[];total:number;page:number;pages:number}
type Run={runId:string;stars:number;timeMs:number;saved?:{name:string;rank:number;page:number}}

export class Scores {
  private url:string
  private run?:Run
  private page=1
  private request=0
  constructor(endpoint:string){
    this.url=endpoint?endpoint.replace(/^ws/,'http')+'/api/scores':''
    btn('rankings').onclick=()=>this.open(1)
    btn('showBoard').onclick=()=>this.open(this.run?.saved?.page??1)
    btn('refreshBoard').onclick=()=>void this.load(this.page)
    btn('closeBoard').onclick=()=>board.close()
    btn('prevPage').onclick=()=>void this.load(this.page-1)
    btn('nextPage').onclick=()=>void this.load(this.page+1)
    board.onclose=()=>this.request++
    el('postScore').onsubmit=e=>{e.preventDefault();void this.save()}
  }

  get openBoard(){return board.open}

  clear(){
    this.run=undefined
    el('result').hidden=true
  }

  result(stars:number,seconds:number,best:boolean,record:number){
    this.run={stars,timeMs:Math.round(seconds*1000),runId:crypto.randomUUID()}
    el('result').hidden=false
    el('finalScore').textContent=String(stars)
    el('starUnit').textContent=stars===1?'star':'stars'
    el('runSummary').textContent=formatTime(this.run.timeMs)+' in flight  ·  '+(best?'New personal best!':'Best  '+record)
    el('postScore').hidden=false
    el('saveStatus').textContent=''
    nameInput.disabled=btn('submitScore').disabled=false
    btn('submitScore').textContent='Save'
    try{nameInput.value=localStorage.getItem('scoop.nickname')??''}catch{nameInput.value=''}
  }

  private async save(){
    const run=this.run
    if(!run||run.saved||btn('submitScore').disabled)return
    const name=nameInput.value.trim().normalize('NFC')
    const status=el('saveStatus')
    if(!namePattern.test(name)){status.textContent=badName;nameInput.focus();return}
    nameInput.disabled=btn('submitScore').disabled=true
    status.textContent='Saving your score…'
    const timer=setTimeout(()=>{if(this.run===run)status.textContent='Waking the server… Keep this screen open.'},3500)
    try{
      if(!this.url)throw Error()
      const response=await fetch(this.url,{method:'POST',body:JSON.stringify({...run,name}),credentials:'omit',signal:AbortSignal.timeout(85000)})
      const data=await response.json()
      if(this.run!==run)return
      if(!response.ok){
        const errors:Record<string,string>={name:badName,busy:'Please wait 15 seconds and try again.',run:'The server couldn’t verify this score.',conflict:'This run is already on the board.'}
        status.textContent=errors[data?.error]??'Couldn’t confirm your score. Try again.'
        return
      }
      if(!Number.isInteger(data.rank)||!Number.isInteger(data.page))throw Error()
      run.saved={name,rank:data.rank,page:data.page}
      try{localStorage.setItem('scoop.nickname',name)}catch{}
      status.textContent='Saved! '+name+' placed #'+data.rank+'.'
      el('postScore').hidden=true
      this.open(data.page)
    }catch{
      if(this.run===run)status.textContent='Couldn’t confirm your score. Check your connection and retry.'
    }finally{
      clearTimeout(timer)
      if(this.run===run&&!run.saved)nameInput.disabled=btn('submitScore').disabled=false
    }
  }

  private open(page:number){
    if(!board.open)board.showModal()
    void this.load(page)
  }

  private async load(page:number){
    const request=++this.request
    this.page=page
    const note=el('boardNote'),empty=el('emptyBoard')
    note.textContent='Global · All runs'
    empty.textContent='Loading scores…'
    empty.hidden=false
    el('rows').replaceChildren()
    el('pages').hidden=el('scores').hidden=btn('refreshBoard').hidden=true
    const timer=setTimeout(()=>{if(this.request===request)empty.textContent='Waking the server… This can take up to a minute.'},3500)
    try{
      if(!this.url)throw Error()
      const response=await fetch(this.url+'?page='+page,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(85000)})
      if(!response.ok)throw Error()
      const data:Page=await response.json()
      if(request!==this.request||!board.open)return
      this.page=data.page
      note.textContent='Global  ·  '+data.total.toLocaleString()+(data.total===1?' run':' runs')+'  ·  All time'
      const saved=this.run?.saved
      for(const item of data.rows){
        const row=document.createElement('tr')
        if(item.rank<=3)row.classList.add('place'+item.rank)
        const me=saved&&item.rank===saved.rank&&item.name===saved.name&&item.stars===this.run?.stars&&item.timeMs===this.run?.timeMs
        if(me)row.classList.add('mine')
        row.title=new Date(item.createdAt).toLocaleString()
        for(const value of ['#'+item.rank,item.name,formatTime(item.timeMs),item.stars]){
          const cell=document.createElement('td')
          cell.textContent=String(value)
          row.append(cell)
        }
        el('rows').append(row)
      }
      empty.hidden=data.total>0
      empty.textContent='No scores yet. Be the first pilot on the board!'
      el('scores').hidden=!data.total
      el('pageNumber').textContent=data.page+' / '+data.pages
      btn('prevPage').disabled=data.page<=1
      btn('nextPage').disabled=data.page>=data.pages
      el('pages').hidden=data.pages<=1
      el('scoreScroll').scrollTop=0
      el('rows').querySelector('.mine')?.scrollIntoView({block:'center'})
      btn('refreshBoard').textContent='Refresh'
    }catch{
      if(request!==this.request)return
      empty.textContent='Scores are unavailable right now. Your flight can still continue.'
      btn('refreshBoard').textContent='Try again'
    }finally{
      clearTimeout(timer)
      if(request===this.request)btn('refreshBoard').hidden=false
    }
  }
}
