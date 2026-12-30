'use strict';

// Side view of one representative finger, palm and wrist. The lesson and
// the slow comparison share a motion function and the same contact event.
function strikeProfile(canvas,kind){
  const tone=kind==='T',ink=strokeColors[kind];
  const ctx=canvas.getContext('2d');
  ctx.setTransform(2,0,0,2,0,0);
  ctx.lineJoin=ctx.lineCap='round';
  const event={time:0,dt:.25,i:0,bar:{line:kind,hands:['R']}};
  const hit=guide.hands.hit(kind);
  const surface=156;
  const stroke=(path,color,width)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
  };
  const path=(d,fill,color,width)=>{
    const shape=new Path2D(d);
    if(fill){ctx.fillStyle=fill;ctx.fill(shape)}
    if(color)stroke(shape,color,width);
  };
  function finger(pitch,bend){
    let x=0,y=0;
    return [ [39,.1],[29,.74],[22,1.35] ].map(([len,k])=>{
      const a=pitch-bend*k;
      x-=Math.cos(a)*len;y-=Math.sin(a)*len;
      return [x,y];
    });
  }
  const padOffset=finger(0,hit.flex)[2][1];
  function points(pose){
    const pitch=pose.tilt-hit.tilt;
    const x=164+pose.reach*1.6,y=surface-10-padOffset-90*pose.height;
    const digits=finger(pitch,pose.flex).map(([dx,dy])=>[x+dx,y+dy]);
    return {x,y,pitch,digits};
  }
  function drum(){
    const wood=ctx.createLinearGradient(0,0,180,0);
    wood.addColorStop(0,'#80512f');wood.addColorStop(.64,'#ac7243');wood.addColorStop(1,'#482b21');
    path('M-3 155H171Q184 158 177 169L164 208H-3Z',wood);
    for(let i=0;i<176;i+=22){
      const rope='M'+i+' 167l5 34 14 -34';
      path(rope,null,'#29202a',5);path(rope,null,'#b88d64',1.25);
    }
    const hide=ctx.createLinearGradient(0,151,0,176);
    hide.addColorStop(0,'#f3d09e');hide.addColorStop(.45,'#cea16a');hide.addColorStop(1,'#784523');
    path('M-3 156H172Q182 156 182 166L180 175H-3Z',hide);
    path('M-3 156H172Q182 156 182 166',null,'#f5d2a4',2);
    path('M-3 175H180',null,'#221c23',5);
    for(let i=0;i<180;i+=9)path('M'+i+' 177l3 -4',null,'#b48258',2);
    const fade=ctx.createLinearGradient(0,176,0,200);
    fade.addColorStop(0,'#15141c00');fade.addColorStop(1,'#15141c');
    ctx.fillStyle=fade;ctx.fillRect(0,176,190,24);
  }
  function paintHand(pose){
    const {x,y,pitch,digits}=points(pose);
    const [middle,end,tip]=digits;
    const wx=x+90*Math.cos(pitch),wy=y+90*Math.sin(pitch)-4;
    const matte=ctx.createLinearGradient(0,y-18,0,y+20);
    matte.addColorStop(0,tone?'#43555c':'#574969');matte.addColorStop(1,'#292835');
    // Far fingers recede behind the profile as the hand turns.
    const outline=new Path2D();
    outline.moveTo(x,y);
    outline.lineTo(...middle);outline.quadraticCurveTo(...end,...tip);
    ctx.save();ctx.translate(-9,-5);
    stroke(outline,ink+'80',18);stroke(outline,'#2d2a39',15);
    ctx.restore();
    // Silhouette tapers from the forearm through the knuckles to the pad.
    const hand=new Path2D();
    hand.moveTo(330,wy-33);
    hand.quadraticCurveTo(wx+24,wy-17,wx,wy-17);
    hand.bezierCurveTo(wx-23,wy-17,x+23,y-22,x,y-16);
    hand.quadraticCurveTo(middle[0],middle[1]-11,end[0],end[1]-11);
    hand.lineTo(tip[0]-2,tip[1]-9);
    hand.bezierCurveTo(tip[0]-15,tip[1]-7,tip[0]-13,tip[1]+9,tip[0],tip[1]+9);
    hand.quadraticCurveTo(end[0],end[1]+10,middle[0],middle[1]+10);
    hand.quadraticCurveTo(x-16,y+10,x,y+10);
    hand.bezierCurveTo(x+26,y+10,wx-21,wy+16,wx,wy+16);
    hand.quadraticCurveTo(wx+17,wy+16,330,wy+21);
    ctx.fillStyle=matte;ctx.fill(hand);stroke(hand,ink,2.1);
    ctx.save();ctx.clip(hand);
    path(`M${wx+6} ${wy-21}q-11 20 1 43`,null,ink,1.8);
    path(`M${wx+11} ${wy-21}q-11 20 1 43`,null,ink+'88',1);
    const pad=new Path2D();
    pad.moveTo(tip[0],tip[1]+4);
    if(tone){
      pad.quadraticCurveTo(end[0],end[1]+4,middle[0],middle[1]+4);
      pad.lineTo(x-12,y+4);
    }else pad.lineTo(tip[0]+5,tip[1]+2);
    stroke(pad,ink,5+pose.light*2);
    ctx.restore();
    // Thumb lies outside the striking surface.
    ctx.save();ctx.translate(x,y);ctx.rotate(pitch);
    path('M76 -4Q57 -16 34 -18L14 -23Q3 -26 2 -17Q1 -10 12 -8L31 -2Q53 11 67 6',
      tone?'#38494f':'#493d59',ink+'ce',1.65);
    ctx.restore();
  }
  const raised=guide.hands.motion(gestures[kind].peak-1,null,event,false);
  const target=points(hit).digits[2];
  return progress=>{
    // A short hold makes the contact patch easy to find with the slider.
    const time=progress<60?progress/60-1:Math.max(0,progress-68)*gestures[kind].release/32;
    const pose=guide.hands.motion(time,time>=0?event:null,time<0?event:null,false);
    ctx.clearRect(0,0,320,200);
    drum();
    ctx.save();
    ctx.shadowColor=ink;ctx.shadowBlur=pose.light*20;
    const area='M'+(target[0]-(tone?0:6))+' 157h'+(tone?72:12);
    stroke(new Path2D(area),'#302232',7);
    stroke(new Path2D(area),ink,4+pose.light*2);
    ctx.restore();

    // Keep an outline of the backswing during contact. A small arc shows
    // the direction of travel without covering the fingertip.
    ctx.save();
    ctx.globalAlpha=.27*Math.max(0,1-pose.height*2);
    paintHand(raised);
    ctx.restore();
    ctx.save();
    ctx.setLineDash([2,5]);
    path('M51 53Q25 86 43 128',null,ink+'a0',1.8);
    ctx.restore();
    if(progress<=68)path('M35 122L44 131L45 118',null,ink,2.2);
    else path('M40 56L52 51L50 64',null,ink,2.2);
    paintHand(pose);
  };
}
function mountComparison(host){
  const examples=[
    ['T','Тон · «Так»','Пальцы вместе','Коснись мембраны пальцами по всей длине и сразу отпусти. Прислушайся к звону.'],
    ['S','Слап','Кончики','Расслабь кисть. Запястье ведёт, кончики пальцев догоняют его. Получится короткий хлопок.']
  ];
  host.innerHTML='<div class="compare-pair">'+examples.map(([kind,name,area,tip])=>
    '<div style="--contact:'+strokeColors[kind]+'">'+
      '<button data-listen="'+kind+'" aria-label="Послушать '+name+'">'+
        '<span class="compare-name"><i class="mark '+strokeMarks[kind]+'"></i>'+name+
          '<i>'+icon('volume')+'</i></span>'+
        '<canvas width="640" height="400" aria-hidden="true"></canvas>'+
      '</button><strong>'+area+'</strong><p>'+tip+'</p>'+
    '</div>').join('')+'</div>'+
    '<div class="compare-scrub">'+
      '<input id="compare-frame" type="range" min="0" max="100" value="60" aria-label="Движение обеих кистей">'+
      '<button data-snap="34">Замах</button><button data-snap="60">Касание</button><button data-snap="80">Отскок</button>'+
    '</div>'+
    '<div class="compare-buttons">'+
      '<button id="compare-motion" class="pill" title="Показать оба движения медленно"></button>'+
      '<button id="compare-sound" class="pill" title="Послушать сначала тон, затем слап"><i>'+icon('volume')+'</i>Сравнить звуки</button>'+
    '</div>';
  const slider=host.querySelector('input');
  const motion=host.querySelector('#compare-motion');
  const buttons=[...host.querySelectorAll('[data-listen]')];
  const profiles=buttons.map(btn=>strikeProfile(btn.querySelector('canvas'),btn.dataset.listen));
  const phases=[...host.querySelectorAll('[data-snap]')];
  let frame=-1,animation,playing=false,track;
  function show(n){
    if(n===frame)return;
    frame=n;
    range(slider,n);
    const current=phases[n<60?0:n<=68?1:2];
    phases.forEach(btn=>btn.classList.toggle('chosen',btn===current));
    slider.setAttribute('aria-valuetext',current.textContent+', '+n+'%');
    profiles.forEach(draw=>draw(n));
  }
  function motionLabel(){
    motion.innerHTML='<i>'+icon(playing?'stop':'play')+'</i>'+(playing?'Остановить':'Замедленно');
  }
  function stop(){
    cancelAnimationFrame(animation);
    if(playing){playing=false;motionLabel()}
    if(track){
      for(const hit of track.hits)hit.source.stop();
      track.out.disconnect();
      track=null;
      buttons.forEach(btn=>btn.classList.remove('sounding'));
    }
  }
  // The scrubber remains available with reduced motion. The only moving
  // preview is a single pass explicitly requested by the player.
  motion.onclick=()=>{
    const wasPlaying=playing;
    stop();
    if(wasPlaying)return;
    playing=true;
    motionLabel();
    const start=performance.now();
    const step=()=>{
      const n=Math.min(100,Math.floor((performance.now()-start)/26));
      if(!dialog.open||!host.isConnected){stop();return}
      if(n===100){show(n);stop();return}
      show(n);
      animation=requestAnimationFrame(step);
    };
    step();
  };
  slider.oninput=()=>{stop();show(+slider.value)};
  for(const btn of phases)btn.onclick=()=>{stop();show(+btn.dataset.snap)};

  function listen(buttons){
    stop();
    const ctx=studio.open(),out=guide.outputNode(.67);
    const start=ctx.currentTime+.012;
    const hits=buttons.map((btn,i)=>{
      const time=start+i*.94;
      const source=playDjembe(ctx,out,time,btn.dataset.listen);
      return {btn,time,source,end:time+source.buffer.duration};
    });
    track={out,hits};
    studio.idleLater();
    const highlight=()=>{
      if(!dialog.open||!host.isConnected||studio.ctx!==ctx){stop();return}
      const now=band.clock.heardTime();
      if(now>=hits.at(-1).end){stop();return}
      for(const {btn,time,end} of hits)btn.classList.toggle('sounding',now>=time&&now<end);
      animation=requestAnimationFrame(highlight);
    };
    highlight();
  }
  buttons.forEach(btn=>btn.onclick=()=>listen([btn]));
  host.querySelector('#compare-sound').onclick=()=>listen(buttons);
  const onOtherControl=e=>{if(!host.contains(e.target))stop()};
  dialog.addEventListener('click',onOtherControl,true);
  dialog.addEventListener('close',()=>{
    dialog.removeEventListener('click',onOtherControl,true);
    stop();
  },{once:true});
  motionLabel();
  show(60);
}
