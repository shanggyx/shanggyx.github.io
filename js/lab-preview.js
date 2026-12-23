import { maps } from './valley.js';
import { scene } from './terrain.js';

const tiles = [...maps[0].join('')];
const preview = document.querySelector('#preview-map');
scene(preview, tiles)([tiles.indexOf('S'), 107, 92, 93, 94, 79, 64, 65]);
