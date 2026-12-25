import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { colors as c } from './theme'
import { selectionAsync } from 'expo-haptics'

export function NumberPad({
  close,
  send,
}: {
  close: () => void
  send: (key: number) => void
}) {
  function digit(n: number) {
    return (
      <Pressable
        key={n}
        accessibilityRole="button"
        accessibilityLabel={String(n)}
        style={({ pressed }) => [
          s.key,
          pressed && { backgroundColor: c.pressed },
        ]}
        onPress={() => {
          void selectionAsync().catch(() => {})
          send(n + 7)
        }}
      >
        <Text style={s.digit}>{n}</Text>
      </Pressable>
    )
  }
  return (
    <Modal
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      allowSwipeDismissal
      onRequestClose={close}
    >
      <View style={s.sheet}>
        <View style={s.head}>
          <Text style={s.title}>Channel keypad</Text>
          <Pressable
            accessibilityLabel="Close keypad"
            accessibilityRole="button"
            style={s.close}
            onPress={close}
          >
            <Ionicons name="close" size={24} color={c.primary} />
          </Pressable>
        </View>
        {[[1, 2, 3], [4, 5, 6], [7, 8, 9], [0]].map((row) => (
          <View key={row[0]} style={s.row}>
            {row.map(digit)}
          </View>
        ))}
      </View>
    </Modal>
  )
}
const s = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: c.background,
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    alignItems: 'center',
  },
  head: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: { fontSize: 23, fontWeight: '700', color: c.primary },
  close: {
    backgroundColor: c.surface,
    borderRadius: 26,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  key: {
    flex: 1,
    maxWidth: '31%',
    height: 72,
    backgroundColor: c.elevated,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    color: c.primary,
    fontSize: 28,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
})
