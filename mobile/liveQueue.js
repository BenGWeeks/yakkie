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

export function followTranscript(following, dragStart, offset, distance) {
  if (distance <= 28) return true;
  if (dragStart !== null && dragStart - offset >= 36 && distance >= 48)
    return false;
  return following;
}

export function hasMoreBelow(height, viewport, offset, bottomSpace = 0) {
  // Layout sizes include the space after the last card. Allow for rounding.
  return (
    viewport > 0 && height - bottomSpace - viewport - Math.max(0, offset) > 2
  );
}
