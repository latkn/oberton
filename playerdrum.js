'use strict';

// Static underpainting for the player's view. All radii are in the same
// coordinates as the hand rig. The playing surface ends at r = 136, z = 0.
function drawPlayerDrum(ctx,project){
  const tau=Math.PI*2;
  let seed=38127;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const point=(a,r,z)=>project(r*Math.sin(a),r*Math.cos(a),z);
  const gradient=(g,colors)=>{
    for(const [at,color] of colors)g.addColorStop(at,color);
    return g;
  };
  const crossLight=colors=>gradient(ctx.createLinearGradient(-151,0,151,0),colors);
  function curve(path,r,z,start=-Math.PI,end=Math.PI,move=true){
    const n=Math.ceil((end-start)*32);
    for(let i=0;i<=n;i++){
      const p=point(start+(end-start)*i/n,r,z);
      if(move&&i===0)path.moveTo(p.x,p.y);
      else path.lineTo(p.x,p.y);
    }
    return path;
  }
  function disc(r,z,fill){
    const path=curve(new Path2D(),r,z);
    path.closePath();
    ctx.fillStyle=fill;ctx.fill(path);
    return path;
  }
  function stroke(path,color,width){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
  }
  function line(points){
    const path=new Path2D();
    points.forEach(({x,y},i)=>i?path.lineTo(x,y):path.moveTo(x,y));
    return path;
  }
  // Lay narrow diagonal fibres over a round core. Using continuous lengths
  // between the knots keeps the twist visible where a cord changes direction.
  function cord(points,width,base,ridge){
    const path=line(points);
    stroke(path,'#160e10',width+1.25);
    stroke(path,base,width);
    const threads=new Path2D(),strand=new Path2D();
    let offset=0;
    for(let i=1;i<points.length;i++){
      const {x,y}=points[i-1],dx=points[i].x-x,dy=points[i].y-y;
      const len=Math.hypot(dx,dy);
      if(!len)continue;
      const u=dx/len,v=dy/len;
      for(;offset<len;offset+=width*.56){
        const px=x+u*offset,py=y+v*offset;
        threads.moveTo(px+width*(.31*v-.18*u),py-width*(.31*u+.18*v));
        threads.lineTo(px-width*(.32*v-.18*u),py+width*(.32*u+.18*v));
      }
      offset-=len;
      strand.moveTo(x-v*width*.26,y+u*width*.26);
      strand.lineTo(x+dx-v*width*.26,y+dy+u*width*.26);
    }
    stroke(threads,ridge,width*.19);
    stroke(strand,'#ffdea84f',width*.19);
  }

  ctx.save();
  ctx.lineCap=ctx.lineJoin='round';
  // Round, lathe-carved bowl, with the grain running towards the waist.
  const profile=[[135,-9],[136,-40],[133,-75],[125,-105],[113,-135],[99,-166],[85,-193],[74,-221],[68,-250]];
  const bowl=new Path2D();
  for(const sign of [-1,1]){
    for(const [r,z] of (sign===-1?profile:profile.slice().reverse())){
      const a=sign*Math.acos(.733*r/(620-.68*z));
      const p=point(a,r,z);
      bowl.lineTo(p.x,p.y);
    }
    if(sign===-1)curve(bowl,68,-250,-1.51,1.51,false);
  }
  bowl.closePath();
  ctx.fillStyle=crossLight([[0,'#1c100e'],[.11,'#482316'],[.3,'#994923'],[.55,'#5e2a1c'],[.85,'#2c1212'],[1,'#100d10']]);
  ctx.fill(bowl);
  ctx.save();ctx.clip(bowl);
  for(let i=0;i<320;i++){
    const a=2.9*random()-1.45;
    const path=line(profile.map(([r,z])=>point(a+.023*random(),r,z)));
    stroke(path,i%4?'#220e103b':'#f6b66954',.24+random()*1.1);
  }
  for(const z of [-54,-60,-87,-93]){
    const r=134+(z+62)*.15;
    stroke(curve(new Path2D(),r,z,-1.43,1.43),'#1b0e11aa',2.1);
    stroke(curve(new Path2D(),r,z-1.6,-1.43,1.43),'#e49c5a88',.78);
  }
  ctx.restore();

  // The verticals run in pairs between a crown hitch and the next lower one.
  const pitch=tau/28;
  const hitches=Array.from({length:28},(_,i)=>(i-14)*pitch);
  for(const a of [...hitches].sort((a,b)=>Math.abs(b)-Math.abs(a))){
    if(Math.cos(a)<.16)continue;
    for(const side of [-1,1]){
      const start=a+side*.021,end=a+side*(pitch*.5-.015);
      const rope=profile.slice(1).map(([r,z])=>point(start+(end-start)*(-z-15)/235,r+4,z));
      rope.unshift(point(start,145,-15));
      const width=3.45+.85*Math.cos(a);
      stroke(line(rope),'#12090b88',width+4.5);
      cord(rope,width,'#46322c','#bc8b5dc4');
    }
  }
  // Leather-wrapped iron rings under the crown knots.
  const dark=crossLight([[0,'#170f11'],[.23,'#573424'],[.65,'#311817'],[1,'#170e12']]);
  const braid=crossLight([[0,'#6b442d'],[.26,'#d7a665'],[.62,'#9b5b32'],[1,'#462621']]);
  disc(145,-23,'#170f10');
  disc(146,-20,dark);
  disc(146,-17,braid);
  disc(147,-15,'#251113');
  disc(147,-12,'#97442a');
  disc(147,-10,braid);
  disc(146,-8,dark);
  disc(145,-5,'#34211c');
  for(let i=0;i<28;i++){
    const a=hitches[i],w=3.6+.7*Math.cos(a);
    const ends=[];
    for(const s of [-1,1]){
      const angle=a+s*.018;
      const turn=[point(angle,135,-6),point(angle,143,-2),point(angle,148,-4),
        point(angle,150,-11),point(angle,147,-21),point(angle,144,-25)];
      cord(turn,w,'#564030','#edc47fe0');
      ends.push(turn.at(-1));
    }
    cord(ends,w,'#654633','#ecb676');
    for(const z of [-10,-15]){
      cord([point(a-.043,151,z),point(a+.043,151,z-1)],w*.91,
        i%4===0?'#26625b':'#502c20',i%4===0?'#9acebbaa':'#eba563c4');
    }
  }

  // The hide bends over the bearing edge. Short fibres follow that curve.
  disc(139,-11,'#281716');
  disc(139,-9,crossLight([[0,'#6b432e'],[.32,'#d59d68'],[1,'#58301e']]));
  for(let i=0;i<370;i++){
    const a=random()*tau;
    stroke(line([point(a,135,-.4),point(a-.004,139,-5-random()*4)]),
      i%3?'#3e221a55':'#f8ce9580',.25+random()*.84);
  }
  disc(138,-4,crossLight([[0,'#c38d51'],[.27,'#f8d399'],[1,'#a9653d']]));
  disc(137,-1.8,'#8e5636');
  const head=disc(136,0,crossLight([[0,'#bc804b'],[.21,'#dfa86c'],[.52,'#d0985d'],[.85,'#b67c44'],[1,'#8e5335']]));
  ctx.save();ctx.clip(head);
  const top=point(Math.PI,136,0).y,bottom=point(0,136,0).y;
  const cy=(top+bottom)/2,ry=(bottom-top)/2;
  const rx=136/Math.sqrt(1-(.733*136/620)**2);
  ctx.translate(0,cy);ctx.scale(rx,ry);
  ctx.fillStyle=gradient(ctx.createRadialGradient(-.36,-.43,.04,-.29,-.32,1.32),
    [[0,'#ffe0ab99'],[.56,'#ffde9a28'],[1,'#69322059']]);
  ctx.fillRect(-1,-1,2,2);
  ctx.fillStyle=gradient(ctx.createRadialGradient(0,0,0,0,0,1),
    [[0,'#70402261'],[.43,'#8147223d'],[.75,'#cd894000'],[.93,'#8142254a'],[.988,'#4926159e'],[1,'#ffe09b1a']]);
  ctx.fillRect(-1,-1,2,2);

  // A fixed noise field in hide coordinates survives resizing and zooming.
  // The large scale is the natural mottling; the small scale is the grain.
  if(!drawPlayerDrum.hide){
    const tile=document.createElement('canvas'),w=tile.width=768,h=tile.height=528;
    const c=tile.getContext('2d'),im=c.createImageData(w,h);
    const lattice=Float32Array.from({length:65536},()=>random()-.5);
    const field=(x,y)=>{
      const a=x|0,b=y|0;
      const n=(b*256+a)&65535;
      const u=x-a,v=y-b;
      return (lattice[n]*(1-u)+lattice[(n+1)&65535]*u)*(1-v)+
        (lattice[(n+256)&65535]*(1-u)+lattice[(n+257)&65535]*u)*v;
    };
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
      const f=field(x/117,y/74)*33+field(x/42,y/32)*28+field(x/12,y/10)*23+
        field(x/4,y/5)*17+(random()-.5)*36;
      im.data[i]=f>0?255:74;im.data[i+1]=f>0?224:34;im.data[i+2]=f>0?167:22;
      im.data[i+3]=Math.abs(f);
    }
    c.putImageData(im,0,0);
    drawPlayerDrum.hide=tile;
  }
  ctx.drawImage(drawPlayerDrum.hide,-1,-1,2,2);
  ctx.restore();
  ctx.restore();
}
