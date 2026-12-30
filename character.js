'use strict';
const styleNotes={
  flow:'Свободное звучание без привязки к счёту',
  breath:'Мягкая волна на каждые четыре доли',
  pulse:'Повторяющийся рисунок внутри звука',
  answer:'Короткие ответы между сильными долями',
  trance:'Знакомый рисунок с вариациями во второй половине круга'
};
const lines={
  flow:'M0 13 Q13 5 25 11 T52 10 T80 12',
  breath:'M0 21 C9 21 9 2 20 2 S30 21 40 21 S50 2 60 2 S70 21 80 21',
  pulse:'M0 21 Q4 -8 12 13 L19 20 Q24 1 32 17 L39 21 Q44 -8 52 13 L59 20 Q64 1 72 17 L80 21',
  answer:'M0 21 H9 Q13 -6 22 17 L29 21 Q33 4 38 21 H49 Q53 -6 62 17 L69 21 Q73 4 80 21',
  trance:'M0 21 Q4 -7 10 16 Q15 4 20 20 Q26 -6 33 16 L40 21 Q45 -5 50 15 Q55 1 59 20 Q65 4 70 17 Q75 8 80 21'
};
const formNotes={
  steady:'Все включённые слои звучат с выбранной громкостью.',
  duet:'Диджериду вступает с третьего такта. Включи варган для переклички.',
  circle:'Варган вступает с третьего такта. Голос и диджериду по очереди выходят на первый план.'
};
function paintCharacter(){
  const l=scene.layers[selected];
  $('#character-name').textContent=playingStyles[l.style];
  $('#character').classList.toggle('grooving',l.style!=='flow'&&l.depth>0);
  if(!dialog.open||!$('#character-panel'))return;
  for(const btn of $$('#styles button'))btn.setAttribute('aria-pressed',btn.dataset.style===l.style);
  $('#depth').disabled=l.style==='flow';
  range($('#depth'),l.depth,$('#depth-out'));
  if(l.style==='flow')$('#depth-out').textContent='—';
  $('#arrangement').value=scene.rhythm.form;
  $('#arrange-note').textContent=formNotes[scene.rhythm.form];
  const hearing=studio.active&&l.on;
  $('#hear-style').textContent=hearing?'Выключить слой':'Послушать';
  $('#hear-style').setAttribute('aria-pressed',hearing);
}
function setCharacter(style){
  const l=scene.layers[selected];
  if(l.style===style)return;
  l.style=style;
  if(style!=='flow'&&!l.depth)l.depth=100;
  studio.apply(selected,l,scene.key);
  changed();paint();
}
function cycleStyle(){
  const styles=Object.keys(playingStyles);
  const id=styles[(styles.indexOf(scene.layers[selected].style)+1)%styles.length];
  setCharacter(id);
  const message=defs[selected][0]+' · '+playingStyles[id];
  if(!dialog.open)notify(message);
  $('#key-status').textContent=message;
}
function characterPanel(){
  const [name,symbol,color]=defs[selected],layer=scene.layers[selected];
  modal('Характер игры','<div id="character-panel">'+
    '<div class="part-title"><i>'+icon(symbol)+'</i>'+name+'<kbd>P</kbd></div>'+
    '<div id="styles" role="group" aria-label="Характер игры">'+
    Object.entries(playingStyles).map(([id,title])=>
      '<button data-style="'+id+'"><svg viewBox="0 0 80 24" aria-hidden="true"><path d="'+lines[id]+'"/></svg>'+
      '<span>'+title+'<small>'+styleNotes[id]+'</small></span></button>').join('')+'</div>'+
    '<div class="field"><label for="depth">Глубина пульсации</label><output id="depth-out" for="depth"></output></div>'+
    '<input type="range" min="0" max="100" id="depth">'+
    '<div class="field"><label for="arrangement">Развитие всей сцены</label></div>'+
    '<select id="arrangement"></select><p id="arrange-note"></p>'+
    '<div class="actions"><button id="hear-style" class="action"></button><button class="action primary" id="style-done">Готово</button></div></div>');
  $('#character-panel').style.setProperty('--accent',color);
  for(const [id,title] of Object.entries(arrangements))$('#arrangement').add(new Option(title,id));
  for(const btn of $$('#styles button'))btn.onclick=()=>setCharacter(btn.dataset.style);
  $('#depth').oninput=e=>{
    layer.depth=+e.target.value;
    studio.layers[selected]?.synth.depth(layer.depth);
    paint();changed();
  };
  $('#arrangement').onchange=e=>{
    scene.rhythm.form=e.target.value;
    if(studio.active){
      studio.ensemble.form=scene.rhythm.form;
      scene.layers.forEach((l,i)=>studio.apply(i,l,scene.key));
    }
    paint();changed();
  };
  $('#hear-style').onclick=()=>{
    if(studio.active&&layer.on)toggleLayer(selected);
    else{
      if(!layer.on)toggleLayer(selected);
      if(!studio.active)togglePlay();
    }
    paintCharacter();
  };
  $('#style-done').onclick=()=>dialog.close();
  paintCharacter();
}
