import type { AnalyticsWriteBufferPort } from './ports/AnalyticsWriteBuffer';

// Holds the concrete write buffer injected at handler registration (the
// composition root owns the infrastructure import). Handlers resolve it lazily
// so module load order doesn't matter.
let writeBuffer: AnalyticsWriteBufferPort | undefined;

export function setAnalyticsWriteBuffer(buffer: AnalyticsWriteBufferPort): void {
  writeBuffer = buffer;
}

export function getAnalyticsWriteBuffer(): AnalyticsWriteBufferPort {
  if (!writeBuffer) {
    throw new Error('Analytics write buffer accessed before initializeAnalyticsHandlers() injected it');
  }
  return writeBuffer;
}
