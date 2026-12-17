import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'
import {getAuth,signInAnonymously,signInWithEmailAndPassword,signOut,onAuthStateChanged,browserSessionPersistence,setPersistence} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js'
import {getDatabase,ref,onValue,set,runTransaction,serverTimestamp,remove,get} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js'
import {firebaseConfig} from './firebase-config.js'
import {groups,visuals,check,active,entries,leaders,rank,remaining,ready} from './game.mjs'
import {act,values,lobby} from './engine.mjs'
import {sound,unlock} from './sound.js'
const $=id=>document.getElementById(id), root=$('app'), host=document.body.className==='host', tv=document.body.className==='display'
const app=initializeApp(firebaseConfig,host?'host':tv?'tv':'phone'+(location.search.match(/^\?rehearsal=[1-6]$/)?.[0]||'')), auth=getAuth(app),db=getDatabase(app),at=s=>ref(db,s)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const url=new URL('play.html',location.href).href, uid=()=>auth.currentUser.uid, token=()=>crypto.randomUUID()
let room={},p={},bank={},requests={},key,own,off,offset=0,online=false,busy=false,sending=false,asked=false,errTimer
const now=()=>Date.now()+offset,left=()=>remaining(p,now()),timed=()=>['vote','answer'].includes(p.phase)
function fail(e){$('error').textContent=e.message||String(e);clearTimeout(errTimer);errTimer=setTimeout(()=>$('error').textContent='',6500)}
window.addEventListener('unhandledrejection',e=>fail(e.reason))
const watch=(path,fn)=>onValue(at(path),s=>fn(s.val()),fail)
watch('.info/serverTimeOffset',x=>offset=x||0)
watch('.info/connected',x=>{online=x;$('net').textContent=x?'● LIVE':'○ Offline · reconnecting'})
const images=[]
for(const n of visuals)for(let i=0;i<4;i++){const img=new Image();img.src='Q'+String(n).padStart(2,'0')+'-'+i+'.svg';images.push(img)}
const loaded=Promise.allSettled(images.map(i=>i.decode()))
function qr(){
 if(!window.qrcode)return '<p>'+esc(url)+'</p>'
 const code=window.qrcode(0,'M');code.addData(url);code.make()
 return '<div class="qr">'+code.createSvgTag(5,20)+'<br>'+esc(url)+'</div>'
}
const button=(op,label,arg='',disabled=false)=>'<button data-op="'+op+'" data-arg="'+esc(arg)+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const names=ks=>ks.map(k=>esc(p.teams[k].name)).join(' + ')
function board(){
 return '<aside><h3>Standings</h3>'+rank(p).map(([k,t],i)=>'<article style="--team:'+t.color+'"><b>'+ (i+1)+' / '+esc(t.name)+(p.doubled?.[k]?' ×2':'')+'</b><strong>'+t.score+'</strong><small>'+esc(t.result||'')+'</small></article>').join('')+'<small>Party penalties are optional. Nonalcoholic is fine.</small></aside>'
}
function cards(phone){
 return '<div class="cards '+(visuals.includes(p.n)&&!p.duel?'art':'')+'">'+p.options.map((v,i)=>{
 const image=visuals.includes(p.n)&&!p.duel?'<img src="'+p.id+'-'+i+'.svg" alt="">':''
 const label=image+'<span><i>'+String.fromCharCode(65+i)+'</i> '+esc(v)+'</span>'
 return phone?button('submit',label,i,!left()||sending):'<div class="card '+(p.correct?p.correct.includes(i)?'win':'miss':'')+'">'+label+'</div>'
 }).join('')+'</div>'
}
function stage(phone=false){
 const h=p.phase
 if(!h)return '<h2>Waiting for host…</h2>'
 if(h==='lobby')return phone?'<h2>You’re in!</h2>Watch the TV.': '<h2>Scan to join</h2>'+(p.qr?qr():'Waiting for the host')
 if(h==='end')return '<h3>Winner</h3><h1>'+names([p.winner])+'</h1>'
 const title='<div class="bar"><b>'+(p.duel?'Tie-breaker':(p.n===20?'FINAL · ':'')+p.id+' / 20 · '+p.points+' PT')+'</b>'+(timed()?'<strong id="clock">'+left()+'</strong>':h==='reveal'?'ANSWER':'')+'</div>'
 if(h==='announce')return title+'<h2>Doubling down</h2>'+ (names(active(p).filter(k=>p.doubled?.[k]))||'Everyone passed')
 if(phone&&timed()&&!p.eligible?.[key])return title+'Watch the TV'
 if(phone&&timed()&&own&&own.token===p.token)return title+'<h2>Locked ✓</h2>'+esc(h==='vote'?own.value?'Double Down':'Pass':p.options[own.value])
 if(phone&&timed()&&!left())return title+'<h2>Time’s up</h2>'
 if(h==='vote')return title+'<h2>Double Down?</h2>Risk ±'+p.points*2+' points. No vote means pass.'+(phone?'<p>'+button('submit','Double Down',1,sending)+button('submit','Pass',0,sending)+'</p>':'')
 if(phone&&h==='reveal')return title+'<h2>'+esc(p.teams[key].result||'Spectating')+'</h2>'+p.correct.map(i=>esc(p.options[i])).join(' / ')
 return title+(phone?'':'<h2>'+esc(p.question)+'</h2>')+cards(phone)
}
function phoneView(){
 if(!key||!p.teams?.[key]){
 if($('join')&&!asked)return
 root.innerHTML=asked?'<h2>Awaiting approval</h2>Phone code · '+esc(uid().slice(-5))+'<br>'+button('edit','Change request'):'<form id="join"><h2>Join game</h2><select required id="group">'+groups.map((g,i)=>'<option value="t'+i+'">'+g+'</option>').join('')+'</select><input id="name" required maxlength="24" placeholder="Team name"><button>Request seat</button></form>';return
 }
 root.innerHTML='<h3 style="color:'+p.teams[key].color+'">'+esc(p.teams[key].name)+'</h3>'+stage(true)
}
function dashboard(){
 const h=p.phase,count=entries(bank).length
 let controls=''
 if(h==='lobby'||(h==='reveal'&&p.n<20&&!p.duel))controls+=button('next',p.n?'Next question':'Start game','',!count||!active(p).length)
 if(h==='answer'||h==='vote')controls+=button(h==='vote'?'close':'reveal',h==='vote'?'Close voting':'Reveal','',!!left()&&!ready(p,values(room)))+' '+entries(room.box).length+' / '+active(p).length+' locked'
 if(h==='announce')controls+=button('show','Start 10s timer')
 if(h==='reveal'&&leaders(p).length>1){
 const ids=[...new Set(['B11','B19','B17','B14','B12',...Object.keys(bank)])].filter(id=>id.startsWith('B')&&bank[id]&&!p.used?.[id])
 if(ids.length)controls+='<select id="backup">'+ids.map(id=>'<option>'+id+'</option>').join('')+'</select>'+button('tie','Tie-break')
 }
 if(p.teams&&h!=='end'&&!timed())controls+=leaders(p).map(k=>button('end','End · '+esc(p.teams[k].name)+' wins',k)).join('')
 root.innerHTML='<section>'+controls+'<hr>'+stage()+'</section><aside><h3>Host desk</h3>'+button('reset',h?'Reset lobby':'Create lobby')+button('logout','Sign out')+
 (!h||h==='lobby'?'<p>Private bank · '+count+' loaded<input type="file" id="import" accept=".json"></p>':'')+
 (h?button('qr',p.qr?'Hide QR':'Show QR','',timed())+button('volume',p.volume?'Mute':'Unmute')+'<input aria-label="TV volume" type="range" id="level" value="'+p.volume+'">':'')+
 entries(requests).map(([u,v])=>'<p>'+esc(v.name)+' · '+groups[+v.group[1]]+' · '+esc(u.slice(-5))+'<br>'+button('assign','Approve / reconnect',u)+button('move','Reassign',u)+button('reject','Dismiss',u)+'</p>').join('')+
 rank(p).map(([k,t])=>'<article style="--team:'+t.color+'">'+esc(t.name)+' · '+t.score+' '+(room.box?.[k]?'✓':'')+'<small>'+groups[+k[1]]+' '+esc(t.result||'')+'</small>'+button('score','Score',k,!['lobby','reveal'].includes(h))+(h==='lobby'?button('remove','Release',k):'')+'</article>').join('')+'</aside>'
}
function render(){
 document.body.dataset.theme=Math.ceil((p.n||1)/5)
 if(host)dashboard()
 else if(tv){root.innerHTML='<section>'+(p.qr&&p.phase!=='lobby'?qr():stage())+'</section>'+board();sound(p,left())}
 else phoneView()
}

