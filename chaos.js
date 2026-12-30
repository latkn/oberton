'use strict';
const defaultChaos=55;
function paintChaos(){
  const active=!!studio.chaos;
  const title=active?'Вернуть обычное движение':'Добавить случайное движение всем слоям';
  $('#chaos').title=title+' · B';
  $('#chaos').setAttribute('aria-pressed',active);
  $('#chaos').setAttribute('aria-label','Хаос. '+title);
  if(!dialog.open||!$('#chaos-panel'))return;
  range($('#chaos-amount'),scene.chaos,$('#chaos-out'));
  $('#try-chaos').textContent=active?'Выключить хаос':'Включить хаос';
  $('#try-chaos').setAttribute('aria-pressed',active);
  for(const button of $$('#chaos-levels button')){
    button.setAttribute('aria-pressed',+button.dataset.amount===scene.chaos);
  }
}
function toggleChaos(){
  const warning=dialog.open&&$('#chaos-warning');
  if(warning)warning.textContent='';
  if(studio.chaos)studio.setChaos(0);
  else{
    if(!scene.layers.some(l=>l.on)){
      const message='Включи хотя бы один слой на круге';
      if(warning)warning.textContent=message;
      else notify(message);
      return;
    }
    if(!studio.active)togglePlay();
    if(!studio.active)return;
    studio.setChaos(scene.chaos);
  }
  paintChaos();
  $('#key-status').textContent=studio.chaos?'Хаос включён':'Хаос выключен';
}
function chaosPanel(){
  modal('Хаос','<div id="chaos-panel">'+
    '<p>Все звуки на круге начинают двигаться. Каждый сам меняет скорость и направление. Ритм и мелодия остаются в центре.</p>'+
    '<div class="field"><label for="chaos-amount">Сила движения</label><output id="chaos-out" for="chaos-amount"></output></div>'+
    '<input type="range" min="1" max="100" id="chaos-amount">'+
    '<div class="segmented" id="chaos-levels" role="group" aria-label="Сила движения">'+
      '<button data-amount="20">Мягко</button><button data-amount="55">Живо</button><button data-amount="90">Бурно</button></div>'+
    '<p>Нажимай <kbd>B</kbd> (русская <kbd>И</kbd>), чтобы включить или плавно убрать хаос. Неподвижные слои замрут на новом месте.</p>'+
    '<div id="chaos-warning" role="alert"></div><div class="actions">'+
    '<button id="try-chaos" class="action"></button><button class="action primary" id="chaos-done">Готово</button></div></div>');
  const strength=value=>{
    scene.chaos=+value;
    if(studio.chaos)studio.setChaos(scene.chaos);
    paintChaos();changed();
  };
  $('#chaos-amount').oninput=e=>strength(e.target.value);
  for(const button of $$('#chaos-levels button'))button.onclick=()=>strength(button.dataset.amount);
  $('#try-chaos').onclick=toggleChaos;
  $('#chaos-done').onclick=()=>dialog.close();
  paintChaos();
}
