import type { BridgeState } from './types';

const streams = new WeakMap<BridgeState, { draw(): void; close(): void }>();

export function drawRecording(state: BridgeState): void {
  const stream = streams.get(state);
  if (state.mode === 'play' && !state.disposed) stream?.draw();
  else stream?.close();
}

// Copy immediately after render, before the webview discards its drawing buffer.
export function recordGame(state: BridgeState, params: Record<string, unknown>): { ok: true } {
  if (state.mode !== 'play' || state.disposed) throw new Error('Start Play first.');
  const { port, ticket } = params;
  if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535 ||
      typeof ticket !== 'string') throw new Error('Invalid recording request.');
  const surface = document.createElement('canvas');
  const ctx = surface.getContext('2d');
  if (!ctx) throw new Error('Could not capture the game canvas.');
  streams.get(state)?.close();
  const ws = new WebSocket('ws://127.0.0.1:' + port);
  let start = 0;
  let last = -100;
  let busy = false;
  let pending = 0;
  let detach: (() => void) | undefined;
  const send = (kind: number, time: number, data: BlobPart) => {
    if (ws.readyState !== WebSocket.OPEN || state.mode !== 'play') return;
    const header = new DataView(new ArrayBuffer(5));
    header.setUint8(0, kind);
    header.setUint32(1, time, true);
    ws.send(new Blob([header, data]));
  };
  const close = () => {
    detach?.();
    detach = undefined;
    if (streams.get(state)?.close === close) streams.delete(state);
    if (ws.readyState < WebSocket.CLOSING) ws.close();
  };
  ws.onmessage = () => { pending = Math.max(0, pending - 1); };
  ws.onclose = close;
  ws.onerror = close;
  ws.onopen = () => {
    ws.send(ticket);
    start = performance.now();
    const audio = window as Window & {
      __summerRecordMix?: (sink: (rate: number, data: ArrayBuffer) => void) => () => void;
    };
    detach = audio.__summerRecordMix?.((rate, data) => {
      if (ws.bufferedAmount < 1048576) send(2, rate, data);
    });
  };
  streams.set(state, {
    close,
    draw() {
      if (ws.readyState !== WebSocket.OPEN || pending >= 3 || ws.bufferedAmount > 1048576 || busy) return;
      const ms = Math.round(performance.now() - start);
      if (ms - last < 32) return;
      const { canvas } = state;
      const ratio = Math.min(1, 1280 / Math.max(canvas.width, canvas.height));
      const w = (canvas.width * ratio) & ~1;
      const h = (canvas.height * ratio) & ~1;
      if (Math.min(w, h) < 16) return;
      if (surface.width !== w) surface.width = w;
      if (surface.height !== h) surface.height = h;
      last = ms;
      try {
        ctx.drawImage(canvas, 0, 0, w, h);
        busy = true;
        pending += 1;
        surface.toBlob((jpeg) => {
          busy = false;
          if (jpeg) send(1, ms, jpeg);
          else close();
        }, 'image/jpeg', 0.88);
      } catch {
        close();
      }
    },
  });
  return { ok: true };
}
