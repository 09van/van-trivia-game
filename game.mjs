export const groups=['Jannine & Shawny','Alison & Jack','Tori & Arir','Sam & Calvin','Sangmin, Russel & John']
export const visuals=[3,4,7,8,10]
export const entries=o=>Object.entries(o||{})
export const rank=p=>entries(p.teams).sort((a,b)=>b[1].score-a[1].score)
export const active=p=>p.duel||Object.keys(p.teams||{})
export const ready=(p,box)=>active(p).length>0&&active(p).every(k=>Number.isInteger(box?.[k]))
export const remaining=(p,now)=>Math.max(0,Math.ceil((p.start+p.duration-now)/1000))
export const seat=(owners,uid)=>entries(owners).find(([,u])=>uid===u)?.[0]
export function check(b){
 if(!Array.isArray(b.main)||b.main.length!==20||!Array.isArray(b.backups)||!b.backups.length)throw Error('Expected 20 main questions and backups')
 const ids=new Set()
 return Object.fromEntries([...b.main,...b.backups].map(({id,question,options,correct,points,doubleDown,visual},i)=>{
 const n=i+1
 if((n<=20?(id!=='Q'+String(n).padStart(2,'0')||points!==Math.ceil(n/5)||doubleDown!==(n%5===0)||visual!==visuals.includes(n)):!/^B\d+$/.test(id))||ids.has(id)||typeof question!=='string'||!question.trim()||!Array.isArray(options)||options.length<2||(n<=20&&options.length!==(n===20?5:4))||!options.every(x=>typeof x==='string'&&x.trim())||!Array.isArray(correct)||!correct.length||!correct.every(x=>Number.isInteger(x)&&x>=0&&x<options.length))throw Error('Invalid question at position '+n)
 ids.add(id)
 return [id,{question,options,correct,points:n<=20?points:0,visual:n<=20&&visual}]
 }))
}
export function settle(p,box,q){
 if(p.phase!=='answer')return
 p.phase='reveal'
 p.correct=p.n===16&&!p.duel?q.options.map((_,i)=>i):q.correct
 const won=[]
 for(const k of active(p)){
 const ok=p.correct.includes(box?.[k]), d=p.doubled?.[k]
 const delta=p.duel?0:d?(ok?2:-2)*q.points:ok?q.points:0
 const t=p.teams[k]
 t.score+=delta
 t.result=(ok?'✓ ':'✕ ')+(box?.[k]==null?'No answer · ':'')+(p.duel?(ok?'Correct':'Miss'):(delta>0?'+':'')+delta+(ok?'':d?' · All members':' · Nominate one'))
 if(ok)won.push(k)
 }
 if(p.duel&&won.length)p.duel=won
}
export function leaders(p){
 const list=rank(p)
 return p.duel||list.filter(([,t])=>t.score===list[0][1].score).map(([k])=>k)
}
