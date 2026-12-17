// Beethoven, Symphony No. 9, finale (Schott, 1826).
// Simplified, transposed Ode to Joy theme. Values are semitones and beats.
const theme=[4,4,5,7,7,5,4,2,0,0,2,4,[4,1.5],[2,.5],[2,2],
4,4,5,7,7,5,4,2,0,0,2,4,[2,1.5],[0,.5],[0,2],
2,2,4,0,2,[4,.5],[5,.5],4,0,2,[4,.5],[5,.5],4,2,0,2,[-5,2],
4,4,5,7,7,5,4,2,0,0,2,4,[2,1.5],[0,.5],[0,2]]
let ctx,out,index=0,last,phase
function play(freq,duration,gain,type){
 const osc=ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime
 osc.type=type;osc.frequency.value=freq
 env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(gain,t+.008);env.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(env).connect(out);osc.start();osc.stop(t+duration)
}
function loop(){
 const note=theme[index++%theme.length],[pitch,beats]=Array.isArray(note)?note:[note,1]
 play(261.626*2**(pitch/12),beats*.42,.18,'triangle')
 setTimeout(loop,beats*420)
}
export function unlock(){
 if(ctx)return ctx.resume()
 ctx=new AudioContext();out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);ctx.resume();loop()
}
export function sound(p,n){
 if(!ctx)return
 out.gain.value=(p.volume||0)/100
 if(p.phase!==phase)play(p.phase==='reveal'?940:420,.18,.35,'sine')
 else if(n!==last&&n<=3&&n>0)play(760,.06,.24,'square')
 last=n;phase=p.phase
}
