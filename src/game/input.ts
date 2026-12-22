export type LaneDir = -1 | 1;

export interface PlayPointer {
  x: number;
  y: number;
  dragging: boolean;
}

export class GameInput {
  onLane: ((dir: LaneDir) => void) | null = null;
  onPointer: ((x: number, y: number) => void) | null = null;
  onPlayDrag: ((pointer: PlayPointer | null) => void) | null = null;
  onFlick: ((dir: LaneDir) => void) | null = null;
  onAny: (() => void) | null = null;
  playMode = false;

  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastT = 0;
  private tracking = false;
  private dragged = false;
  private pointerId: number | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKey);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
  }

  private canvasPoint(event: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private onKey = (event: KeyboardEvent): void => {
    this.onAny?.();
    if (event.repeat) return;
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      this.onLane?.(-1);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      this.onLane?.(1);
    }
  };

  private onDown = (event: PointerEvent): void => {
    this.onAny?.();
    this.tracking = true;
    this.dragged = false;
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.lastX = event.clientX;
    this.lastT = performance.now();
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onMove = (event: PointerEvent): void => {
    if (!this.tracking || event.pointerId !== this.pointerId) return;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) this.dragged = true;
    this.lastX = event.clientX;
    this.lastT = performance.now();
    if (this.playMode && this.dragged) {
      const p = this.canvasPoint(event);
      this.onPlayDrag?.({ x: p.x, y: p.y, dragging: true });
    }
  };

  private onUp = (event: PointerEvent): void => {
    if (!this.tracking) return;
    this.tracking = false;
    this.pointerId = null;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    const dt = Math.max(16, performance.now() - this.lastT + 16);
    const vx = (event.clientX - this.lastX) / dt;
    const p = this.canvasPoint(event);

    if (this.playMode) {
      this.onPlayDrag?.(null);
      const flick = Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy) * 1.05 && (Math.abs(vx) > 0.35 || Math.abs(dx) > 54);
      if (flick) {
        this.onFlick?.(dx < 0 ? -1 : 1);
        return;
      }
      if (!this.dragged) {
        this.onPointer?.(p.x, p.y);
      }
      return;
    }

    this.onPointer?.(p.x, p.y);
  };

  private onCancel = (): void => {
    this.tracking = false;
    this.pointerId = null;
    this.onPlayDrag?.(null);
  };
}
