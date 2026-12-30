'use strict';

// Distances are in the same units as the drum, 136 from the centre to the rim.
// The camera is above and behind the near edge. The +Y axis points towards
// the seated player and +Z is the normal to the hide.
function playerProject(x,y,z){
  const s=620/(620-.733*y-.68*z);
  return {x:x*s,y:(.68*y-.733*z)*s,s};
}

class PlayerView {
  constructor(back,front){
    this.back=back;this.front=front;
    this.ctx=front.getContext('2d');
    this.mask=new Path2D();
    for(let i=0;i<96;i++){
      const a=i*Math.PI/48,p=playerProject(136*Math.sin(a),136*Math.cos(a),0);
      this.mask.lineTo(p.x,p.y);
    }
    this.mask.closePath();
    this.observer=new ResizeObserver(([entry])=>{
      const w=entry.contentRect.width;
      if(!w)return;
      const scale=Math.min(3.5,Math.max(1,w*devicePixelRatio/460));
      front.width=Math.round(460*scale);
      front.height=Math.round(306*scale);
      this.ctx.setTransform(scale,0,0,scale,230*scale,148*scale);
      this.paint();
    });
    this.observer.observe(front);
  }
  draw(poses){
    if(!this.painted){
      this.back.width=1380;this.back.height=918;
      const c=this.back.getContext('2d');
      c.setTransform(3,0,0,3,690,444);
      drawPlayerDrum(c,playerProject);
      this.painted=true;
    }
    this.poses=poses;
    const still=poses.every(p=>!p.ready);
    if(!still||!this.still||this.wasVisible!==this.visible)this.paint();
    this.wasVisible=this.visible;this.still=still;
  }
  mark(kind,side){
    this.marked=side?{kind,side}:null;
    this.paint();
  }
  paint(){
    if(!this.poses)return;
    const c=this.ctx;
    c.clearRect(-231,-149,462,308);
    const arms=this.visible?this.poses.map(p=>this.rig(p)):[];
    c.save();c.clip(this.mask);
    arms.forEach((arm,i)=>{
      c.save();if(!i)c.scale(-1,1);
      this.shadow(c,arm);
      c.restore();
    });
    if(!this.visible&&this.marked){
      const {kind,side}=this.marked;
      c.save();if(side==='L')c.scale(-1,1);
      this.impact(c,kind,0,1);c.restore();
    }
    arms.forEach(({pose},i)=>{
      if(!pose.kind)return;
      c.save();if(!i)c.scale(-1,1);
      this.impact(c,pose.kind,pose.ripple||0,pose.light);
      c.restore();
    });
    c.restore();
    arms.forEach((arm,i)=>{
      c.save();if(!i)c.scale(-1,1);
      this.hand(c,arm);
      c.restore();
    });
  }
  // Forward kinematics of the forearm, wrist, palm and phalanges. The palm
  // has an independent pitch and roll. The four fingers do not bend as a fan.
  rig(pose){
    const {height:h,depth,tilt,roll,ready,tuck,flex,spread}=pose;
    const yaw=.66-.20*h-.035*depth;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const base={x:96-8*ready-53*depth+2*h+31*depth*h+pose.reach*.82,
      y:114-13*ready-53*depth-12*h,z:16+92*h+spread*10};
    const ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
    const joint=(u,v,z=0)=>{
      const across=u*cr-z*sr,up=z*cr+u*sr;
      const f=v*ct-up*st;
      const a=base.x+cos*across-sin*f,b=base.y-sin*across-cos*f;
      const d=Math.max(6,base.z+v*st+up*ct);
      return {...playerProject(a,b,d),a,b,d};
    };
    const fingers=[[-24,0,58,8.2,-.20],[-8,4,63,8.3,-.05],
      [8,2,59,7.9,.10],[23,-5,46,6.8,.29]].map(([u,v,len,r,splay],i)=>{
      const a=splay*spread+.014*(i-1);
      let z=0;
      const bones=[joint(u,v,0)];
      for(const [j,portion] of [.46,.30,.24].entries()){
        const bend=flex*[.12,.64,.98][j]*(.91+i*.065);
        const length=portion*len;
        u+=Math.sin(a)*length;v+=Math.cos(bend)*Math.cos(a)*length;
        z-=length*Math.sin(bend);
        bones.push(joint(u,v,z));
      }
      return this.digit(bones,r);
    });
    // At the web the neighbouring fingers share one projected point.
    // This also keeps the contour continuous as the knuckles turn.
    for(let i=0;i<3;i++){
      const web=joint((i-1)*16,[1,3,-2][i]);
      fingers[i].root.right=fingers[i+1].root.left=web;
    }
    const thumb=this.digit([joint(-22,-55,-2),joint(-37,-34,0),
      joint(-51+10*tuck,-23+15*tuck,1+6*(1-tuck)),
      joint(-64+20*tuck,-11+25*tuck,1+10*(1-tuck))],9.5);
    const wrist=joint(0,-75,-1);
    // Keep an elbow behind the wrist; its placement follows the reach on
    // bass strokes, while the forearm remains in frame on the backswing.
    const elbow=playerProject(151+base.x*.34,327-depth*31,12+h*20);
    const dx=elbow.x-wrist.x,dy=elbow.y-wrist.y,n=Math.hypot(dx,dy);
    const arm=(distance,radius)=>({x:wrist.x+(dx*distance+dy*radius)/n,
      y:wrist.y+(dy*distance-dx*radius)/n});
    return {fingers,thumb,joint,arm,pose,wrist,base};
  }
  digit(bones,radius){
    const edges=bones.map((p,i)=>{
      const a=bones[Math.max(i-1,0)],b=bones[Math.min(i+1,3)];
      const l=Math.hypot(b.x-a.x,b.y-a.y)||1;
      const tx=(b.x-a.x)/l,ty=(b.y-a.y)/l;
      const r=radius*p.s*[.95,.89,.76,.71][i];
      const at=(u,v=0)=>({x:p.x-ty*u+tx*v,y:p.y+tx*u+ty*v});
      return {p,r,at,tx,ty,left:at(-r),right:at(r)};
    });
    const [root,mid,end,tip]=edges;
    const trace=path=>{
      path.bezierCurveTo(...this.xy(root.at(-root.r,10),mid.at(-mid.r,-7),mid.left));
      path.bezierCurveTo(...this.xy(mid.at(-mid.r,6),end.left,tip.left));
      path.bezierCurveTo(...this.xy(tip.at(-tip.r,tip.r*1.41),tip.at(tip.r,tip.r*1.41),tip.right));
      path.bezierCurveTo(...this.xy(end.right,mid.at(mid.r,6),mid.right));
      path.bezierCurveTo(...this.xy(mid.at(mid.r,-7),root.at(root.r,10),root.right));
    };
    return {bones,edges,root,mid,end,tip,trace};
  }
  xy(...points){return points.flatMap(p=>[p.x,p.y])}
  silhouette({joint,fingers,thumb,arm,wrist}){
    const p=new Path2D(),r=25*wrist.s;
    p.moveTo(...this.xy(arm(265,-r*1.55)));
    p.bezierCurveTo(...this.xy(arm(122,-r*1.54),arm(52,-r*1.06),arm(21,-r*.98)));
    p.bezierCurveTo(...this.xy(arm(0,-r*.93),thumb.root.at(-thumb.root.r,-9),thumb.root.left));
    thumb.trace(p);
    p.quadraticCurveTo(...this.xy(joint(-34,-20),fingers[0].root.left));
    fingers.forEach(finger=>finger.trace(p));
    p.bezierCurveTo(...this.xy(joint(35,-27),joint(26,-52),arm(0,r*.95)));
    p.bezierCurveTo(...this.xy(arm(31,r*.91),arm(122,r*1.45),arm(265,r*1.55)));
    p.closePath();return p;
  }
  gradient(c,a,b,stops){
    const g=c.createLinearGradient(a.x,a.y,b.x,b.y);
    for(const [t,color] of stops)g.addColorStop(t,color);
    return g;
  }
  wash(c,p,rx,ry,color,angle=0){
    c.save();c.translate(p.x,p.y);c.rotate(angle);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color[0]==='#'?color.slice(0,7)+'00':'transparent');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // The shadow stays on the drum plane as the wrist rises.
  shadow(c,{joint,fingers,pose}){
    const foot=p=>playerProject(p.a+p.d*.19,p.b+p.d*.15,0);
    const h=pose.height;
    c.save();c.globalAlpha=.88-.47*h;
    this.wash(c,foot(joint(0,-27)),55+24*h,76+18*h,'#351506d6',-.72);
    for(const f of fingers){
      this.wash(c,foot(f.mid.p),13+22*h,43+14*h,'#290d04bf',-.72);
    }
    c.restore();
  }
  impact(c,kind,t,light){
    const bass=kind==='B',x=bass?18:kind==='S'?54:69,y=bass?33:kind==='S'?55:75,color=strokeColors[kind];
    const p=playerProject(x,y,0);
    c.save();c.globalCompositeOperation='screen';c.globalAlpha=light*.82;
    this.wash(c,p,bass?108:82,bass?72:50,color);
    if(t<.87){
      c.globalAlpha=(1-t/.87)*.82;c.lineWidth=2.2*(1-t)+.3;
      c.strokeStyle=color;
      const radius=(bass?47:35)+64*(1-(1-t)**2);
      c.beginPath();c.ellipse(p.x,p.y,radius,radius*.76,0,0,Math.PI*2);c.stroke();
    }
    c.restore();
  }
  // Matte silhouettes keep the finger pads legible against a light drum
  // without imitating skin. Colour belongs to the stroke, not to the hand.
  hand(c,hand){
    const {wrist,arm,joint,pose,fingers}=hand;
    const path=this.silhouette(hand);
    const line=(shape,tint,width)=>{c.strokeStyle=tint;c.lineWidth=width;c.stroke(shape)};
    const edge=pose.ready?pose.color:'#c2b9ae';
    const weight=1.45+pose.ready*.57;
    c.lineJoin=c.lineCap='round';
    line(path,'#161524b5',5);
    const matte=this.gradient(c,joint(0,55),arm(105,0),[
      [0,'#444151'],[.47,'#343341'],[.74,'#282733'],[1,'#1c1c25']]);
    const fill=region=>{
      c.fillStyle=matte;c.fill(region);
      c.globalAlpha=pose.ready*.14;
      c.fillStyle=edge;c.fill(region);c.globalAlpha=1;
    };
    fill(path);
    line(path,edge,weight);
    // At an oblique angle a bent fingertip can hide its neighbour. Paint
    // the nearer contour last and leave the base open over the knuckles.
    for(let i=3;i>=0;i--){
      const finger=fingers[i];
      const contour=new Path2D();
      contour.moveTo(...this.xy(finger.root.left));
      finger.trace(contour);
      fill(contour);
      line(contour,edge,weight);
    }
    c.save();c.clip(path);
    const cuff=new Path2D();
    const r=28*wrist.s;
    cuff.moveTo(...this.xy(arm(15,-r)));
    cuff.quadraticCurveTo(...this.xy(arm(26,0),arm(15,r)));
    line(cuff,edge,1.9);
    c.translate(0,4);line(cuff,'#f9e3be62',.78);
    c.restore();
    // Show the contact area at the rim, keeping the thumb clear.
    if(pose.light>0){
      c.save();c.clip(path);c.globalAlpha=pose.light;
      const tint=strokeColors[pose.kind];
      if(pose.kind==='B'){
        this.wash(c,joint(0,-9),49,65,tint,-.63);
        const ring=new Path2D();
        ring.ellipse(joint(0,-18).x,joint(0,-18).y,14,12,-.63,0,Math.PI*2);
        line(ring,'#fff0c8',1.8);
      }else{
        const tone=pose.kind==='T';
        for(const f of fingers){
          const pad=new Path2D();
          pad.moveTo(...this.xy(tone?f.root.at(0,7):f.tip.at(0,-1.2)));
          if(tone)pad.quadraticCurveTo(...this.xy(f.mid.p,f.end.p));
          pad.lineTo(...this.xy(f.tip.at(0,-.08)));
          line(pad,'#1a1b29',f.tip.r*1.45);
          line(pad,tint,f.tip.r*1.17);
        }
      }
      c.restore();
    }
  }
}
