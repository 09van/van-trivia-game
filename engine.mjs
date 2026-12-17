import {active,entries,leaders,ready,remaining,seat,settle} from './game.mjs'
export const values=r=>Object.fromEntries(entries(r.box).map(([k,b])=>[k,b.value]))
export function lobby(token,colors){
 return {public:{phase:'lobby',volume:35,n:0,qr:true,token},colors}
}
export function act(r,op,arg,bank,now,token,start){
 const p=r.public, phase=p.phase, box=values(r)
 const require=x=>{if(!x)throw Error('Action unavailable. Check teams, timer and bank.')}
 if(op==='assign'){
 const {uid,key,name}=arg
 require(phase==='lobby'||p.teams?.[key])
 require(!seat(r.owners,uid)||seat(r.owners,uid)===key)
 r.owners??={};r.seats??={};p.teams??={}
 delete r.seats[r.owners[key]]
 r.owners[key]=uid;r.seats[uid]=key
 p.teams[key]??={name,color:r.colors[+key[1]],score:0}
 return
 }
 if(op==='remove'){
 require(phase==='lobby')
 delete r.seats[r.owners[arg]];delete r.owners[arg];delete p.teams[arg];return
 }
 if(op==='score'){require(['lobby','reveal'].includes(phase)&&Number.isSafeInteger(arg.score));p.teams[arg.key].score=arg.score;delete p.duel;return}
 if(op==='qr'){p.qr=!p.qr;return}
 if(op==='volume'){p.volume=arg;return}
 if(op==='end'){
 require(p.teams&&(!arg||leaders(p).includes(arg)))
 p.phase='end';p.winner=arg||leaders(p)[0];p.qr=false;p.token=token;return
 }
 if(op==='close'||op==='reveal'){
 require((phase==='vote'?op==='close':phase==='answer'&&op==='reveal')&&(ready(p,box)||!remaining(p,now)))
 if(phase==='vote'){
 p.doubled=Object.fromEntries(active(p).map(k=>[k,box[k]===1]))
 p.phase='announce'
 }else settle(p,box,bank[p.id])
 p.token=token;delete r.box;return
 }
 require(active(p).length)
 if(op==='next'){
 require((phase==='lobby'||phase==='reveal')&&p.n<20&&!p.duel)
 p.n++;p.id='Q'+String(p.n).padStart(2,'0')
 delete p.doubled
 }else if(op==='tie'){
 require(phase==='reveal'&&leaders(p).length>1&&arg.startsWith('B')&&!p.used?.[arg])
 p.duel=leaders(p);p.id=arg;(p.used??={})[arg]=true;delete p.doubled
 }else require(op==='show'&&phase==='announce')
 const q=bank[p.id];require(q)
 delete p.correct;delete p.question;delete p.options;delete r.box
 for(const [,t] of entries(p.teams))delete t.result
 p.qr=false;p.token=token;p.start=start;p.points=q.points
 p.eligible=Object.fromEntries(active(p).map(k=>[k,true]))
 const vote=op==='next'&&p.n%5===0
 p.phase=vote?'vote':'answer';p.limit=vote?2:q.options.length;p.duration=vote?60000:10000
 if(!vote){p.question=q.question;p.options=q.options}
}
