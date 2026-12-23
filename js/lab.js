import { width, height, maps, reachable, Learner } from './valley.js';
import { scene } from './terrain.js';

const el = id => document.getElementById(id);
const canvas = el('world');
const picker = el('valley');
const slider = el('epsilon');
const train = el('train');
const replay = el('replay');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hint = el('map-note').textContent;
let tiles, ai, paint, path, timer, finishReplay, limit, cursor = -1, tick = 0;

function draw() {
  paint(path, cursor, tick);
}

function report(phase, message) {
  el('phase').textContent = phase;
  el('comment').textContent = message;
}

function metrics() {
  el('episodes').textContent = ai.rounds;
  el('shortest').textContent = ai.best ? ai.best.length - 1 : '—';
  el('success').textContent = ai.rounds ? Math.round(100 * ai.rates.at(-1)) + '%' : '—';
  replay.disabled = !ai.best;
  const points = ai.rates.map((rate,i) => (300 * i / Math.max(19, ai.rates.length-1)).toFixed(1) +
    ',' + (69 - 64 * rate).toFixed(1));
  const line = points.length ? 'M' + points.join(' L') : '';
  el('curve').setAttribute('d', line);
  el('area').setAttribute('d', line ? line + ' V74 H0 Z' : '');
}

function stop() {
  clearInterval(timer);
  timer = null;
  train.querySelector('span').textContent = ai.rounds ? '继续训练' : '开始训练';
  train.querySelector('path').setAttribute('d','m6 4 13 8-13 8z');
  replay.textContent = '回放最短路线';
  finishReplay = null;
}

function reset() {
  ai = new Learner(tiles);
  stop();
  limit = 0;
  path = [ai.start];
  paint = scene(canvas, tiles);
  el('map-note').textContent = hint;
  metrics();
  draw();
  report('准备就绪','点击「开始训练」，观察机器人每轮尝试的路线。');
}

function loadMap() {
  tiles = [...maps[picker.selectedIndex].join('')];
  cursor = -1;
  reset();
}

function play(route, testing) {
  stop();
  const success = route.at(-1) === ai.goal;
  function done() {
    stop();
    path = route;
    draw();
    if (!success) {
      report('还没学会','按当前评分走到了重复位置或未知路口。继续训练，再试一次。');
    } else {
      const steps = route.length - 1;
      report(testing ? '独立测试' : '路线回放', testing ?
        '关闭随机探索后，机器人用 ' + steps + ' 步走到了红旗。试着种一棵树，改变它的路线。' :
        '这是训练中走过的最短成功路线，共 ' + steps + ' 步。');
    }
  }
  if (reduced.matches || route.length < 2) return done();
  let index = 1;
  train.querySelector('span').textContent = '跳过回放';
  report(testing ? '独立测试' : '路线回放', testing ? '现在只按学到的评分走，看看能否找到红旗。' : '正在重走训练中最短的成功路线。');
  replay.textContent = '结束回放';
  timer = setInterval(() => {
    path = route.slice(0, ++index);
    if (index === route.length) done();
    else draw();
  }, Math.min(150, 5600 / route.length));
  finishReplay = done;
}

function episode() {
  path = ai.train(Number(slider.value) / 100);
}

replay.onclick = () => finishReplay ? finishReplay() : play(ai.best, false);
train.onclick = () => {
  if (finishReplay) return finishReplay();
  if (timer) {
    stop();
    metrics();
    draw();
    report('已暂停','可以调整探索率，再继续训练。');
    return;
  }
  if (limit <= ai.rounds) limit = ai.rounds + 200;
  train.querySelector('span').textContent = '暂停训练';
  train.querySelector('path').setAttribute('d','M6 5h4v14H6zM14 5h4v14h-4z');
  report('训练中','蓝线是本轮走过的路。到第 ' + limit + ' 轮时，将关闭随机探索，独立测试一次。');
  timer = setInterval(() => {
    episode();
    if (ai.rounds === limit) {
      metrics();
      play(ai.policy(), true);
    } else if (ai.rounds % (reduced.matches ? 20 : 4) === 0) {
      metrics();
      draw();
    }
  }, 65);
};

el('fast').onclick = () => {
  stop();
  for (let i=0; i<100; i++) episode();
  limit = 0;
  metrics();
  play(ai.policy(), true);
};
slider.oninput = () => el('epsilon-value').textContent = slider.value + '%';
el('reset-ai').onclick = reset;
el('restore-map').onclick = picker.onchange = loadMap;

function edit(i) {
  if (!['T','.'].includes(tiles[i])) {
    el('map-note').textContent = '起点、红旗、河流和桥不能改动。';
    return;
  }
  const next = tiles.slice();
  next[i] = tiles[i] === 'T' ? '.' : 'T';
  if (!reachable(next)) {
    el('map-note').textContent = '这棵树会堵住最后一条路，换一格试试。';
    return;
  }
  tiles = next;
  reset();
  el('map-note').textContent = '地图已修改，训练记录已重置。';
}

function cell(event) {
  const rect = canvas.getBoundingClientRect();
  return Math.floor((event.clientX - rect.left) / rect.width * width) +
    Math.floor((event.clientY - rect.top) / rect.height * height) * width;
}
canvas.onclick = event => edit(cell(event));
canvas.onpointermove = event => {
  if (event.pointerType !== 'mouse') return;
  cursor = cell(event);
  draw();
};
canvas.onfocus = () => { cursor = ai.start; draw(); };
canvas.onpointerleave = canvas.onblur = () => { cursor = -1; draw(); };
canvas.onkeydown = event => {
  const moves = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-width, ArrowDown:width};
  if (cursor < 0) cursor = ai.start;
  if (event.key === ' ' || event.key === 'Enter') edit(cursor);
  else if (Object.hasOwn(moves,event.key)) {
    const next = cursor + moves[event.key];
    if (tiles[next] && Math.abs(next%width - cursor%width)<=1) cursor = next;
    const kind = {'.':'草地', T:'松树', S:'起点', F:'红旗', '~':'河流', '=':'桥'};
    el('map-note').textContent = (Math.floor(cursor/width)+1) + ' 行 ' + (cursor%width+1) + ' 列 · ' + kind[tiles[cursor]];
    draw();
  } else return;
  event.preventDefault();
};
loadMap();
slider.oninput();
setInterval(() => {
  if (!document.hidden && !reduced.matches) {
    tick++;
    draw();
  }
}, 240);
