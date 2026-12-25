// Use exactly one output per press, including when the TV disconnects.
export function adjustVolume(
  direction: 'up' | 'down',
  tv: { send(action: 'Vol +' | 'Vol −'): void } | null,
  box: { key(code: number): void },
) {
  if (tv) tv.send(direction === 'up' ? 'Vol +' : 'Vol −')
  else box.key(direction === 'up' ? 24 : 25)
}
