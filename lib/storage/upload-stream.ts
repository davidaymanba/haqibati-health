/**
 * Upload stream helpers for the admin upload route: peek at the first bytes (magic-byte check)
 * without buffering the file, and stop a body that grows past its limit.
 */
export class UploadTooLargeError extends Error {
  constructor() {
    super("Upload exceeds the size limit");
  }
}

const HEAD_BYTES = 16;

/** Reads chunks until `HEAD_BYTES` are available; returns them and a stream that replays everything. */
export async function peekStream(
  body: ReadableStream<Uint8Array>,
): Promise<{ head: Uint8Array; stream: ReadableStream<Uint8Array> }> {
  const reader = body.getReader();
  const buffered: Uint8Array[] = [];
  let length = 0;
  let done = false;
  while (length < HEAD_BYTES) {
    const chunk = await reader.read();
    if (chunk.done) {
      done = true;
      break;
    }
    buffered.push(chunk.value);
    length += chunk.value.byteLength;
  }
  const head = new Uint8Array(length);
  let offset = 0;
  for (const part of buffered) {
    head.set(part, offset);
    offset += part.byteLength;
  }
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of buffered) controller.enqueue(part);
      if (done) controller.close();
    },
    async pull(controller) {
      const chunk = await reader.read();
      if (chunk.done) controller.close();
      else controller.enqueue(chunk.value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
  return { head: head.subarray(0, HEAD_BYTES), stream };
}

/** Passes bytes through, counting them; errors the stream once `maxBytes` is exceeded. */
export function limitStream(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
  onSize: (bytes: number) => void,
): ReadableStream<Uint8Array> {
  let total = 0;
  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength;
        if (total > maxBytes) {
          controller.error(new UploadTooLargeError());
          return;
        }
        onSize(total);
        controller.enqueue(chunk);
      },
    }),
  );
}
