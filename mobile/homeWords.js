// Shared with the Android widget. Both use local calendar days.
export function dailyId(today) {
  const epoch = Date.UTC(2026, 11, 21) / 86400000;
  return (((today - epoch) % 31) + 31) % 31;
}

export function reviewIds(showSaved, saved, recent, daily) {
  if (showSaved) return saved.slice().reverse();
  if (recent.length) return recent.slice(0, 3);
  // Starter vocabulary, never labelled as a previous conversation.
  return [6, 34, 20, 4].filter((id) => id !== daily).slice(0, 3);
}
