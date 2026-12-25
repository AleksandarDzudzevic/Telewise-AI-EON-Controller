import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import FontAwesome from '@expo/vector-icons/FontAwesome'
import { channels, type Channel, type apps } from './shortcuts'

const logos = {
  10: require('../assets/channels/10.png'),
  1: require('../assets/channels/1.png'),
  101: require('../assets/channels/101.png'),
  102: require('../assets/channels/102.png'),
  9: require('../assets/channels/9.png'),
}

export function ShortcutsPanel({
  launch,
  tune,
}: {
  launch: (app: keyof typeof apps) => void
  tune: (number: Channel) => void
}) {
  return (
    <View style={{ gap: 9 }}>
      <View style={styles.row}>
        {(['YouTube', 'Spotify'] as const).map((app) => (
          <Pressable
            key={app}
            accessibilityRole="button"
            accessibilityLabel={'Open ' + app}
            onPress={() => launch(app)}
            style={({ pressed }) => [
              styles.app,
              app === 'YouTube' ? styles.youtube : styles.spotify,
              pressed && styles.pressed,
            ]}
          >
            <FontAwesome
              name={app === 'YouTube' ? 'youtube-play' : 'spotify'}
              size={23}
              color={app === 'YouTube' ? '#ff404d' : '#35df81'}
            />
            <Text style={styles.label}>{app}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        {channels.map(({ name, number }) => (
          <Pressable
            key={number}
            accessibilityRole="button"
            accessibilityLabel={name + ', channel ' + number}
            accessibilityHint="Use while watching live EON"
            onPress={() => tune(number)}
            style={({ pressed }) => [styles.channel, pressed && styles.pressed]}
          >
            <Image
              source={logos[number]}
              resizeMode="contain"
              style={styles.logo}
            />
            <Text style={styles.number}>{number}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 7 },
  app: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 48,
  },
  youtube: { backgroundColor: '#2b1d28', borderColor: '#4d2935' },
  spotify: { backgroundColor: '#112c28', borderColor: '#22453d' },
  label: { fontSize: 16, fontWeight: '600', color: '#edf4ff' },
  pressed: { opacity: 0.55 },
  channel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#edf3fa',
    minHeight: 56,
    paddingBottom: 4,
  },
  logo: { width: '100%', height: 36 },
  number: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34455d',
    fontVariant: ['tabular-nums'],
  },
})
