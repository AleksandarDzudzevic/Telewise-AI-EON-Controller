import { useEffect, useRef, useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import * as discovery from '@inthepocket/react-native-service-discovery'
import { connect, type Status } from './src/box'
import { actions, connectTV } from './src/lg'
import { localAddress } from './src/wire'

function Button({
  title,
  run,
  disabled = false,
  primary = false,
}: {
  title: string
  run: () => void
  disabled?: boolean
  primary?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={run}
      style={({ pressed }) => [
        s.btn,
        primary && s.primary,
        { opacity: disabled ? 0.4 : pressed ? 0.65 : 1 },
      ]}
    >
      <Text style={[s.label, primary && { color: '#09251d' }]}>{title}</Text>
    </Pressable>
  )
}
export default function App() {
  const [ip, setIP] = useState(''),
    [lg, setLG] = useState(''),
    [pin, setPin] = useState(''),
    [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status>('Offline'),
    [note, setNote] = useState('')
  const [tvStatus, setTVStatus] = useState('Offline'),
    [tvReady, setTVReady] = useState(false)
  const [tvBusy, setTVBusy] = useState(false)
  const [found, setFound] = useState<Record<string, string>>({})
  const box = useRef<Awaited<ReturnType<typeof connect>> | null>(null)
  const tv = useRef<Awaited<ReturnType<typeof connectTV>> | null>(null)
  const session = useRef(0)
  useEffect(() => {
    const listener = discovery.addEventListener('serviceFound', (service) => {
      const addr = service.addresses.find(localAddress)
      if (addr && service.port === 6466)
        setFound((old) => ({ ...old, [addr]: service.name }))
    })
    discovery
      .startSearch('androidtvremote2')
      .catch(() => setNote('Enter the box address manually'))
    return () => {
      session.current++
      listener.remove()
      discovery.stopSearch('androidtvremote2').catch(() => {})
      box.current?.close()
      tv.current?.close()
    }
  }, [])
  async function start(pair: boolean) {
    box.current?.close()
    const token = ++session.current
    setPin('')
    setNote('')
    setStatus('Connecting')
    try {
      const client = await connect(ip, pair, (state, info) => {
        if (token !== session.current) return
        setStatus(state)
        setNote(info ?? '')
        if (state === 'Offline') setPin('')
      }, () => token !== session.current)
      if (token === session.current) box.current = client
      else client.close()
    } catch {
      if (token !== session.current) return
      setStatus('Offline')
      setNote('Check the address and pair this phone first.')
    }
  }
  const ready = status === 'Ready'
  function keys(list: Record<string, number>) {
    return (
      <View style={s.row}>
        {Object.entries(list).map(([title, id]) => (
          <Button
            key={title}
            title={title}
            disabled={!ready}
            run={() => box.current?.key(id)}
          />
        ))}
      </View>
    )
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={s.brand}>TELEWISE / DEVICE TEST</Text>
            <Text style={s.heading}>Living room</Text>
            <View style={s.card}>
              <Text style={s.title}>EON Smart Box</Text>
              <Text style={s.hint}>
                {status} {note}
              </Text>
              {status === 'Offline' ? (
                <>
                  {Object.entries(found).map(([address, name]) => (
                    <Button
                      key={address}
                      title={name + '  ·  ' + address}
                      run={() => setIP(address)}
                    />
                  ))}
                  <TextInput
                    style={s.input}
                    accessibilityLabel="Box address"
                    placeholder="Box IP address"
                    placeholderTextColor="#9badc4"
                    keyboardType="decimal-pad"
                    value={ip}
                    onChangeText={setIP}
                  />
                  <View style={s.row}>
                    <Button
                      title="Pair phone"
                      primary
                      disabled={!localAddress(ip)}
                      run={() => start(true)}
                    />
                    <Button
                      title="Connect"
                      disabled={!localAddress(ip)}
                      run={() => start(false)}
                    />
                  </View>
                </>
              ) : (
                <>
                  {status === 'Enter TV code' && (
                    <>
                      <TextInput
                        style={s.input}
                        placeholder="6 characters"
                        placeholderTextColor="#9badc4"
                        maxLength={6}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        value={pin}
                        onChangeText={setPin}
                      />
                      <Button
                        title="Confirm code"
                        primary
                        disabled={pin.length !== 6}
                        run={() =>
                          box.current
                            ?.confirm(pin)
                            .catch(() =>
                              setNote('Check the six characters on screen'),
                            )
                        }
                      />
                    </>
                  )}
                  <Button
                    title={ready ? 'Disconnect' : 'Cancel'}
                    run={() => {
                      session.current++
                      box.current?.close()
                      setPin('')
                      setNote('')
                      setStatus('Offline')
                    }}
                  />
                </>
              )}
            </View>
            <View style={s.card}>
              {keys({ Back: 4, '↑': 19, Home: 3 })}
              {keys({ '←': 21, OK: 23, '→': 22 })}
              {keys({ 'CH −': 167, '↓': 20, 'CH +': 166 })}
              {keys({ 'Play / pause': 85, Guide: 172 })}
              <ScrollView horizontal>
                <View style={s.row}>
                  {Array.from({ length: 10 }, (_, i) => (
                    <Button
                      key={i}
                      title={String(i)}
                      disabled={!ready}
                      run={() => box.current?.key(7 + i)}
                    />
                  ))}
                </View>
              </ScrollView>
            </View>
            <View style={s.card}>
              <Text style={s.title}>YouTube</Text>
              <Text style={s.hint}>
                Select Search on the box first. Text goes to the active field.
              </Text>
              <TextInput
                style={s.input}
                placeholder="Search phrase"
                placeholderTextColor="#9badc4"
                value={query}
                onChangeText={setQuery}
                maxLength={160}
              />
              <Button
                title="Send text"
                disabled={!ready || !query.trim()}
                run={() => box.current?.text(query)}
              />
            </View>
            <View style={s.card}>
              <Text style={s.title}>LG webOS</Text>
              <Text style={s.hint}>{tvStatus} · Trusted home Wi-Fi only</Text>
              <TextInput
                style={s.input}
                placeholder="TV IP address"
                placeholderTextColor="#9badc4"
                keyboardType="decimal-pad"
                editable={!tvReady && !tvBusy}
                value={lg}
                onChangeText={setLG}
              />
              <Button
                title={tvReady ? 'Disconnect TV' : 'Connect TV'}
                disabled={tvBusy || !localAddress(lg)}
                run={async () => {
                  tv.current?.close()
                  if (tvReady) return
                  setTVBusy(true)
                  setTVStatus('Connecting')
                  try {
                    tv.current = await connectTV(lg, (msg, ok) => {
                      setTVBusy(!ok && msg === 'Approve Telewise on the TV')
                      setTVStatus(msg)
                      setTVReady(ok)
                    })
                  } catch {
                    setTVBusy(false)
                    setTVStatus('Unable to connect')
                  }
                }}
              />
              <View style={[s.row, { flexWrap: 'wrap' }]}>
                {(Object.keys(actions) as (keyof typeof actions)[]).map((a) => (
                  <Button
                    key={a}
                    title={a}
                    disabled={!tvReady}
                    run={() => {
                      const target = tv.current
                      if (a !== 'Power off') return target?.send(a)
                      Alert.alert('Turn off the TV?', 'Use the TV remote to turn it back on.', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: a, style: 'destructive', onPress: () => target?.send(a) },
                      ])
                    }}
                  />
                ))}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0b1321' },
  content: {
    padding: 20,
    gap: 14,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    color: '#75e8be',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: '700',
  },
  heading: { fontSize: 32, color: 'white', fontWeight: '700' },
  card: { padding: 16, gap: 10, borderRadius: 20, backgroundColor: '#152135' },
  title: { color: 'white', fontSize: 19, fontWeight: '600' },
  hint: { color: '#b2c3d7', lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8 },
  btn: {
    backgroundColor: '#263952',
    borderRadius: 13,
    minHeight: 48,
    minWidth: 46,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  primary: { backgroundColor: '#75e8be' },
  label: { color: 'white', fontSize: 16, fontWeight: '600' },
  input: {
    color: '#fff',
    padding: 13,
    borderWidth: 1,
    borderColor: '#455d79',
    borderRadius: 12,
    fontSize: 16,
  },
})
