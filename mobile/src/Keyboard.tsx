import { colors as c } from './theme'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AppState,
  Pressable,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { liveEditor } from './typing'
import type { connect } from './box'

export function KeyboardPanel({
  remote,
}: {
  remote: Awaited<ReturnType<typeof connect>>
}) {
  const editor = useMemo(() => liveEditor(remote.key, remote.text), [remote])
  const [value, setValue] = useState('')
  const current = useRef('')
  const repeat = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  function stop() {
    clearInterval(repeat.current)
    repeat.current = undefined
  }
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        stop()
        editor.cancel()
        current.current = ''
        setValue('')
      }
    })
    return () => {
      sub.remove()
      stop()
      editor.cancel()
    }
  }, [editor])
  function change(next: string) {
    current.current = next
    setValue(next)
    editor.change(next)
  }
  function erase() {
    if (current.current)
      change(Array.from(current.current).slice(0, -1).join(''))
    else editor.eraseTV()
  }
  return (
    <View style={{ gap: 16 }}>
      <View style={s.row}>
        <Ionicons name="logo-youtube" color="#ff5362" size={32} />
        <Text style={s.title}>YouTube search</Text>
      </View>
      <Text style={s.copy}>
        Select the search field on your TV first. Your typing goes straight to
        the active field.
      </Text>
      <TextInput
        value={value}
        onChangeText={change}
        clearButtonMode="while-editing"
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={160}
        placeholder="Type here…"
        accessibilityLabel="Live TV keyboard"
        placeholderTextColor={c.muted}
        returnKeyType="search"
        onSubmitEditing={editor.search}
        style={s.input}
      />
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Backspace on TV"
          onPressIn={erase}
          onLongPress={() => {
            stop()
            repeat.current = setInterval(erase, 105)
          }}
          onPressOut={stop}
          style={s.button}
        >
          <Ionicons name="backspace-outline" size={22} color="white" />
          <Text style={s.label}>Delete</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={editor.search}
          style={[s.button, { backgroundColor: c.accent }]}
        >
          <Ionicons name="search" size={20} color={c.ink} />
          <Text style={[s.label, { color: c.ink }]}>Search</Text>
        </Pressable>
      </View>
      <Text style={s.copy}>
        Hold Delete to erase an earlier search, even if the phone field is
        empty.
      </Text>
    </View>
  )
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: 'white', fontSize: 23, fontWeight: '700' },
  copy: { color: c.secondary, fontSize: 15, lineHeight: 22 },
  label: { color: 'white', fontWeight: '600', fontSize: 16 },
  input: {
    fontSize: 20,
    padding: 16,
    backgroundColor: c.surface,
    borderRadius: 16,
    color: 'white',
    borderColor: c.accent,
    borderWidth: 1,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.elevated,
    borderRadius: 16,
    minHeight: 54,
  },
})
