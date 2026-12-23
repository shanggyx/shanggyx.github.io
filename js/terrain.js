import {width, height} from './valley.js';

const unit = 24;
const x = i => i % width * unit;
const y = i => Math.floor(i / width) * unit;

// Integer coordinates keep the sprites sharp when the board is scaled.
export function scene(canvas, tiles) {
  canvas.width = width * unit;
  canvas.height = height * unit;
  const background = document.createElement('canvas');
  background.width = canvas.width;
  background.height = canvas.height;
  let ctx = background.getContext('2d');

  function box(color, left, top, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(left, top, w, h);
  }

  function tree(a, b, variant) {
    const dark = variant ? '#185951' : '#17545a';
    const mid = variant ? '#228363' : '#1d7772';
    const light = variant ? '#53b95e' : '#35aa7c';
    box('#69b363', a+2,b+19,20,3);
    box('#467e50', a+5,b+21,14,2);
    box('#753e35', a+10,b+15,5,8);
    box('#c47841', a+10,b+17,2,5);
    for (let j=2; j>=0; j--) {
      const top=b+1+j*5;
      for (let k=0;k<4;k++) {
        const w=1+j*2+k+(k===3?2:0);
        box(dark,a+12-w,top+2*k,2*w,2);
        box(mid,a+12-w,top+2*k,Math.ceil(w*1.5),2);
        box(light,a+12-w,top+2*k,w-1,2);
      }
      box('#94d967', a+10-j*2,top+2,2+j,2);
      box(dark,a+9-j,top+8,7+j*2,1);
    }
    box('#bdea77',a+11,b+1,2,2);
  }

  function water(a, b, i) {
    const wet = n => tiles[n]==='~' || tiles[n]==='=';
    box('#33b9e6',a,b,24,24);
    box('#26a4de',a+4,b+8,13,4);
    box('#26a4de',a,b+10,9,2);
    for (const [offset, sx, sy, w, h] of [[-1,0,0,1,24],[1,23,0,1,24],[-width,0,0,24,1],[width,0,23,24,1]]) {
      if (wet(i+offset) || i+offset<0 || i+offset>=tiles.length) continue;
      const dx = w===1 ? (sx ? -1:1):0;
      const dy = h===1 ? (sy ? -1:1):0;
      ['#8ab953','#ddae61','#ffe597','#a5f4fc','#70e1f1'].forEach((color,k) =>
        box(color,a+sx+k*dx,b+sy+k*dy,w,h));
    }
    if (tiles[i]!=='=') return;
    box('#845638',a,b+5,24,16);
    for(let j=0;j<24;j+=6) {
      box('#e29852',a+j,b+5,5,13);
      box('#ffce72',a+j,b+5,5,8);
      box('#fff3af',a+j,b+5,5,2);
      box('#a46837',a+j+2,b+8,1,1);
    }
    for(const dx of [0,20]) {
      if (tiles[i+(dx?1:-1)]==='=') continue;
      for (const dy of [3,16]) {
        box('#834631',a+dx,b+dy,4,6);
        box('#ffd083',a+dx,b+dy,4,3);
      }
    }
  }

  function flag(a,b) {
    box('#639648',a+3,b+19,18,3);
    box('#62423a',a+5,b+1,2,20);
    box('#fbf4d7',a+5,b+2,1,17);
    box('#ffdf69',a+4,b+1,4,3);
    for (let h=0;h<10;h++) {
      const w=9+Math.abs(5-h);
      box('#b13b3b',a+7,b+4+h,w,1);
      if (h<8) box('#ff5146',a+7,b+4+h,w-1,1);
    }
    box('#fff1c9',a+8,b+5,6,2);
    box('#ffffff',a+4,b+18,5,2);
  }

  function robot(a,b) {
    box('#447960',a+3,b+20,18,3);
    const ink='#1c3353';
    for (const dx of [6,14]) box(ink,a+dx,b+17,4,5);
    box(ink,a+6,b+12,12,8);
    box('#ff943e',a+8,b+14,8,4);
    box(ink,a+11,b+1,2,5);
    box('#ff6331',a+10,b,4,3);
    box(ink,a+4,b+4,16,12);
    box(ink,a+2,b+7,20,7);
    box('#4587dd',a+2,b+8,20,4);
    box('#c3def9',a+5,b+5,14,10);
    box('#fff',a+5,b+5,14,7);
    box(ink,a+6,b+8,12,6);
    for (const dx of [8,14]) box('#65faff',a+dx,b+9,2,3);
  }

  tiles.forEach((t,i) => {
    const a=x(i), b=y(i);
    const seed=(i*53+i*i*7)%97;
    box(i%2 ? '#a2dd6e':'#ade574',a,b,24,24);
    for (let j=0;j<4;j++) {
      const u=a+(seed*17+j*11)%20, v=b+(seed+j*7)%21;
      box(j%2?'#c5ed86':'#8fd367',u,v,3,2);
    }
    if (t==='~'||t==='=') water(a,b,i);
    if (t==='T') tree(a,b,seed%2);
    if (t==='.' && seed%4===0) {
      for (const [dx,dy] of [[5,13],[10,8],[15,14]]) {
        box('#5eae5d',a+dx,b+dy,2,4);
        box(seed%3?'#fffbd1':'#ff9271',a+dx-1,b+dy-1,4,3);
        box('#fbb639',a+dx,b+dy,2,2);
      }
    }
    if (t==='S') {
      box('#35609c',a+2,b+4,20,18);
      box('#fff',a+2,b+2,20,18);
      box('#438aff',a+4,b+4,16,14);
    }
  });
  ctx=canvas.getContext('2d');
  const goal=tiles.indexOf('F');
  return (path, focus=-1, tick=0) => {
    ctx.drawImage(background,0,0);
    tiles.forEach((t,i)=>{
      if(t!=='~') return;
      const offset=(Math.floor(tick/3)+i*7)%8;
      box('#b2f6ff',x(i)+5+offset,y(i)+5,6,1);
      box('#88e5ff',x(i)+13-offset,y(i)+16,5,2);
    });
    if (path.length>1) {
      ctx.beginPath();
      for (const i of path) ctx.lineTo(x(i)+12,y(i)+12);
      ctx.lineJoin='round';
      ctx.lineCap='round';
      for (const [w,c] of [[6,'#fffde3'],[3,'#285de3']]) {
        ctx.lineWidth=w;
        ctx.strokeStyle=c;
        ctx.stroke();
      }
    }
    const pos=path[path.length-1];
    flag(x(goal), y(goal) - (pos===goal && y(goal)>0 ? 12 : 0));
    robot(x(pos)-(pos===goal?6:0),y(pos)-Math.floor(tick/2)%2);
    if (focus>=0) {
      ctx.lineWidth=2;
      ctx.strokeStyle='#193253';
      ctx.strokeRect(x(focus)+1,y(focus)+1,22,22);
    }
  };
}
