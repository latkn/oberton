'use strict';

// The sound and the demonstrator use the very same accents, including
// the softer reply in the second half of Echo.
function strokeLevel(bar,i){
  return (i===0?1:i%2?.78:.90)*(bar.lesson?.id==='echo'&&i>=4?.74:1);
}
// Normalized strokes. Travel time comes from the current beat, with a
// shorter return when the same hand must play two notes in quick succession.
const gestures={
  B:{peak:.51,lift:.98,release:.46,bounce:.34,pitch:.16,bend:.06,reach:8},
  T:{peak:.54,lift:.81,release:.38,bounce:.30,pitch:.25,bend:.04,reach:6},
  S:{peak:.58,lift:.86,release:.35,bounce:.38,pitch:.39,bend:.64,reach:11}
};
const joints=['x','y','angle','height','tuck','spread','ready','depth','tilt','flex','roll','reach'];
// The same knuckles and fingertips are present throughout the stroke. Blend
// corresponding points so changing from a closed hand to a slap never swaps
// out the hand or makes the fingers jump.
function fingerShape(a,b){
  const coords=/-?\d+/g;
  const from=a.match(coords).map(Number),to=b.match(coords).map(Number);
  return t=>{
    if(t===0)return a;
    if(t===1)return b;
    let i=0;
    return a.replace(coords,()=>{const n=i++;return (from[n]+(to[n]-from[n])*t).toFixed(2)});
  };
}