async function command(op,arg){
 if(busy)return
 if(!online)throw Error('Reconnect before using controls')
 busy=true
 try{
 const expected=p.token,next=token()
 if(op==='next'||op==='show')await loaded
 await get(at('room'))
 const colors=['#ff8298','#6affe2','#ffd758','#c09cff','#76bdff']
 for(let i=4;i;i--){let j=Math.floor(Math.random()*(i+1));[colors[i],colors[j]]=[colors[j],colors[i]]}
 const result=await runTransaction(at('room'),r=>{
 if(r?.public?.token!==expected)return
 if(op==='reset')return lobby(next,colors)
 act(r,op,arg,bank,now(),next,serverTimestamp())
 return r
 },{applyLocally:false})
 if(!result.committed)throw Error('Game changed. Check the current screen.')
 }finally{busy=false}
}
function askHost(label,initial,options){
 return new Promise(resolve=>{
 const panel=document.createElement('dialog')
 panel.style.color='white';panel.style.background='#07112a';panel.innerHTML='<form method="dialog"><label>'+esc(label)+(options?'<select>'+options.map((v,i)=>'<option value="t'+i+'">'+esc(v)+'</option>').join('')+'</select>':'<input type="number" step="1" required>')+'</label><button value="save">Apply</button><button value="cancel" formnovalidate>Cancel</button></form>'
 const field=panel.querySelector('input,select')
 field.value=initial
 panel.onclose=()=>{panel.remove();resolve(panel.returnValue==='save'?field.value:null)}
 document.body.append(panel);panel.showModal();field.focus()
 })
}
root.onclick=async e=>{
 const b=e.target.closest('[data-op]');if(!b||busy)return
 let {op,arg}=b.dataset
 if(op==='edit'){asked=false;render();return}
 if(op==='submit'){
 if(sending||!left()||!online){if(!online)fail(Error("Offline. Reconnect and tap again."));return}
 sending=true
 try{await set(at('room/box/'+key),{token:p.token,id:p.id,value:+arg})}
 catch{fail(Error('Submission rejected. Check timer or team.'))}
 finally{sending=false;render()}return
 }
 if(!host)return
 if(op==='logout'){await signOut(auth);location.reload();return}
 if(op==='reject')return remove(at('requests/'+arg))
 if(op==='assign'||op==='move'){
 if(!p.phase)throw Error('Create a lobby first')
 const v=requests[arg],k=op==='move'?await askHost('Assign group',v.group,groups):v.group
 if(!/^t[0-4]$/.test(k))return
 if(p.teams?.[k]&&!confirm('Replace the device for '+p.teams[k].name+'? Verify the phone code first.'))return
 await command('assign',{uid:arg,key:k,name:v.name});await remove(at('requests/'+arg));return
 }
 if(op==='score'){
 const x=await askHost('New total for '+p.teams[arg].name,p.teams[arg].score);if(!x?.trim())return
 arg={key:arg,score:Number(x)}
 }
 if(op==='volume')arg=p.volume?0:35
 if(op==='tie')arg=$('backup').value
 if(['reset','end','remove'].includes(op)&&!confirm(b.textContent+'?'))return
 await command(op,arg)
 if(op==='reset')await remove(at('requests'))
}
root.onchange=async e=>{
 if(e.target.id==='level')await command('volume',+e.target.value)
 if(e.target.id==='import'){
 const f=e.target.files[0];if(!f)return
 const data=check(JSON.parse((await f.text()).replace(/^\uFEFF/,'')))
 await set(at('bank'),data)
 }
}
root.onsubmit=async e=>{
 e.preventDefault()
 if(host)return signInWithEmailAndPassword(auth,$('email').value,$('password').value)
 const name=$('name').value.trim();if(!name)throw Error('Enter a name')
 await set(at('requests/'+uid()),{name,group:$('group').value})
}
if(tv)$('full').onclick=()=>{unlock();document.documentElement.requestFullscreen?.().catch(fail);$('full').textContent='⛶'}
let last
setInterval(()=>{
 if(!timed())return
 const n=left()
 if($('clock'))$('clock').textContent=n
 if(tv)sound(p,n)
 if(n!==last&&!n)render()
 last=n
 if(host&&online&&!busy&&(p.phase==='vote'||p.phase==='answer'&&!n)&&(!n||ready(p,values(room))))command(p.phase==='vote'?'close':'reveal').catch(fail)
},200)
if(host)await setPersistence(auth,browserSessionPersistence)
onAuthStateChanged(auth,user=>{
 if(!user){
 if(!host){signInAnonymously(auth).catch(fail);return}
 root.innerHTML='<form><h2>Host sign in</h2><input id="email" type="email" placeholder="Email" required><input id="password" type="password" placeholder="Password" required><button>Sign in</button></form>';return
 }
 if(host){
 if(user.uid!=='ADvFyxw2Cjbsjkbgx5DOWUkR60q2'){signOut(auth);fail(Error('Host account required'));return}
 watch('bank',x=>{bank=x||{};render()})
 watch('requests',x=>{requests=x||{};render()})
 watch('room',x=>{room=x||{};p=room.public||{};render()})
 }else{
 watch('room/public',x=>{p=x||{};render()})
 if(!tv){
 watch('requests/'+user.uid,x=>{asked=!!x;render()})
 watch('room/seats/'+user.uid,x=>{
 off?.();key=x;own=null
 if(key)off=watch('room/box/'+key,v=>{own=v;render()})
 render()
 })
 }
 }
})
