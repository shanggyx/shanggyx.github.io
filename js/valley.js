export const width = 15;
export const height = 9;
export const maps = [
  [
    'TT..TT.~~...TTT',
    'T....T..~~...F.',
    '..TT....==.T...',
    '...TT..~~..TT..',
    '.T....~~..T...T',
    '...T.~~..TT.TT.',
    '.T...==.....T..',
    '.S.T..~~.TT...T',
    'T..TT..~~..TTTT'
  ],
  [
    'T..~~..TT...~~T',
    '...==....T..~~.',
    '.T.~~.TT...T==.',
    'TT.~~...TT..~~.',
    'S..~~.T..~~.~~F',
    '.T.~~.TT.~~.~~.',
    '.T.~~....==....',
    '...==.TT.~~.TT.',
    'TT.~~....~~...T'
  ],
  [
    'TTTT..T.......F',
    '....T.T.TT.T.TT',
    '..T.T...T..T...',
    'T.T.T.T.TT.TTT.',
    '..T...T..T...T.',
    '.TTTT.TT.TTT.T.',
    '...T..T..T...T.',
    'TT.T.TT.TT.TTT.',
    'S....T.....T...'
  ]
];

export function neighbors(tiles) {
  return tiles.map((tile, i) => {
    if ('T~'.includes(tile)) return [];
    return [i - width, i + 1, i + width, i - 1].filter(j =>
      tiles[j] && !'T~'.includes(tiles[j]) && Math.abs(j % width - i % width) <= 1
    );
  });
}

// Check edits for connectivity without giving the learner a route.
export function reachable(tiles) {
  const edges = neighbors(tiles);
  const seen = new Set([tiles.indexOf('S')]);
  for (const i of seen) for (const j of edges[i]) seen.add(j);
  return seen.has(tiles.indexOf('F'));
}

export class Learner {
  constructor(tiles) {
    this.start = tiles.indexOf('S');
    this.goal = tiles.indexOf('F');
    this.edges = neighbors(tiles);
    this.q = this.edges.map(row => row.map(() => 0));
    this.rounds = 0;
    this.results = [];
    this.rates = [];
    this.best = null;
  }

  train(epsilon) {
    let i = this.start;
    const path = [i];
    while (i !== this.goal && path.length <= 160) {
      const scores = this.q[i];
      const max = Math.max(...scores);
      const choices = Math.random() < epsilon ? scores.map((_, a) => a) :
        scores.flatMap((v, a) => v === max ? [a] : []);
      const a = choices[Math.floor(Math.random() * choices.length)];
      const j = this.edges[i][a];
      const target = j === this.goal ? 50 : -1 + 0.96 * Math.max(...this.q[j]);
      scores[a] += 0.5 * (target - scores[a]);
      i = j;
      path.push(i);
    }
    this.rounds++;
    if (i === this.goal && (!this.best || path.length < this.best.length)) this.best = path;
    this.results.push(Number(i === this.goal));
    if (this.results.length > 20) this.results.shift();
    this.rates.push(this.results.reduce((x, y) => x + y, 0) / this.results.length);
    if (this.rates.length > 200) this.rates.shift();
    return path;
  }

  // Follow only learned values. A loop means the current policy has not learned a full route.
  policy() {
    const path = [this.start];
    let i = this.start;
    while (i !== this.goal) {
      const row = this.q[i];
      if (row.every(value => value === 0)) break;
      i = this.edges[i][row.indexOf(Math.max(...row))];
      if (path.includes(i)) break;
      path.push(i);
    }
    return path;
  }
}
