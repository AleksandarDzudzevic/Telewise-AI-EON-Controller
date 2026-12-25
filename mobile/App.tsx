import Ionicons from '@expo/vector-icons/Ionicons'
import type { DimensionValue } from 'react-native'
import * as Store from 'expo-secure-store'
import { ShortcutsPanel } from './src/ShortcutsPanel'
import { KeyboardPanel } from './src/Keyboard'
type IconName = keyof typeof Ionicons.glyphMap
type Trial = {
  route: string
  keys: number[]
  first?: number
  highlight?: number
  end?: number
}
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
    [pin, setPin] = useState('')
  const [tab, setTab] = useState<'Remote' | 'Keyboard' | 'TV' | 'Devices'>(
    'Remote',
  )
  const [trial, setTrial] = useState<Trial | null>(null)
  const [numbers, setNumbers] = useState(false)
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
    let mounted = true
    Store.getItemAsync('lastBox')
      .then((address) => {
        if (mounted && address && localAddress(address))
          setIP((old) => old || address)
      })
      .catch(() => {})
    const listener = discovery.addEventListener('serviceFound', (service) => {
      const addr = service.addresses.find(localAddress)
      if (addr && service.port === 6466)
        setFound((old) => ({ ...old, [addr]: service.name }))
    })
    discovery
      .startSearch('androidtvremote2')
      .catch(() => setNote('Enter the box address manually'))
    return () => {
      mounted = false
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
    setTrial(null)
    setStatus('Connecting')
    try {
      const client = await connect(
        ip,
        pair,
        (state, info) => {
          if (token !== session.current) return
          if (state === 'Ready') {
            setTab('Remote')
            Store.setItemAsync('lastBox', ip).catch(() => {})
          }
          setStatus(state)
          setNote(info ?? '')
          if (state === 'Offline') setPin('')
        },
        () => token !== session.current,
      )
      if (token === session.current) box.current = client
      else client.close()
    } catch {
      if (token !== session.current) return
      setStatus('Offline')
      setNote('Check the address and pair this phone first.')
    }
  }
  const ready = status === 'Ready'
  function send(id: number) {
    if (!ready) return
    box.current?.key(id)
    if (trial && trial.end === undefined) {
      const now = Date.now()
      setTrial({
        ...trial,
        first: trial.first ?? now,
        keys: [...trial.keys, id],
      })
    }
  }
  function key(name: IconName, label: string, id: number, caption = false) {
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={!ready}
        onPress={() => send(id)}
        style={({ pressed }) => [s.key, pressed && s.pressed]}
      >
        <Ionicons name={name} size={25} color="#eaf3ff" />
        {caption && <Text style={s.caption}>{label}</Text>}
      </Pressable>
    )
  }
  const page = ready ? tab : 'Devices'
  const tabs = ['Remote', 'Keyboard', 'TV'] as const
  const icons = [
    'game-controller-outline',
    'keypad-outline',
    'tv-outline',
  ] as const
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.header}>
            <View style={s.row}>
              <Ionicons name="radio" size={25} color="#75edcf" />
              <Text style={s.wordmark}>Telewise</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Device settings"
              onPress={() => setTab(tab === 'Devices' ? 'Remote' : 'Devices')}
              style={s.device}
            >
              <View
                style={[
                  s.dot,
                  { backgroundColor: ready ? '#75edcf' : '#f4b967' },
                ]}
              />
              <Text style={s.deviceText}>{ready ? 'EON' : 'Devices'}</Text>
              <Ionicons name="chevron-down" color="#adbed0" size={15} />
            </Pressable>
          </View>
          <ScrollView
            key={page}
            contentContainerStyle={s.content}
            keyboardShouldPersistTaps="handled"
          >
            {page === 'Devices' && (
              <>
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
                          disabled={!localAddress(ip)}
                          run={() => start(true)}
                        />
                        <Button
                          title="Connect"
                          primary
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
                {ready && (
                  <Button
                    title="Return to remote"
                    primary
                    run={() => setTab('Remote')}
                  />
                )}
                {!ready && (
                  <Text style={s.hint}>
                    Already paired? Select your box and tap Connect. Pair phone
                    is only needed for a new device.
                  </Text>
                )}
              </>
            )}
            {page === 'Remote' && (
              <>
                {!trial && (
                  <ShortcutsPanel
                    launch={(app) => {
                      if (!box.current?.launch(app))
                        Alert.alert(
                          'App launch unavailable',
                          'This connection does not support Android TV app links.',
                        )
                    }}
                    tune={(number) => box.current?.tune(number)}
                  />
                )}
                <View style={s.row}>
                  {key('arrow-undo-outline', 'Back', 4, true)}
                  {key('home-outline', 'Home', 3, true)}
                  {key('list-outline', 'Guide', 172, true)}
                </View>
                <View style={s.pad}>
                  {(
                    [
                      ['up', 19, 0, 32, 'chevron-up'],
                      ['left', 21, 32, 0, 'chevron-back'],
                      ['right', 22, 32, 64, 'chevron-forward'],
                      ['down', 20, 64, 32, 'chevron-down'],
                    ] as const
                  ).map(([direction, id, top, left, icon]) => (
                    <Pressable
                      key={id}
                      accessibilityLabel={direction}
                      accessibilityRole="button"
                      onPress={() => send(id)}
                      style={({ pressed }) => [
                        s.direction,
                        {
                          top: (top + '%') as DimensionValue,
                          left: (left + '%') as DimensionValue,
                        },
                        pressed && s.pressed,
                      ]}
                    >
                      <Ionicons name={icon} size={32} color="#daebff" />
                    </Pressable>
                  ))}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="OK"
                    onPress={() => send(23)}
                    style={({ pressed }) => [
                      s.ok,
                      pressed && { opacity: 0.65 },
                    ]}
                  >
                    <Text style={s.okText}>OK</Text>
                  </Pressable>
                </View>
                <View style={s.row}>
                  {key('play-back-outline', 'Rewind', 89)}
                  {key('pause-outline', 'Play or pause', 85)}
                  {key('play-forward-outline', 'Forward', 90)}
                </View>
                <View style={s.row}>
                  {key('remove', 'Channel down', 167)}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setNumbers(!numbers)}
                    style={s.numbers}
                  >
                    <Ionicons name="keypad-outline" size={20} color="#75edcf" />
                    <Text style={s.label}>{numbers ? 'Hide' : 'Channels'}</Text>
                  </Pressable>
                  {key('add', 'Channel up', 166)}
                </View>
                {numbers && (
                  <View style={s.card}>
                    {[[1, 2, 3], [4, 5, 6], [7, 8, 9], [0]].map((row) => (
                      <View key={row[0]} style={s.row}>
                        {row.map((n) => (
                          <Button
                            key={n}
                            title={String(n)}
                            run={() => send(7 + n)}
                          />
                        ))}
                      </View>
                    ))}
                  </View>
                )}
                {!trial ? (
                  <Pressable
                    accessibilityRole="button"
                    style={s.lab}
                    onPress={() =>
                      Alert.alert(
                        'Time a guide route',
                        'Choose a route from live EON. Timing starts on your first remote button. Mark the correct program before pressing OK yourself.',
                        [
                          {
                            text: 'Timeline',
                            onPress: () =>
                              setTrial({ route: 'Timeline', keys: [] }),
                          },
                          {
                            text: 'Channel and date',
                            onPress: () =>
                              setTrial({ route: 'Channel and date', keys: [] }),
                          },
                          { text: 'Cancel', style: 'cancel' },
                        ],
                      )
                    }
                  >
                    <Ionicons
                      name="stopwatch-outline"
                      size={17}
                      color="#99acc3"
                    />
                    <Text style={s.caption}>Time a guide route</Text>
                  </Pressable>
                ) : (
                  <View style={s.card}>
                    <Text style={s.label}>
                      {trial.route} · {trial.keys.length} presses
                    </Text>
                    <Text style={s.hint}>
                      {!trial.first
                        ? 'Use the remote to start'
                        : !trial.highlight
                          ? 'Mark only when the right program is highlighted.'
                          : 'Highlight in ' +
                            ((trial.highlight - trial.first) / 1000).toFixed(
                              1,
                            ) +
                            ' s' +
                            (trial.end
                              ? ' · Picture in ' +
                                ((trial.end - trial.first) / 1000).toFixed(1) +
                                ' s'
                              : ' · Press OK yourself when ready.')}
                    </Text>
                    {trial.first && !trial.end && (
                      <Button
                        primary
                        title={
                          trial.highlight
                            ? 'Picture visible'
                            : 'Correct program highlighted'
                        }
                        run={() =>
                          setTrial({
                            ...trial,
                            [trial.highlight ? 'end' : 'highlight']: Date.now(),
                          })
                        }
                      />
                    )}
                    <Button
                      title={trial.end ? 'Done' : 'Stop test'}
                      run={() => setTrial(null)}
                    />
                  </View>
                )}
              </>
            )}
            {page === 'Keyboard' && box.current && (
              <KeyboardPanel remote={box.current} />
            )}
            {(page === 'TV' || (!ready && page === 'Devices')) && (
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
                  {(Object.keys(actions) as (keyof typeof actions)[]).map(
                    (a) => (
                      <Button
                        key={a}
                        title={a}
                        disabled={!tvReady}
                        run={() => {
                          const target = tv.current
                          if (a !== 'Power off') return target?.send(a)
                          Alert.alert(
                            'Turn off the TV?',
                            'Use the TV remote to turn it back on.',
                            [
                              { text: 'Cancel', style: 'cancel' },
                              {
                                text: a,
                                style: 'destructive',
                                onPress: () => target?.send(a),
                              },
                            ],
                          )
                        }}
                      />
                    ),
                  )}
                </View>
              </View>
            )}
          </ScrollView>
          {ready && (
            <View style={s.nav}>
              {tabs.map((name, i) => (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: page === name }}
                  key={name}
                  onPress={() => setTab(name)}
                  style={[
                    s.navItem,
                    page === name && { backgroundColor: '#183632' },
                  ]}
                >
                  <Ionicons
                    name={icons[i]}
                    size={22}
                    color={page === name ? '#75edcf' : '#99acc3'}
                  />
                  <Text
                    style={[s.caption, page === name && { color: '#75edcf' }]}
                  >
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0b111c' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  wordmark: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -1,
    color: '#eef4ff',
  },
  device: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 24,
    backgroundColor: '#172230',
  },
  deviceText: { fontWeight: '600', color: '#dce8f8', fontSize: 14 },
  dot: { height: 7, width: 7, borderRadius: 4 },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
    justifyContent: 'center',
  },
  key: {
    minHeight: 58,
    flex: 1,
    backgroundColor: '#1a2637',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    paddingVertical: 10,
    gap: 5,
  },
  pad: {
    alignSelf: 'center',
    width: '73%',
    maxWidth: 268,
    aspectRatio: 1,
    borderRadius: 300,
    backgroundColor: '#1b293b',
    borderWidth: 2,
    borderColor: '#304358',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  direction: {
    position: 'absolute',
    width: '36%',
    height: '36%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 80,
  },
  ok: {
    width: '35%',
    aspectRatio: 1,
    borderRadius: 100,
    backgroundColor: '#75edcf',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderColor: '#101c27',
  },
  okText: { fontSize: 23, fontWeight: '700', color: '#0a3029' },
  numbers: {
    flex: 2,
    minHeight: 58,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a2637',
    borderRadius: 20,
  },
  pressed: { backgroundColor: '#3a5269' },
  caption: { color: '#afc0d6', fontSize: 13, fontWeight: '500' },
  nav: {
    flexDirection: 'row',
    backgroundColor: '#111c2a',
    padding: 6,
    borderRadius: 26,
    marginHorizontal: 16,
    marginBottom: 6,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 20,
  },
  lab: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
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
