export type LaneDir = -1 | 1;

export class GameInput {
  onLane: ((dir: LaneDir) => void) | null = null;
  onPointer: ((x: number, y: number) => void) | null = null;
  onAny: (() => void) | null = null;
  playMode = false;

  private startX = 0;
  private startY = 0;
  private tracking = false;
  private dragged = false;
  private laneShifted = false;
  private pointerId: number | null = null;
  private readonly swipePx = 22;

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
    this.laneShifted = false;
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onMove = (event: PointerEvent): void => {
    if (!this.tracking || event.pointerId !== this.pointerId) return;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) this.dragged = true;
    if (!this.playMode || this.laneShifted) return;
    if (Math.abs(dx) >= this.swipePx && Math.abs(dx) > Math.abs(dy) * 1.05) {
      this.laneShifted = true;
      this.onLane?.(dx < 0 ? -1 : 1);
    }
  };

  private onUp = (event: PointerEvent): void => {
    if (!this.tracking) return;
    this.tracking = false;
    this.pointerId = null;
    const p = this.canvasPoint(event);
    if (this.playMode) {
      if (this.laneShifted) return;
      if (!this.dragged) this.onPointer?.(p.x, p.y);
      return;
    }
    this.onPointer?.(p.x, p.y);
  };

  private onCancel = (): void => {
    this.tracking = false;
    this.pointerId = null;
    this.laneShifted = false;
  };
}
