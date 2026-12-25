export const modes = ['Remote', 'Keyboard', 'TV'] as const
export type Mode = (typeof modes)[number]
export type ModeProps = { value: Mode; onChange: (mode: Mode) => void }
