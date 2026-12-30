'use strict';
// Signed turns per second. Keep an integral of Web Audio's velocity ramps so
// the stage can sample the same trajectory, even after a throttled frame.
class Wander {
  constructor(ctx,output,now,velocity,amount){
    this.source=ctx.createConstantSource();
    this.source.offset.setValueAtTime(velocity,now);
    this.source.connect(output);
    this.source.start(now);
    this.points=[{time:now,velocity,turns:0}];
    this.amount=amount/100;
    if(amount)this.extend(now);
    else{
      this.ramp(now+.9,0);
      this.source.stop(now+.91);
    }
  }
  ramp(time,velocity){
    const p=this.points.at(-1);
    const turns=p.turns+(time-p.time)*(p.velocity+velocity)/2;
    this.points.push({time,velocity,turns});
    this.source.offset.linearRampToValueAtTime(velocity,time);
  }
  extend(now){
    if(!this.amount)return;
    while(this.points.length>1&&this.points[1].time<=now)this.points.shift();
    if(this.points.at(-1).time<now)this.ramp(now,this.points.at(-1).velocity);
    // Independent long lookahead per instrument. Some arcs continue in the
    // same direction, others reverse or slow almost to a standstill.
    const peak=.035+.39*this.amount;
    while(this.points.at(-1).time<now+150){
      const p=this.points.at(-1),first=this.points.length===1;
      const sign=p.velocity ? Math.sign(p.velocity)*(Math.random()<.64 ? -1 : 1) : (Math.random()<.5 ? -1 : 1);
      const scale=!first&&Math.random()<.16 ? .05 : .42+.58*Math.random();
      const duration=first ? .7+Math.random()*.55 : (1.25+3.1*Math.random())*(1.34-this.amount*.87);
      this.ramp(p.time+duration,sign*peak*scale);
    }
  }
  sample(now){
    const list=this.points;
    let i=0;
    while(i+1<list.length&&list[i+1].time<=now)i++;
    const p=list[i],next=list[i+1],elapsed=Math.max(0,now-p.time);
    const velocity=next?p.velocity+(next.velocity-p.velocity)*elapsed/(next.time-p.time):p.velocity;
    return {velocity,turns:p.turns+elapsed*(p.velocity+velocity)/2};
  }
  dispose(){
    this.source.onended=null;
    this.source.stop();
    this.source.disconnect();
  }
}
