/* global AbortController */
// The gateway processes one segment at a time. Keep the backlog finite.
export function liveQueue(
  send,
  publish,
  dispose,
  fail,
  progress,
  missed = (reason) => void reason,
) {
  const waiting = [];
  let failures = 0;
  let active = null,
    closed = false,
    ending = false;
  let finish;
  const done = new Promise((resolve) => {
    finish = resolve;
  });
  function report() {
    progress(waiting.length + Number(!!active));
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
    active = new AbortController();
    report();
    try {
      const lines = await send(item, active.signal);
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
      dispose(item);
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
      if (waiting.length >= 3) {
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