// Player's view. The origin of each hand is the base of its four fingers.
// Mirror about the centre of the drum, not about the wrist.
class DrumHands {
  constructor(svg){
    this.thumb=fingerShape(
      'Q-29 66 -53 48 L-71 23 C-79 12 -69 4 -59 11 L-45 21 Q-36 28 -36 14',
      'Q-31 70 -42 52 L-53 -4 C-54 -17 -43 -21 -39 -9 L-37 0 Q-35 5 -35 7');
    this.fingers=fingerShape(
      `L-36 0 L-35 -51 C-35 -64 -20 -65 -19 -52 L-18 -9
       L-17 -61 C-17 -74 -1 -74 0 -61 L1 -10
       L2 -55 C3 -68 18 -67 18 -54 L18 -6
       L20 -39 C21 -50 34 -49 34 -38 L35 3`,
      `L-36 0 L-49 -43 C-52 -56 -38 -60 -33 -48 L-20 -7
       L-21 -58 C-21 -71 -5 -72 -4 -59 L0 -8
       L8 -52 C11 -65 26 -61 24 -49 L18 -3
       L36 -32 C42 -42 54 -35 49 -24 L35 6`);
    const tips=[[-29,-54],[-10,-63],[11,-58],[29,-42]];
    svg.innerHTML=`
      <defs>
        <linearGradient id="stage-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="126" y2="160">
          <stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <mask id="stage-mask" maskUnits="userSpaceOnUse" x="-270" y="-160" width="540" height="320">
          <path d="M-270 -160H270V160H-270Z" fill="url(#stage-fade)"/>
        </mask>
        <linearGradient id="wrist-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="145">
          <stop offset=".54" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <mask id="hand-mask" maskUnits="userSpaceOnUse" x="-100" y="-90" width="180" height="250">
          <path d="M-100 -90H80V160H-100Z" fill="url(#wrist-fade)"/>
        </mask>
        <linearGradient id="hand-light" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="-65" y2="82">
          <stop stop-color="white" stop-opacity=".34"/><stop offset=".6" stop-color="white" stop-opacity="0"/>
          <stop offset="1" stop-color="#221722" stop-opacity=".35"/>
        </linearGradient>
        <radialGradient id="palm-shadow">
          <stop stop-color="#100b0b" stop-opacity=".84"/><stop offset="1" stop-color="#100b0b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <g mask="url(#stage-mask)">
        ${['L','R'].map(side=>`
          <g data-palm="${side}" transform="scale(${side==='L'?-1:1} 1)">
            <ellipse rx="65" ry="76" fill="url(#palm-shadow)"/>
            <g class="wrist" stroke-linecap="round" stroke-linejoin="round" mask="url(#hand-mask)">
              <defs>
                <path id="shape-${side}"/>
                <clipPath id="inside-${side}"><use href="#shape-${side}"/></clipPath>
              </defs>
              <use href="#shape-${side}" fill="#241f22" stroke="#181518" stroke-width="6"/>
              <use href="#shape-${side}" fill="currentColor" class="palm-tint"/>
              <g class="contact" clip-path="url(#inside-${side})" fill="currentColor">
                <rect x="-60" y="-78" width="120" rx="14"/>
                <g>${tips.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>
                <path d="M-27 -54v45M-9 -63v51M9 -57v47M27 -41v34" stroke="currentColor" stroke-width="9"/>
              </g>
              <use href="#shape-${side}" fill="url(#hand-light)" stroke="currentColor" stroke-width="2.6"/>
              <path class="creases" d="M-18 -51V-7M1 -55V-8M19 -39V-4" fill="none" stroke="#261e20" stroke-width="2"/>
              <path d="M-26 7Q-17 16 -18 36 M-9 5L-7 33 M10 7L6 35 M27 11L16 39"
                fill="none" stroke="#241c20" opacity=".24" stroke-width="2.4"/>
            </g>
          </g>`).join('')}
      </g>`;
    this.palms=[...svg.querySelectorAll('[data-palm]')].map(el=>{
      const side=el.dataset.palm;
      const find=selector=>el.querySelector(selector);
      return {side,el,wrist:find('.wrist'),outline:find('#shape-'+side),shade:find('ellipse'),
        contact:find('.contact'),pad:find('rect'),tips:find('.contact g'),tone:find('.contact path'),tint:find('.palm-tint'),
        creases:find('.creases')};
    });
    this.player=new PlayerView($('#player-hide'),$('#player-hands'));
    this.clear();
  }
  camera(eye,visible){
    this.eye=eye;
    this.player.visible=visible;
    this.render(this.poses);
  }
  clear(){
    this.last={};
    this.show();
  }
  show(kind,hand){
    this.render(this.palms.map(palm=>palm.side===hand&&kind?this.hit(kind):this.rest()));
  }
  remember(event){
    const side=event.bar.hands[event.i];
    if(side)this.last[side]=event;
  }
  rest(){
    return {x:121,y:88,angle:-54,height:.19,tuck:.42,spread:.18,ready:0,light:0,color:'#b9b1aa',
      tilt:0,flex:.21,roll:-.05,depth:0,reach:0};
  }
  hit(kind){
    const bass=kind==='B',slap=kind==='S';
    return {x:bass?30:slap?104:116,y:bass?29:slap?72:85,angle:bass?-46:-55,height:0,
      tuck:bass?1:.22,spread:slap?.32:.05,ready:1,light:1,color:strokeColors[kind],kind,
      tilt:slap?.025:-.06,flex:slap?.42:.015,roll:0,depth:bass?1:slap?.07:0,reach:0};
  }
  // A hand rises through the first part of the beat, turns at the top
  // and accelerates down. It makes contact only at the audio timestamp.
  motion(now,prev,next,reduced){
    const pose=this.rest();
    const age=prev?now-prev.time:Infinity;
    if(reduced)return prev&&age<2*prev.dt?this.hit(prev.bar.line[prev.i]):pose;
    const gap=prev&&next?next.time-prev.time:Infinity;
    if(next){
      const lead=Math.min(4*next.dt,gap);
      const phase=clamp(1-(next.time-now)/lead,0,1);
      const hit=this.hit(next.bar.line[next.i]);
      const style=gestures[hit.kind];
      // Ease into the backswing, then accelerate towards the skin.
      const rise=Math.min(phase/style.peak,1);
      const ready=rise*rise*(3-2*rise);
      const fall=Math.max(0,(phase-style.peak)/(1-style.peak));
      const travel=ready*(1-fall*fall);
      const strength=strokeLevel(next.bar,next.i)*clamp(lead/.46,.72,1);
      const lift=style.lift*strength;
      const crest={...hit,x:115,y:91-lift*73,angle:-54+22*lift,
        depth:hit.depth*.24,height:lift,reach:style.reach*strength,
        tilt:hit.tilt+style.pitch*strength,flex:style.bend,roll:hit.kind==='S'?-.12:-.04};
      for(const k of joints)pose[k]+=(hit[k]-pose[k])*ready+(crest[k]-hit[k])*travel;
      // On a slap the loose fingertips trail the wrist on the way down.
      if(hit.kind==='S'){
        const lag=Math.sin(fall*Math.PI)*strength;
        pose.tilt+=.20*lag;
        pose.flex-=.17*lag;
        pose.roll-=.08*lag;
      }
      pose.color=`color-mix(in srgb,${hit.color} ${100*ready}%,${pose.color})`;
    }
    // A previous hit keeps its own rebound through rests and the other
    // hand's strokes. For fast repeats the rebound becomes the next lift.
    const style=prev&&gestures[prev.bar.line[prev.i]];
    const release=prev?Math.min(style.release,prev.dt*1.9,gap*.48):0;
    if(age<release){
      const hit=this.hit(prev.bar.line[prev.i]);
      // Make contact legible for a frame even on a slower display.
      const touch=Math.min(.032,release*.18);
      const t=clamp((age-touch)/(release-touch),0,1);
      const back=1-Math.pow(1-t,2);
      for(const k of joints){
        pose[k]=hit[k]+(pose[k]-hit[k])*back;
      }
      // A single damped arc goes to zero at both ends of the release.
      const spring=6.75*t*(1-t)*(1-t)*style.bounce*(.5+.5*strokeLevel(prev.bar,prev.i));
      pose.height+=spring;
      pose.y-=70*spring;
      pose.reach+=spring*style.reach;
      pose.tilt+=spring*(hit.kind==='S'?.62:.18);
      pose.flex+=spring*(hit.kind==='S'?.34:.08);
      pose.kind=hit.kind;
      pose.light=clamp((.62-t)/.43,0,1);
      pose.ripple=t;
      pose.color=`color-mix(in srgb,${hit.color} ${100*(1-t*t)}%,${pose.color})`;
    }
    return pose;
  }
  frame(now,next,reduced){
    this.render(this.palms.map(palm=>this.motion(now,this.last[palm.side],next[palm.side],reduced)));
  }
  single(now,event,from){
    const settle=clamp(-now/(4*event.dt),0,1)**6;
    this.render(this.palms.map(({side},i)=>{
      const stroke=event.bar.hands[0]===side?event:null;
      const pose=this.motion(now,now>=0?stroke:null,now<0?stroke:null,false);
      if(settle>0){
        for(const k of joints)pose[k]+=(from[i][k]-pose[k])*settle;
        pose.color=`color-mix(in srgb,${from[i].color} ${100*settle}%,${pose.color})`;
      }
      return pose;
    }));
  }
  render(poses){
    this.poses=poses;
    if(this.eye)this.player.draw(poses);
    else this.palms.forEach((palm,i)=>this.draw(palm,poses[i]));
  }
  draw(palm,pose){
    const {x,y,angle,height,tuck,spread,ready,light,color,kind}=pose;
    if(palm.resting&&!ready)return;
    palm.resting=!ready;
    palm.el.style.color=color;
    // Foreshorten at the wrist, with a cast shadow on the drumhead.
    palm.wrist.setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${1+.1*height} ${1-.19*height})`);
    palm.shade.setAttribute('transform',`translate(${x-height*17} ${y+height*43}) rotate(${angle})`);
    palm.shade.style.opacity=.86-height*.32;
    palm.tint.style.opacity=.14+.25*ready;
    palm.creases.style.opacity=.72*Math.max(0,1-spread*3);
    const d='M-24 151 L-24 89 '+this.thumb(tuck)+this.fingers(spread)+' C38 39 25 57 25 83 L28 151 Z';
    if(palm.path!==d){
      palm.outline.setAttribute('d',d);
      palm.path=d;
    }
    if(kind&&kind!==palm.kind){
      palm.pad.setAttribute('height',kind==='B'?148:0);
      palm.tone.style.display=kind==='T'?'':'none';
      palm.tips.style.display=kind==='S'?'':'none';
      palm.kind=kind;
    }
    palm.contact.style.opacity=light;
  }
}
