import './style.css';
import { bootGame } from './game/game';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const hud = document.querySelector<HTMLCanvasElement>('#hud');
if (!canvas || !hud) {
  throw new Error('Missing game canvas');
}

bootGame(canvas, hud);
