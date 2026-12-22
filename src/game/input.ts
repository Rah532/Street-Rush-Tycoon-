export type LaneDir = -1 | 1;

export class GameInput {
  onLane: ((dir: LaneDir) => void) | null = null;
  onPointer: ((x: number, y: number) => void) | null = null;
  onAny: (() => void) | null = null;

  private startX = 0;
  private startY = 0;
  private tracking = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKey);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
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
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.canvas.setPointerCapture(event.pointerId);
  };

  private onUp = (event: PointerEvent): void => {
    if (!this.tracking) return;
    this.tracking = false;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      this.onLane?.(dx < 0 ? -1 : 1);
      return;
    }

    this.onPointer?.(x, y);
  };

  private onCancel = (): void => {
    this.tracking = false;
  };
}
