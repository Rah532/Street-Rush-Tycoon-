import './style.css';
import { bootGame } from './game/game';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) {
  throw new Error('Missing game canvas');
}

bootGame(canvas);
