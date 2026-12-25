import { colors as c } from './theme'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Pressable, StyleSheet, Text, View } from 'react-native'

type Icon = keyof typeof Ionicons.glyphMap
const accent = c.accent
const light = c.primary

function Rocker({
  label,
  target,
  up,
  down,
}: {
  label: 'Volume' | 'Channel'
  target?: string
  up: () => void
  down: () => void
}) {
  const volume = label === 'Volume'
  function button(plus: boolean) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          label + (plus ? ' up' : ' down') + (target ? ' on ' + target : '')
        }
        onPress={plus ? up : down}
        style={({ pressed }) => [s.step, pressed && s.pressed]}
      >
        <Ionicons name={plus ? 'add' : 'remove'} size={26} color={light} />
      </Pressable>
    )
  }
  return (
    <View style={s.rocker}>
      {button(true)}
      <View pointerEvents="none" style={s.legend}>
        <Text style={[s.legendText, volume && { color: accent }]}>
          {volume ? 'VOL' : 'CH'}
        </Text>
        <Text style={s.target}>{target ?? 'EON'}</Text>
      </View>
      {button(false)}
    </View>
  )
}

export function RemoteControls({
  send,
  volume,
  tvReady,
  numbers,
  toggleNumbers,
}: {
  send: (id: number) => void
  volume: (direction: 'up' | 'down') => void
  tvReady: boolean
  numbers: boolean
  toggleNumbers: () => void
}) {
  function nav(icon: Icon, label: string, key: number) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => send(key)}
        style={({ pressed }) => [s.nav, pressed && s.pressed]}
      >
        <Ionicons name={icon} size={21} color={light} />
        <Text style={s.text}>{label}</Text>
      </Pressable>
    )
  }
  function media(icon: Icon, label: string, key: number) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => send(key)}
        style={({ pressed }) => [s.media, pressed && s.pressed]}
      >
        <Ionicons name={icon} size={23} color={light} />
      </Pressable>
    )
  }
  return (
    <View style={s.controls}>
      <View style={s.row}>
        {nav('arrow-undo-outline', 'Back', 4)}
        {nav('home-outline', 'Home', 3)}
        {nav('list-outline', 'Guide', 172)}
      </View>
      <View style={s.row}>
        <Rocker
          label="Volume"
          target={tvReady ? 'LG' : 'EON'}
          up={() => volume('up')}
          down={() => volume('down')}
        />
        <View style={s.pad}>
          <View pointerEvents="none" style={s.innerRing} />
          {(
            [
              ['Up', 19, 'chevron-up', '0%', '32%'],
              ['Down', 20, 'chevron-down', '64%', '32%'],
              ['Left', 21, 'chevron-back', '32%', '0%'],
              ['Right', 22, 'chevron-forward', '32%', '64%'],
            ] as const
          ).map(([label, id, icon, top, left]) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => send(id)}
              style={({ pressed }) => [
                s.direction,
                { top, left },
                pressed && s.pressed,
              ]}
            >
              <Ionicons name={icon} size={27} color={light} />
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="OK"
            onPress={() => send(23)}
            style={({ pressed }) => [s.ok, pressed && s.okPressed]}
          >
            <Text style={s.okText}>OK</Text>
          </Pressable>
        </View>
        <Rocker label="Channel" up={() => send(166)} down={() => send(167)} />
      </View>
      <View style={s.transport}>
        {media('play-back', 'Rewind', 89)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Play or pause"
          onPress={() => send(85)}
          style={({ pressed }) => [s.media, s.play, pressed && s.pressed]}
        >
          <Ionicons name="play" size={19} color={accent} />
          <Ionicons name="pause" size={19} color={accent} />
        </Pressable>
        {media('play-forward', 'Forward', 90)}
        <View style={s.separator} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Channel keypad"
          accessibilityState={{ expanded: numbers }}
          onPress={toggleNumbers}
          style={({ pressed }) => [s.media, pressed && s.pressed]}
        >
          <Ionicons
            name={numbers ? 'close' : 'keypad-outline'}
            color={numbers ? accent : light}
            size={21}
          />
          <Text style={s.text}>{numbers ? 'Hide' : '123'}</Text>
        </Pressable>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  controls: { gap: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 9,
  },
  nav: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.surface,
    borderRadius: 16,
  },
  text: { fontSize: 14, fontWeight: '600', color: light },
  rocker: {
    width: '16%',
    maxWidth: 66,
    height: '86%',
    minHeight: 148,
    backgroundColor: c.surface,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: c.stroke,
    alignItems: 'center',
    overflow: 'hidden',
  },
  step: {
    flex: 1,
    width: '100%',
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 32,
  },
  legend: { alignItems: 'center', gap: 3, paddingVertical: 3 },
  legendText: {
    color: c.secondary,
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
  },
  target: { color: c.muted, fontWeight: '600', fontSize: 10 },
  pad: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 270,
    backgroundColor: c.elevated,
    borderRadius: 300,
    borderColor: c.stroke,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 6px 14px #00000038, inset 0 2px 2px #ffffff12',
  },
  innerRing: {
    position: 'absolute',
    width: '46%',
    aspectRatio: 1,
    borderRadius: 120,
    backgroundColor: c.background,
    borderWidth: 1,
    borderColor: c.stroke,
  },
  direction: {
    position: 'absolute',
    height: '36%',
    width: '36%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 70,
  },
  ok: {
    width: '39%',
    aspectRatio: 1,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: accent,
    boxShadow: '0 2px 12px #afa6ff30',
  },
  okPressed: { transform: [{ scale: 0.94 }], backgroundColor: '#948ce9' },
  okText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: c.ink,
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderRadius: 28,
    padding: 5,
  },
  media: {
    flex: 1,
    minHeight: 46,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  separator: { height: 22, width: 1, backgroundColor: c.stroke },
  play: { backgroundColor: c.elevated, gap: 0 },
  pressed: { backgroundColor: c.pressed },
})
