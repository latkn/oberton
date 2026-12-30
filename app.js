'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const glyphs={
  eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  overhead:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM12 1V5M12 19v4M1 12h4m14 0h4',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  forward:'M4 12h16m-6-6 6 6-6 6',
  repeat:'M16 2l4 4-4 4M20 6H8a5 5 0 0 0-5 5m5 11-4-4 4-4M4 18h12a5 5 0 0 0 5-5',
  guide:'M2 12h5m10 0h5M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0M12 3v2m0 14v2M11.5 12h1',
  shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2.4 0 4-2.1 5.3-4.1m3.3-4.1C15 7.6 16.4 6 18 6h3m-3-3 3 3-3 3',
  keys:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M5.5 9h.4m3.7 0h.4m4 0h.4m3.7 0h.4M5.5 12h.4m3.7 0h.4m4 0h.4m3.7 0h.4M8 15.4h8',
  whirl:'M21 7a10 10 0 1 0 1 6c0-5.3-3.5-9-8.5-9S5 7.4 5 12a7 7 0 0 0 14 0c0-3.2-2.4-5.4-5.5-5.4S8 8.8 8 12a4 4 0 0 0 8 0 2.5 2.5 0 0 0-5 0',
  mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6',
  tune:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0M18 17a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0',
  tube:'M3 14Q10 13 19 2l3 3Q13 11 11 22zM7 13l5 4M10 11l4 3M17 5l2 2M2 14l9 9',
  harp:'M21 7L11 6a7 7 0 1 0 0 12l10-1M21 10L10 9q-5 3 0 6l11-1M8 12h13l1-2',
  crystal:'M8 2h8l5 7-9 13L3 9zM3 9h18M12 2L8 9l4 13 4-13z',
  layers:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  save:'M5 3h12l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5q0-2 2-2M7 3v6h9V3M7 21v-8h10v8M13 5v2',
  down:'M5 9l7 7 7-7',
  phones:'M3 15v-3a9 9 0 0 1 18 0v3M3 14q0-2 2-2h1q2 0 2 2v5q0 2-2 2H5q-2 0-2-2zM21 14q0-2-2-2h-1q-2 0-2 2v5q0 2 2 2h1q2 0 2-2z',
  speakers:'M2 5h8v14H2zM14 5h8v14h-8zM6 9v.1M18 9v.1M8 14a2 2 0 1 0-4 0 2 2 0 0 0 4 0M20 14a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
  question:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.3 9a2.8 2.8 0 1 1 4.2 2.4Q12 12 12 14m0 3v.15',
  undo:'M3 5v6h6M3 11A9 9 0 1 1 5 18',
  drag:'M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3M19 9l3 3-3 3M9 19l3 3 3-3',
  drum:'M4 5c0-4 16-4 16 0s-16 4-16 0M4 5c0 5 1 7 5 9M20 5c0 5-1 7-5 9M9 14q3 1 6 0M9 14q0 4-3 6c1 2.3 11 2.3 12 0q-3-2-3-6M5 9l2-1.6 2 6 1-5.3 2 6.3 2-6.3 1 5.3 2-6L19 9M8.2 17.5q3.8 1.5 7.6 0M4 8q8 4 16 0',
  ccw:'M3 5v6h6M3 11a9 9 0 1 1 3 8',
  cw:'M21 5v6h-6M21 11a9 9 0 1 0-3 8',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5L5 19',
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M18.5 5a10 10 0 0 1 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6M22 9l-6 6',
  play:'M6 4Q6 1.6 8.2 3L21 11Q22.5 12 21 13L8.2 21Q6 22.4 6 20Z',
  stop:'M5 6q0-1 1-1h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1Z',
  chant:'M2 11v2M5.3 8v8M8.6 4v16M12 7v10M15.4 2v20M18.7 6v12M22 10v4',
  tanpura:'M10 12l7-9 3 2-8 9c2.8 4-2.6 10-7 6-4-3.5.5-9 5-8zM8 17L19 4M6.5 15.5l3 3M18 3l1-1M19 7l2 1m-6-3-2-1',
  shruti:'M2.5 7l16-3 3 3v11l-16 3-3-3zM5.5 21V10l16-3M5.5 10l-3-3M9 12v5m3-5.5v5m3-5.5v5m3-5.5v5',
  flute:'M2.5 18L18 2.5 21.5 6 6 21.5zM5 16l3 3M16 5l3 3M10 14l.2-.2M12.5 11.5l.2-.2M15 9l.2-.2',
  wind:'M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
  fire:'M12 22c5 0 8-3.6 8-8 0-3-2-5.7-4-7q0 3-2 4c1-5-2-8-5-10q1 5-2 8C1 15 5 22 12 22ZM11 21q-4-2 1-8 5 6 1 8',
  bowl:'M2 10h20q-1 9-10 9T2 10M8 21h8M5 5l11 3M5 5l-2-.5M6 8l.5-4',
  gong:'M2 3h20M4 3v18m16-18v18M2 21h4m12 0h4M9 4v3m6-3v3M18 13a6 6 0 1 0-12 0 6 6 0 1 0 12 0M14 13a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
  bells:'M12 2L3 7h18zM5 10v6m3.5-6v8M12 10v12M15.5 10v8M19 10v5M10.5 20l1.5 2 1.5-2',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
};
function icon(name){
  const solid=['play','stop'].includes(name);
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='drum'?.77:solid?0:1.6)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
}
$$('i[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const defs=[
  ['Горловое пение','chant','#f4bd7a','Низкий','Обертонный'],
  ['Танпура','tanpura','#ab9bea','Мягкий','Звенящий'],
  ['Шрути-бокс','shruti','#e99583','Бархатный','Яркий'],
  ['Флейта','flute','#8bc2df','Тёплый','Светлый'],
  ['Ветер','wind','#78cbb9','Тихий шелест','Свист'],
  ['Костёр','fire','#e49865','Угли','Треск'],
  ['Диджериду','tube','#d1b875','Гул','Дыхание'],
  ['Варган','harp','#c7d68d','Мягкий','Металлический'],
  ['Кристаллы','crystal','#dea2c8','Матовые','Звонкие']
];
const makeScene=(name,key,space,levels,turns,tones,rhythm={},parts={})=>({
  name,key,space,rhythm:{...baseRhythm,...rhythm},whirl:{...defaultWhirl},chaos:defaultChaos,layers:defs.map((_,i)=>({
    on:levels[i]>0,level:levels[i]||36,tone:tones[i]??52,
    style:parts[i]?.[0]??'flow',depth:100,
    angle:parts[i]?.[1]??[.865,.176,.32,.615,.39,.66,.055,.78,.51][i],
    dir:Math.sign(turns[i]??0),seconds:Math.abs(turns[i])||24
  }))
});
const presets=[
  makeScene('Ночной ритуал',0,48,[69,43,0,0,24,19],[24,-48,0,26,60,0],[64,59,42,45,38,53]),
  makeScene('Мистический круг',0,71,[54,13,0,0,0,0,69,49],[],[81,42,52,52,52,52,70,62],{form:'circle'},{
    0:['pulse',.018],1:['flow',.92],6:['pulse',.98],7:['answer',.07]
  }),
  makeScene('Пульс горлового пения',0,65,[82],[],[61],{},{0:['pulse',0]}),
  makeScene('Перекличка',3,38,[0,0,0,0,0,0,77,85],[],[62,52,52,52,52,52,70,62],{form:'duet'},{
    6:['pulse',.972],7:['answer',.04]
  }),
  makeScene('Дыхание диджериду',3,39,[0,0,0,0,0,0,93],[],[60,52,52,52,52,52,70],{},{6:['pulse',0]}),
  makeScene('Первый ритм',0,23,[0,25,0,0,0,0,0,0,0],[0,0], [55,42],{enabled:true,level:76,accent:true}),
  makeScene('Круг семян',0,56,[0,10],[0,-55],[0,36],{enabled:true,pattern:'seeds',bpm:80,level:28,melody:'kalimba',melodyLevel:70}),
  makeScene('Лунный хэндпан',5,60,[0,10],[0,62],[0,32],{enabled:true,pattern:'seeds',bpm:72,level:26,melody:'handpan',melodyLevel:70}),
  makeScene('Пульс земли',-3,36,[28,0,0,0,15,0,48,32,0],[38,0,0,0,60,0,-55,0],[58,0,0,0,35,0,67,48],{enabled:true,pattern:'earth',bpm:92}),
  makeScene('Звёздный дождь',2,57,[0,21,0,22,18,0,0,0,50],[0,-50,0,38,-62,0,0,0,21],[0,46,0,57,38,0,0,0,68],{enabled:true,pattern:'seeds',bpm:72}),
  makeScene('Варган у костра',-2,34,[0,0,22,0,0,35,0,58],[0,0,0,0,0,0,0,-31],[0,0,34,0,0,41,0,71],{enabled:true,pattern:'walk',bpm:88}),
  makeScene('Индийский рассвет',-2,33,[0,68,31,34,10,0],[0,0,0,-38,65,0],[45,78,27,64,28,30]),
  makeScene('Голоса в пещере',-5,83,[77,0,16,0,27,0],[17,0,-65,0,-40,0],[79,55,26,36,55,52]),
  makeScene('У огня',-3,26,[0,25,0,21,32,61],[0,0,0,56,72,0],[50,29,60,42,23,70]),
  makeScene('Только танпура',0,28,[0,78,0,0,0,0],[0,0,0,0,0,0],[62,72,51,48,30,51]),
  makeScene('Чистый лист',0,30,[0,0,0,0,0,0],[0,0,0,0,0,0],[60,60,55,50,45,48])
];
const clone=value=>JSON.parse(JSON.stringify(value));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const between=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
function valid(scene){
  return scene&&typeof scene.name==='string'&&scene.name.trim().length>0&&scene.name.length<=40
    &&Number.isInteger(scene.key)&&between(scene.key,-7,5)&&between(scene.space,0,100)
    &&Array.isArray(scene.layers)&&[6,defs.length].includes(scene.layers.length)
    &&scene.layers.every(l=>l&&typeof l.on==='boolean'&&between(l.level,0,100)&&between(l.tone,0,100)
      &&between(l.angle,0,1)&&[-1,0,1].includes(l.dir)&&between(l.seconds,5,90));
}
// Six-layer files and local settings from the first release remain playable.
function upgrade(original){
  const next=clone(original);
  if(next.layers.length===6)next.layers.push(...clone(presets[0].layers.slice(6)));
  for(const l of next.layers){
    if(typeof l.style!=='string'||!Object.hasOwn(playingStyles,l.style))l.style='flow';
    if(!Number.isInteger(l.depth)||!between(l.depth,0,100))l.depth=100;
  }
  next.rhythm=normalizeRhythm(next.rhythm);
  next.whirl=normalizeWhirl(next.whirl);
  if(!Number.isInteger(next.chaos)||!between(next.chaos,1,100))next.chaos=defaultChaos;
  return next;
}
const studio=new Studio(),storageKey='oberton-1';
const micPrefs={sensitivity:50,depth:72,answer:false};
let saved=[],scene=clone(presets[0]),selected=0,dirty=false,volume=42,beforeMute=42,orbit,toastTimer,saveTimer;
function notify(msg){
  clearTimeout(toastTimer);$('#notice').textContent=msg;
  toastTimer=setTimeout(()=>$('#notice').textContent='',3400);
}
try{
  const memo=JSON.parse(localStorage.getItem(storageKey)||'{}');
  if(Array.isArray(memo.saved))saved=memo.saved.filter(valid).map(upgrade);
  for(const key of ['sensitivity','depth'])if(between(memo.micPrefs?.[key],0,100))micPrefs[key]=memo.micPrefs[key];
  micPrefs.answer=memo.micPrefs?.answer===true;
  if(Object.hasOwn(channels,memo.mode))studio.mode=memo.mode;
  if(valid(memo.scene)){scene=upgrade(memo.scene);dirty=!!memo.dirty}
  if(Number.isInteger(memo.selected)&&between(memo.selected,0,defs.length-1))selected=memo.selected;
  if(between(memo.volume,0,100))volume=memo.volume;
}catch{}
function persist(){
  clearTimeout(saveTimer);
  try{
    localStorage.setItem(storageKey,JSON.stringify({saved,scene,dirty,selected,volume,mode:studio.mode,micPrefs}));
    return true;
  }catch{return false}
}
function changed(){
  dirty=true;$('#scenes').classList.add('dirty');
  clearTimeout(saveTimer);saveTimer=setTimeout(persist,170);
}
function range(el,value,out,suffix='%'){
  el.value=value;
  el.style.setProperty('--value',100*(value-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
  if(out)out.textContent=value+suffix;
}
const tracks=[],buttons=[];
defs.forEach(([name,symbol,color],i)=>{
  const el=document.createElement('div');
  el.className='track';
  el.style.setProperty('--accent',color);
  el.innerHTML='<div class="row"><button class="layer-select" aria-keyshortcuts="'+(i+1)+'">'+
    '<kbd class="layer-key" data-key="Digit'+(i+1)+'">'+(i+1)+'</kbd><i>'+icon(symbol)+'</i><span>'+name+'</span></button>'+
    '<button class="switch" role="switch" aria-label="'+name+'"></button></div>'+
    '<div class="fader"><input type="range" min="0" max="100" aria-label="'+name+', громкость"><output></output></div>';
  const main=el.querySelector('.layer-select'),toggle=el.querySelector('.switch'),slider=el.querySelector('input'),out=el.querySelector('output');
  toggle.setAttribute('aria-keyshortcuts','Shift+'+(i+1));
  main.onclick=()=>{
    select(i);
    if(innerWidth<=740)$('#editor').scrollIntoView({block:'start',behavior:'instant'});
  };
  toggle.onclick=()=>toggleLayer(i);
  slider.oninput=()=>{
    const l=scene.layers[i];l.level=+slider.value;
    if(l.level>0)l.on=true;
    select(i);studio.apply(i,l,scene.key);changed();
  };
  $('#tracks').append(el);
  tracks.push({el,main,toggle,slider,out});
  const btn=document.createElement('button');
  btn.className='source';btn.title=name;btn.setAttribute('aria-label',name);
  btn.style.setProperty('--accent',color);btn.innerHTML='<i>'+icon(symbol)+'</i>';
  $('#sources').append(btn);buttons.push(btn);
});
function paint(){
  $('#scene').textContent=scene.name;$('#scenes').classList.toggle('dirty',dirty);
  tracks.forEach(({el,main,toggle,slider,out},i)=>{
    const l=scene.layers[i],active=selected===i;
    el.classList.toggle('selected',active);el.classList.toggle('off',!l.on);
    main.setAttribute('aria-pressed',active);main.title='Выбрать · '+(i+1)+' · '+defs[i][0]+' · '+playingStyles[l.style];
    el.classList.toggle('phrased',l.style!=='flow'&&l.depth>0);
    toggle.setAttribute('aria-checked',l.on);toggle.title=(l.on?'Выключить':'Включить')+' · Shift + '+(i+1);
    range(slider,l.level,out);
    buttons[i].setAttribute('aria-pressed',active);
  });
  const l=scene.layers[selected],[name,symbol,color,left,right]=defs[selected];
  $('.instrument').style.setProperty('--accent',color);
  $('#current').innerHTML='<i>'+icon(symbol)+'</i>'+name+'<kbd class="layer-key">'+(selected+1)+'</kbd>';
  $('#layer-power span').textContent=l.on?'Выключить':'Включить';
  $('#layer-power').setAttribute('aria-label',(l.on?'Выключить ':'Включить ')+name);
  $('#level-readout').textContent=l.level+'%';
  paintCharacter();
  $('#softer').disabled=l.level<=0;
  $('#louder').disabled=l.level>=100;
  $('#qualities').innerHTML='<span>'+left+'</span><span>'+right+'</span>';
  range($('#tone'),l.tone,$('#toneOut'));
  range($('#period'),l.seconds,$('#periodOut'),' с');
  $('#period').disabled=!l.dir;
  $$('#motion button').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.dir)===l.dir));
  range($('#space'),scene.space,$('#spaceOut'));
  $('#note').textContent=['Ре','Ми♭','Ми','Фа','Фа♯','Соль','Ля♭','Ля','Си♭','Си','До','До♯','Ре'][scene.key+7];
  $('#note').title=tonic(scene.key).toFixed(1)+' Гц';
  $('#lower').disabled=scene.key<=-7;$('#higher').disabled=scene.key>=5;
  orbit?.layout();
  paintWhirl();
  paintChaos();
  if(orbit)band.paint();
}
function select(i){selected=i;paint()}
// Prepare a muted layer at the desired level without bringing it into the mix.
function stepLevel(delta){
  const l=scene.layers[selected];
  const next=clamp(l.level+delta,0,100);
  if(next===l.level)return;
  l.level=next;
  if(l.on)studio.apply(selected,l,scene.key);
  paint();changed();
}
$('#layer-power').onclick=()=>toggleLayer(selected);
$('#softer').onclick=()=>stepLevel(-5);
$('#louder').onclick=()=>stepLevel(5);
function toggleLayer(i){
  const l=scene.layers[i];
  l.angle=studio.position(i,l);l.on=!l.on;
  if(l.on&&!l.level)l.level=36;
  select(i);studio.apply(i,l,scene.key);changed();
}
function place(prop,value){
  const l=scene.layers[selected];
  l.angle=studio.position(selected,l);l[prop]=value;
  studio.place(selected,l);paint();changed();
}
$('#tone').oninput=e=>{
  const l=scene.layers[selected];
  l.tone=+e.target.value;
  studio.apply(selected,l,scene.key);
  range(e.target,l.tone,$('#toneOut'));changed();
};
$('#period').oninput=e=>place('seconds',+e.target.value);
$$('#motion button').forEach(btn=>btn.onclick=()=>place('dir',+btn.dataset.dir));
$('#space').oninput=e=>{
  scene.space=+e.target.value;studio.setSpace(scene.space/100);
  range(e.target,scene.space,$('#spaceOut'));changed();
};
function transpose(delta){
  scene.key=clamp(scene.key+delta,-7,5);
  scene.layers.forEach((l,i)=>{
    l.angle=studio.position(i,l);
    studio.apply(i,l,scene.key);
  });
  paint();changed();
}
$('#lower').onclick=()=>transpose(-1);$('#higher').onclick=()=>transpose(1);
function master(v){
  volume=v;
  if(v>0)beforeMute=v;
  range($('#volume'),v,$('#volumeOut'));
  $('#mute').innerHTML='<i>'+icon(v?'volume':'muted')+'</i>';
  $('#mute').title=v?'Выключить звук':'Вернуть звук';
  $('#mute').setAttribute('aria-label',$('#mute').title);
  studio.setVolume(v/100);
}
$('#mute').onclick=()=>{master(volume?0:beforeMute);persist()};
$('#volume').oninput=e=>master(+e.target.value);
$('#volume').onchange=persist;
function transport(){
  const running=studio.active;
  $('#status').textContent=running?'Стоп':'Играть';
  for(const button of [$('#play'),$('#focus-play')]){
    button.setAttribute('aria-label',running?'Стоп':'Играть');
    button.innerHTML='<i>'+icon(running?'stop':'play')+'</i>';
  }
  if(!running)$('#clock').textContent='00:00';
  paintWhirl();
  paintChaos();
  guide?.sync();
}
function togglePlay(restartLesson=false){
  try{
    // Buttons also pass a click event. Only an explicit true means replay.
    const replay=restartLesson===true&&guide.open;
    if(studio.active&&!replay){
      studio.stop();orbit.layout();
    }else{
      studio.start(guide.playScene,replay?{...guide.playRhythm,preview:true}:guide.open?guide.playRhythm:null);
      if(!volume)notify('Общая громкость на нуле');
      else if(replay&&guide.level===0)notify('Громкость образца на нуле');
      else if(!guide.open){
        if(!guide.jam?.enabled&&!band.get().enabled&&!scene.layers.some(l=>l.on&&l.level))notify('Включи слой звука или ритм');
      }
    }
  }catch(error){studio.stop();notify('Не удалось запустить звук. Попробуй Chrome или Edge.');console.error(error)}
  transport();
}
$('#play').onclick=togglePlay;
setInterval(()=>{
  if(!studio.active)return;
  const remaining=studio.ensemble.zero-band.clock.heardTime();
  if(remaining>0&&studio.ensemble.lead&&!guide.open){
    $('#clock').textContent='До старта '+Math.min(4,Math.ceil(remaining*4/studio.ensemble.lead));
    return;
  }
  const seconds=Math.max(0,Math.floor(studio.time-studio.started));
  $('#clock').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
},350);
const pads=$$('.pads [data-hit]');
function hit(i){
  studio.strike(scene.key,i);
  orbit.pulses.push(performance.now());
  const el=pads[i];el.classList.add('struck');
  clearTimeout(el.off);el.off=setTimeout(()=>el.classList.remove('struck'),285);
}
pads.forEach((el,i)=>{
  el.onpointerdown=e=>{if(e.button===0)hit(i)};
  el.onclick=e=>{if(e.detail===0)hit(i)};
});
const dialog=$('#dialog'),content=$('#content');
function modal(title,html){
  $('#modalTitle').textContent=title;
  content.innerHTML=html;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
function loadScene(next,modified=false){
  if(guide?.jam){guide.clearJam();guide.view();guide.save()}
  studio.setChaos(0);
  scene=upgrade(next);dirty=modified;
  if(studio.active){
    if(studio.time<studio.started)studio.started=studio.time;
    studio.ensemble=new Ensemble(studio.ctx,scene.rhythm);
  }
  studio.setSpace(scene.space/100);
  scene.layers.forEach((l,i)=>{
    const exists=studio.layers[i]&&studio.active;
    studio.apply(i,l,scene.key);
    if(exists&&studio.active&&l.on)studio.place(i,l);
  });
  if(studio.active)studio.ensemble.launch();
  band.reload();
  select(Math.max(0,scene.layers.findIndex(l=>l.on)));persist();dialog.close();
}
function ask(title,text,action,callback){
  modal(title,'<p></p><div class="actions"><button class="quiet" id="cancel">Отмена</button><button class="action primary" id="yes"></button></div>');
  $('#content p').textContent=text;$('#yes').textContent=action;
  $('#yes').onclick=callback;$('#cancel').onclick=()=>dialog.close();
}
function currentOriginal(){
  return [...presets,...saved].find(item=>item.name===scene.name)||presets[0];
}
$('#reset').onclick=()=>{
  const original=currentOriginal();
  if(dirty)ask('Вернуть настройки?','Несохранённые изменения в текущей атмосфере пропадут.','Вернуть',()=>loadScene(original));
  else {loadScene(original);notify('Исходные настройки восстановлены')}
};
function showScenes(){
  modal('Атмосферы','');
  function group(title,items,own){
    if(!items.length)return;
    const h=document.createElement('h3');h.textContent=title;content.append(h);
    items.forEach(item=>{
      const line=document.createElement('div');line.className='choice-line';
      const btn=document.createElement('button');btn.className='choice'+(scene.name===item.name?' selected':'');
      const span=document.createElement('span');span.textContent=item.name;
      const small=document.createElement('small');
      const parts=item.layers.map((l,i)=>l.on?defs[i][0]:'');
      if(item.rhythm.enabled)parts.unshift(rhythms[item.rhythm.pattern][0],melodies[item.rhythm.melody]?.name);
      if(hasPulse(item))parts.push(item.rhythm.bpm+' уд/мин');
      small.textContent=parts.filter(Boolean).join(' · ')||'Все слои выключены';
      span.append(small);btn.append(span);line.append(btn);
      btn.onclick=()=>{
        if(dirty)ask('Сменить атмосферу?','Изменения в «'+scene.name+'» ещё не сохранены.','Сменить',()=>loadScene(item));
        else loadScene(item);
      };
      if(own){
        const del=document.createElement('button');
        del.className='quiet square';del.innerHTML=icon('trash');del.setAttribute('aria-label','Удалить '+item.name);
        del.onclick=()=>ask('Удалить атмосферу?','«'+item.name+'» исчезнет из твоих атмосфер.','Удалить',()=>{
          saved=saved.filter(s=>s!==item);
          if(scene.name===item.name)changed();
          persist();showScenes();
        });
        line.append(del);
      }
      content.append(line);
    });
  }
  group('Мои',saved,true);group('Готовые',presets,false);
  const actions=document.createElement('div');actions.className='actions';
  actions.innerHTML='<input type="file" id="import" accept=".json,application/json" hidden><button class="action" id="chooseFile">Открыть файл</button>';
  content.append(actions);
  $('#chooseFile').onclick=()=>$('#import').click();
  $('#import').onchange=async e=>{
    try{
      const file=e.target.files[0];if(!file)return;
      if(file.size>30000)throw Error();
      const next=JSON.parse(await file.text());
      if(!valid(next))throw Error();
      if(dirty)ask('Открыть файл?','Несохранённые изменения будут заменены настройками из файла.','Открыть',()=>loadScene(next,true));
      else loadScene(next,true);
    }catch{dialog.close();notify('Не удалось прочитать файл атмосферы')}
  };
}
$('#scenes').onclick=showScenes;
function saveScene(){
  modal('Сохранить атмосферу','<form id="form"><label for="name">Название</label><input id="name" type="text" maxlength="40" required autocomplete="off">'+
    '<p class="text">Атмосфера останется в этом браузере. Для переноса на другое устройство скачай файл с настройками.</p>'+
    '<div id="warning" class="error" role="alert"></div><div class="actions"><button class="action" type="button" id="export">Скачать файл</button><button class="action primary">Сохранить</button></div></form>');
  const input=$('#name');
  input.value=presets.some(p=>p.name===scene.name)?'Моя атмосфера '+(saved.length+1):scene.name;
  input.focus();input.select();
  const copy=()=>({...clone(guide.playScene),name:input.value.trim()||scene.name});
  $('#export').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(copy(),null,2)],{type:'application/json'}));
    a.download=copy().name.replace(/[^а-яёa-z0-9 _.()-]/gi,'_')+'.json';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  $('#form').onsubmit=e=>{
    e.preventDefault();
    const next=copy();
    if(!input.value.trim()||presets.some(p=>p.name===next.name)){
      $('#warning').textContent='Выбери другое название.';input.focus();return;
    }
    function commit(){
      saved=[next,...saved.filter(p=>p.name!==next.name)];
      scene.name=next.name;
      if(guide.jam)scene.rhythm=clone(next.rhythm);
      dirty=false;paint();
      const ok=persist();dialog.close();
      notify(ok?'Атмосфера сохранена':'Браузер блокирует сохранение. Скачай файл настроек.');
    }
    if(saved.some(p=>p.name===next.name))ask('Обновить атмосферу?','Новые настройки заменят прежние в «'+next.name+'».','Обновить',commit);
    else commit();
  };
}
$('#save').onclick=saveScene;
const modes={phones:'Наушники',stereo:'Стерео',quad:'4 колонки',surround:'4 из 6 каналов'};
function showOutput(){
  $('#routing span').textContent=modes[studio.mode];
  $('#routing i').innerHTML=icon(studio.mode==='phones'?'phones':'speakers');
}
studio.onFallback=()=>{
  showOutput();persist();
  notify('Браузер больше не видит нужные выходы. Выбраны наушники.');
};
showOutput();
function routing(){
  studio.open();studio.idleLater();
  const max=studio.max;
  modal('Вывод звука','<p>Доступно каналов в браузере — '+max+'. Проверь громкость перед тестом.</p>');
  const labels={phones:'Объёмный звук для наушников',stereo:'Одна колонка или стереопара',quad:'Выходы 1, 2, 3, 4',surround:'Выходы 1, 2, 5, 6 для системы 5.1'};
  for(const [id,name] of Object.entries(modes)){
    if(id==='surround'&&max<6)continue;
    const btn=document.createElement('button');
    btn.className='choice'+(id===studio.mode?' selected':'');
    btn.disabled=channels[id].at(-1)>=max;
    btn.innerHTML=icon(id==='phones'?'phones':'speakers')+'<span>'+name+'<small>'+labels[id]+'</small></span>';
    btn.querySelector('svg').setAttribute('width',23);
    btn.onclick=()=>{
      if(id===studio.mode)return;
      const resume=studio.active;
      try{
        studio.changeOutput(id);
        if(resume)studio.start(guide.playScene,guide.open?guide.playRhythm:null);
        transport();
        showOutput();persist();
        routing();
      }catch(err){
        studio.stop();studio.mode='phones';transport();dialog.close();
        showOutput();persist();
        notify('Устройство не приняло этот режим. Выбраны наушники.');
        console.error(err);
      }
    };
    content.append(btn);
  }
  const tests=document.createElement('div');tests.className='testbox';
  const names=channels[studio.mode].length===2?['Левый','Правый']:['Спереди слева','Спереди справа','Сзади слева','Сзади справа'];
  names.forEach((name,i)=>{
    const b=document.createElement('button');b.className='action';b.textContent=name;
    b.onclick=()=>studio.test(i);tests.append(b);
  });
  const title=document.createElement('h3');title.textContent='Проверить каналы';
  const info=document.createElement('p');
  info.textContent=max<4?'Для четырёх колонок выбери многоканальный выход в настройках системы и заново открой программу. Браузер должен видеть минимум четыре канала.':'В режиме четырёх колонок расставь их по углам комнаты и проверь каждую по отдельности. Место за джембе — в центре.';
  content.append(title,tests,info);
}
$('#routing').onclick=routing;
$('#help').onclick=()=>modal('Как играть',
  '<p><strong>Учиться.</strong> Выбери «Ровный шаг» и нажми «Пример». На первом уровне ведущая рука играет бас «бум», вторая — открытый тон «так». На третьем появится слап. Нажми «Техника», чтобы посмотреть движения рук.</p>'+
  '<p><strong>По шагам.</strong> Послушай пример в полном темпе. После четырёх щелчков играй вместе с джембе, сначала медленно, потом быстрее. Дальше начнутся «Перекличка», «Сам» и «Импровизация». Нажми P, чтобы повторять один шаг, и ещё раз, чтобы продолжить.</p>'+
  '<p>Клик по «Примеру», скорости или номеру шага сразу запускает его с начала. Скорость в верхнем ряду запускает игру вместе. Клавиши 1–5 выбирают шаг. Ползунок и клавиши − и + включают ручной темп.</p>'+
  '<p><strong>Образец.</strong> Нажми на название рядом с ползунком громкости. Послушай три удара по одному или нажми «Сыграть в ответ», чтобы повторять их в паузах. Можно выбрать сгенерированные звуки или синтезатор.</p>'+
  '<p><strong>Тон и слап.</strong> В «Технике» нажми «Замедленно» или двигай ползунок, чтобы сравнить движения кисти. Нажми «Сравнить звуки», затем попробуй упражнение «Два звука одной рукой».</p>'+
  '<p><strong>Замах и отскок.</strong> До старта нажми «Бум», «Так» или «Слап» над дорожкой, чтобы увидеть один удар медленно. Клавиша V переключает вид от первого лица и вид сверху прямо во время игры.</p>'+
  '<p><strong>На весь экран.</strong> Нажми F, чтобы смотреть на барабан издалека. Пробел запускает и останавливает урок. Нажми F ещё раз или Esc, чтобы вернуться к настройкам без остановки ритма.</p>'+
  '<p><strong>Руки.</strong> П означает правую, Л — левую. Прочерк означает паузу. Под дорожкой или с клавиатуры выбирай левую (A), обе (S) или правую (D). Меню «Ведущая» и клавиша H меняют руки местами во всём рисунке.</p>'+
  '<p><strong>Перекличка.</strong> Сначала звучит весь пример, затем столько же тактов играешь ты. В «Сам» образец молчит. В «Импровизации» придумай концовку на месте знаков вопроса. Включи микрофон для подсказок о времени ударов. Руки и место удара микрофон не определяет.</p>'+
  '<p>Кнопка <strong>Перейти в джем</strong> запускает полный рисунок в целевом темпе с аккомпанементом урока и выбранной атмосферой. Нажми на название упражнения, чтобы выключить или вернуть джембе. «Мой ритм» управляет дорожкой. Вкладка «Джем» открывает обычные настройки ансамбля.</p>'+
  '<p>Включай звуки переключателями. Нажми на название слоя, чтобы менять его тембр и движение. Перетащи значок на круге в нужную сторону или сдвинь его стрелками на клавиатуре.</p>'+
  '<p>В индийском рассвете звучат два инструмента. <strong>Танпура</strong> перебирает звенящие струны. <strong>Шрути-бокс</strong> держит тёплый аккорд.</p>'+
  '<p><strong>Ритм</strong> включает перкуссию. Начни с «Ровного шейкера» и играй на каждую цифру. Тихие щелчки между ними пока пропускай.</p>'+
  '<p><strong>Круг семян</strong> — атмосфера с калимбой. Послушай четыре такта и ответь на джембе в паузе в конце. Нажми на название ритма, чтобы сменить мелодию или настроить её громкость.</p>'+
  '<p><kbd>G</kbd> меняет режимы «Учиться» и «Джем». Для игры в тишине нажми <kbd>M</kbd>.</p>'+
  '<p><strong>Мистический круг</strong> — горловое пение, диджериду и варган играют в одном темпе без метронома. Выбери слой и открой «Характер игры». Клавиша <kbd>P</kbd> меняет рисунок, <kbd>T</kbd> задаёт общий темп. Перкуссию можно добавить отдельно клавишей <kbd>R</kbd>.</p>'+
  '<p><kbd>V</kbd> <strong>Вихрь</strong> разгоняет выбранный звук по кругу и плавно замедляет его. Нажми ещё раз для досрочного торможения. Стрелка у кнопки открывает выбор звуков, скорости и времени.</p>'+
  '<p><kbd>B</kbd> <strong>Хаос</strong> задаёт каждому звуку на круге своё случайное движение. Стрелка рядом с кнопкой открывает настройку силы. Нажми <kbd>B</kbd> ещё раз, чтобы вернуться к привычному движению.</p>'+
  '<p><strong>Микрофон</strong> подстраивает громкость, тембр и движение слоёв под джембе. Подожди пару секунд перед игрой. В настройках ритма выбери «За мной», если хочешь, чтобы перкуссия тоже подхватывала твой темп.</p>'+
  '<p><kbd>1</kbd> … <kbd>9</kbd> Выбрать слой<br><kbd>−</kbd> <kbd>+</kbd> Изменить громкость слоя<br><kbd>Enter</kbd> Включить или выключить слой<br><kbd>Пробел</kbd> Играть или остановить<br><kbd>K</kbd> Все клавиши</p>'+
  '<p>Клавиши работают и в русской раскладке. Удары можно играть отдельно, даже при остановленном фоне.</p>'+
  '<p>Сохрани любимое сочетание под своим названием. Точка после названия означает, что есть изменения. Чтобы перенести атмосферу, скачай файл и открой его через меню атмосфер.</p>');
master(volume);
studio.setSpace(scene.space/100);
paint();
orbit=new Orbit($('#map'),buttons,studio,()=>scene,select,changed);
const band=new Band(studio,()=>guide?.open?guide.rhythm:guide?.jam?.rhythm??scene.rhythm,micPrefs,()=>tonic(scene.key));
guide=new RhythmGuide();
guide.init();
$('#whirl').onclick=triggerWhirl;
$('#whirl-settings').onclick=whirlPanel;
$('#chaos').onclick=toggleChaos;
$('#chaos-settings').onclick=chaosPanel;
$('#character').onclick=characterPanel;
orbit.onFrame=()=>{if(previousSpin||activeWhirl())paintWhirl()};
window.addEventListener('pagehide',()=>{persist();studio.stop();transport()});
