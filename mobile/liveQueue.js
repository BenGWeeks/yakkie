/* global AbortController */
// The gateway processes one segment at a time. Keep the backlog finite.
export function liveQueue(
  send,
  publish,
  dispose,
  fail,
  progress,
  missed = (reason) => void reason,
  onDevice = () => false,
) {
  const waiting = [];
  const duration = (part) => part.durationMs ?? 6000;
  let failures = 0,
    activeCount = 0;
  let active = null,
    closed = false,
    ending = false;
  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  function report() {
    progress(
      waiting.length + activeCount,
      waiting.reduce((sum, item) => sum + (item.durationMs ?? 0), 0),
    );
  }
  function cancel() {
    closed = true;
    active?.abort();
    waiting.splice(0).forEach(dispose);
    if (!active) finish();
  }
  async function pump() {
    if (active) return;
    if (!waiting.length) {
      if (ending || closed) finish();
      return;
    }
    const item = waiting.shift();
    const batch = [item];
    // Reuse one pair of Whisper passes for up to 18 seconds already waiting.
    // Never delay the first clip or batch a gateway request.
    if (onDevice()) {
      let total = duration(item);
      while (
        batch.length < 6 &&
        waiting.length &&
        total + duration(waiting[0]) <= 18000 &&
        waiting[0].offset - batch[batch.length - 1].offset <= 7
      ) {
        total += duration(waiting[0]);
        batch.push(waiting.shift());
      }
    }
    activeCount = batch.length;
    active = new AbortController();
    report();
    try {
      const lines = await send(item, active.signal, batch);
      failures = 0;
      if (!closed && lines.length) publish(lines, item.offset);
    } catch (error) {
      const transient = [
        "IO",
        "CONNECT",
        "TIMEOUT",
        "DNS",
        "HTTP_408",
        "HTTP_429",
        "HTTP_500",
        "HTTP_502",
        "HTTP_503",
        "HTTP_504",
      ].includes(error?.code);
      if (!closed && transient && !ending && ++failures < 3) {
        missed("upload");
      } else if (!closed) {
        cancel();
        fail("connection", error?.code);
      }
    } finally {
      batch.forEach(dispose);
      activeCount = 0;
      active = null;
      report();
      void pump();
    }
  }
  return {
    add(item) {
      if (closed || ending) {
        dispose(item);
        return;
      }
      while (
        waiting.length &&
        (onDevice()
          ? waiting.length >= 18 ||
            waiting.reduce((sum, x) => sum + duration(x), duration(item)) >
              54000
          : waiting.length >= 3)
      ) {
        // Keep the newest speech without interrupting the in-flight request.
        dispose(waiting.shift());
        missed("backlog");
      }
      waiting.push(item);
      if (active) report();
      else void pump();
    },
    end() {
      ending = true;
      void pump();
      return done;
    },
    cancel,
  };
}

// Only a user gesture finishing at the bottom or an explicit jump can
// release a paused transcript. Layout and data changes are not gestures.
export function transcriptMode(mode, action, below = true) {
  if (action === "jump") return "following";
  if (action === "drag") return "dragging";
  if (action === "interrupt") return mode === "following" ? mode : "paused";
  if (action === "release" && mode === "dragging")
    return below ? "paused" : "settling";
  if (action === "fling" && (mode === "paused" || mode === "settling"))
    return "coasting";
  if (action === "quiet" && mode === "settling")
    return below ? "paused" : "following";
  if (action === "settle" && mode === "coasting")
    return below ? "paused" : "following";
  return mode;
}

export function hasMoreBelow(height, viewport, offset, bottomSpace = 0) {
  // Layout sizes include the space after the last card. Allow for rounding.
  return (
    viewport > 0 && height - bottomSpace - viewport - Math.max(0, offset) > 2
  );
}

// A level event arrives every 100ms even in a silent room.
/** @returns {"MIC_STALLED"|"SLOW_CLIP"|"QUEUED"|"PROCESSING"|"NO_SPEECH"|"LISTENING"} */
export function listeningHealth(now, lastFrame, lastClip, sendingSince, count) {
  if (now - lastFrame >= 4000) return "MIC_STALLED";
  if (sendingSince !== null && now - sendingSince >= 8000) return "SLOW_CLIP";
  if (count > 1) return "QUEUED";
  if (count === 1) return "PROCESSING";
  if (now - lastClip >= 15000) return "NO_SPEECH";
  return "LISTENING";
}

// LiveAudio.kt emits canonical 16 kHz mono PCM16 WAV. whisper.rn 0.7.4
// requireAudioBufferArgument calls decodePcm16 on the raw sample bytes.
export function livePcm(chunks) {
  if (chunks.length < 1 || chunks.length > 6) throw Error("Invalid batch");
  let size = 0;
  for (const bytes of chunks) {
    const header = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    );
    if (
      bytes.length <= 44 ||
      bytes.length > 192044 ||
      bytes.length % 2 ||
      header.getUint32(0) !== 0x52494646 ||
      header.getUint32(8) !== 0x57415645 ||
      header.getUint32(12) !== 0x666d7420 ||
      header.getUint32(16, true) !== 16 ||
      header.getUint16(20, true) !== 1 ||
      header.getUint16(22, true) !== 1 ||
      header.getUint32(24, true) !== 16000 ||
      header.getUint16(34, true) !== 16 ||
      header.getUint32(36) !== 0x64617461 ||
      header.getUint32(40, true) !== bytes.length - 44
    )
      throw Error("Invalid live clip");
    size += bytes.length - 44;
  }
  if (size > 576000) throw Error("Invalid batch duration");
  const pcm = new Uint8Array(size);
  let offset = 0;
  for (const bytes of chunks) {
    pcm.set(bytes.subarray(44), offset);
    offset += bytes.length - 44;
  }
  return pcm.buffer;
}

// Native offsets restart at zero on each Listen. Anchor once per session.
export function captureTime(last, session, offset) {
  const origin =
    last?.captureSession === session
      ? last.captureOrigin
      : last
        ? Math.floor(last.start) + 1
        : 0;
  return {
    captureSession: session,
    captureOrigin: origin,
    start: origin + offset,
  };
}
