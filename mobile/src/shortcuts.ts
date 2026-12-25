export const apps = {
  YouTube: 'com.google.android.youtube.tv',
  Spotify: 'com.spotify.tv.android',
} as const

export const channels = [
  { name: 'N1', number: 10 },
  { name: 'RTS 1', number: 1 },
  { name: 'Arena Sport 1', number: 101 },
  { name: 'Arena Sport 2', number: 102 },
  { name: 'Nova S', number: 9 },
] as const

export type Channel = (typeof channels)[number]['number']

// EON accepts direct digit entry from live TV. Let it tune on timeout.
// Never press OK because it can start playback on other screens.
export function digitKeys(channel: Channel) {
  return Array.from(String(channel), (digit) => 7 + Number(digit))
}
