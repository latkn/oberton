'use strict';
const defaultWhirl={target:'selected',peak:1.2,rise:1.4,hold:1.2,fall:3.4};
const whirlFields=[
  ['peak','Скорость на пике',.5,2.5,' об/с'],
  ['rise','Разгон',.2,8,' с'],
  ['hold','На пике',0,8,' с'],
  ['fall','Замедление',.3,12,' с']
];
function normalizeWhirl(settings){
  const out={...defaultWhirl};
  if(!settings)return out;
  const target=settings.target;
  if(target==='all'||(Number.isInteger(target)&&defs[target]))out.target=target;
  for(const [key,,min,max] of whirlFields){
    if(between(settings[key],min,max))out[key]=Math.round(settings[key]*10)/10;
  }
  return out;
}
function whirlTargets(){
  const target=scene.whirl.target;
  if(target==='all')return scene.layers.map((_,i)=>i);
  return [target==='selected'?selected:target];
}
function activeWhirl(){
  const now=studio.time;
  return studio.layers.find(link=>link?.spin?.end>now)?.spin;
}
function triggerWhirl(){
  if(activeWhirl()){
    studio.layers.forEach((link,i)=>{
      if(link?.spin)studio.spinLayer(i,scene.whirl,true);
    });
  }else{
    const targets=whirlTargets().filter(i=>scene.layers[i].on&&scene.layers[i].level);
    const message=!volume?'Сначала верни общую громкость':
      scene.whirl.target==='all'?'Включи хотя бы один слой звука':
      'Сначала включи «'+defs[whirlTargets()[0]][0]+'» и подними громкость слоя';
    if(!targets.length||!volume){
      if(dialog.open&&$('#whirl-warning'))$('#whirl-warning').textContent=message;
      else notify(message);
      return;
    }
    if(!studio.active)togglePlay();
    if(!studio.active)return;
    for(const i of targets)studio.spinLayer(i,scene.whirl);
  }
  paintWhirl();
}
const secondsText=value=>value.toFixed(1).replace('.',',');
let previousSpin;
function paintWhirl(){
  const spin=activeWhirl();
  const pad=$('#whirl-pad'), button=$('#whirl');
  const panel=dialog.open&&$('#whirl-panel');
  if(spin!==previousSpin||!spin||panel){
    const target=scene.whirl.target==='all'?'Все включённые слои':defs[whirlTargets()[0]][0];
    const label=spin?'Плавно остановить вихрь':'Вихрь · '+target;
    const hint=label+' · V';
    if(button.title!==hint)button.title=hint;
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
    if(previousSpin!==spin){
      previousSpin=spin;
      button.setAttribute('aria-pressed',!!spin);
      pad.classList.toggle('running',!!spin);
      if(!spin){
        pad.style.removeProperty('--elapsed');
        $('#whirl span').textContent='Вихрь';
      }
    }
  }
  if(spin){
    const now=studio.time;
    const ratio=clamp((now-spin.start)/(spin.end-spin.start),0,1);
    pad.style.setProperty('--elapsed',ratio*100+'%');
    const text=secondsText(Math.max(0,spin.end-now))+' с';
    if($('#whirl span').textContent!==text)$('#whirl span').textContent=text;
  }
  if(panel){
    const demo=$('#try-whirl'),phase=$('#whirl-phase');
    const t=spin?studio.time-spin.start:0;
    const phaseText=spin?(t<spin.rise?'Разгон':t<spin.rise+spin.hold?'На пике':'Замедление'):'Длительность';
    if(phase.textContent!==phaseText)phase.textContent=phaseText;
    const label=spin?.brake?'Торможу…':spin?'Замедлить':'Попробовать';
    demo.disabled=!!spin?.brake;
    if(demo.textContent!==label)demo.textContent=label;
    const cursor=$('#whirl-cursor');
    const x=spin?100*t/(spin.end-spin.start):0;
    cursor.style.left=clamp(x,0,100)+'%';
    cursor.hidden=!spin||spin.brake||['rise','hold','fall'].some(k=>spin[k]!==scene.whirl[k]);
  }
}
function drawWhirl(){
  const {rise,hold,fall,peak}=scene.whirl,total=rise+hold+fall;
  const top=70-24*peak, x1=360*rise/total,x2=360*(rise+hold)/total;
  const d='M0 70L'+x1+' '+top+'H'+x2+'L360 70';
  $('#whirl-line').setAttribute('d',d);
  $('#whirl-area').setAttribute('d',d+'Z');
  $('#whirl-length').textContent=secondsText(total)+' с';
  $('#whirl-warning').textContent='';
  for(const [key,,,,suffix] of whirlFields){
    range($('#whirl-'+key),scene.whirl[key]);
    $('#out-'+key).textContent=secondsText(scene.whirl[key])+suffix;
  }
}
function whirlPanel(){
  modal('Вихрь','<div id="whirl-panel">'+
    '<label for="whirl-target">Что закрутить</label><select id="whirl-target"></select>'+
    '<div class="whirl-caption"><span id="whirl-phase"></span><span id="whirl-length"></span></div>'+
    '<div class="whirl-graph"><svg viewBox="0 0 360 70" preserveAspectRatio="none" aria-hidden="true">'+
    '<path id="whirl-area"/><path id="whirl-line"/></svg><b id="whirl-cursor" hidden></b></div>'+
    whirlFields.map(([key,label,min,max])=>'<div class="field"><label for="whirl-'+key+'">'+label+'</label>'+
      '<output id="out-'+key+'" for="whirl-'+key+'"></output></div>'+
      '<input type="range" min="'+min+'" max="'+max+'" step="0.1" id="whirl-'+key+'">').join('')+
    '<p>Звук сохраняет направление. Если он стоял на месте, закрутится по часовой стрелке. Изменения действуют со следующего запуска.</p>'+
    '<div id="whirl-warning" role="alert"></div>'+
    '<div class="actions"><button id="reset-whirl" class="quiet square" title="Вернуть исходные значения" aria-label="Вернуть исходные значения">'+icon('undo')+'</button>'+
    '<button id="try-whirl" class="action">Попробовать</button><button class="action primary" id="whirl-done">Готово</button></div></div>');
  const picker=$('#whirl-target');
  picker.add(new Option('Выбранный слой · '+defs[selected][0],'selected'));
  picker.add(new Option('Все включённые слои','all'));
  defs.forEach(([name],i)=>picker.add(new Option(name+(!scene.layers[i].on?' · выключен':''),i)));
  picker.value=scene.whirl.target;
  picker.onchange=()=>{
    scene.whirl.target=picker.selectedIndex<2?picker.value:+picker.value;
    drawWhirl();paintWhirl();changed();
  };
  for(const [key] of whirlFields){
    $('#whirl-'+key).oninput=e=>{
      scene.whirl[key]=+e.target.value;
      drawWhirl();changed();
    };
  }
  $('#reset-whirl').onclick=()=>{
    scene.whirl={...defaultWhirl};picker.value='selected';
    drawWhirl();paintWhirl();changed();
  };
  $('#try-whirl').onclick=triggerWhirl;
  $('#whirl-done').onclick=()=>dialog.close();
  drawWhirl();paintWhirl();
}
