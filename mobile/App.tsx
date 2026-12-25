import { ModePicker } from './src/ModePicker'
import { NumberPad } from './src/NumberPad'
import { colors as c } from './src/theme'
import { StatusBar } from 'expo-status-bar'
import { selectionAsync } from 'expo-haptics'
import Ionicons from '@expo/vector-icons/Ionicons'
import { RemoteControls } from './src/RemoteControls'
import { adjustVolume } from './src/volume'
import * as Store from 'expo-secure-store'
import { ShortcutsPanel } from './src/ShortcutsPanel'
import { KeyboardPanel } from './src/Keyboard'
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
      <Text style={[s.label, primary && { color: c.ink }]}>{title}</Text>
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
  const [manual, setManual] = useState(false)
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
    Store.getItemAsync('lastTV')
      .then((address) => {
        if (mounted && address && localAddress(address))
          setLG((old) => old || address)
      })
      .catch(() => {})
    const listener = discovery.addEventListener('serviceFound', (service) => {
      const addr = service.addresses.find(localAddress)
      if (addr && service.port === 6466) {
        setFound((old) => ({ ...old, [addr]: service.name }))
      }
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
    setNumbers(false)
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
    void selectionAsync().catch(() => {})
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
  const page = ready ? tab : 'Devices'
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.header}>
            <View>
              <Text style={s.wordmark}>
                {page === 'Devices' ? 'Devices' : 'Telewise'}
              </Text>
              <View style={s.statusRow}>
                <View
                  style={[
                    s.dot,
                    { backgroundColor: ready ? c.connected : c.muted },
                  ]}
                />
                <Text style={s.deviceText}>
                  {ready
                    ? 'EON Smart Box'
                    : status === 'Offline'
                      ? 'Not connected'
                      : status}
                </Text>
              </View>
            </View>
            {ready && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  page === 'Devices' ? 'Close settings' : 'Device settings'
                }
                onPress={() => setTab(tab === 'Devices' ? 'Remote' : 'Devices')}
                style={({ pressed }) => [
                  s.device,
                  pressed && { backgroundColor: c.pressed },
                ]}
              >
                <Ionicons
                  name={page === 'Devices' ? 'close' : 'settings-outline'}
                  color={c.primary}
                  size={23}
                />
              </Pressable>
            )}
          </View>
          {page !== 'Devices' && (
            <View style={s.mode}>
              <ModePicker value={page} onChange={setTab} />
            </View>
          )}
          <ScrollView
            key={page}
            contentContainerStyle={[
              s.content,
              page === 'Remote' && { justifyContent: 'space-evenly' },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {page === 'Devices' && (
              <>
                <View style={s.card}>
                  <Text style={s.title}>
                    {ready ? 'EON Smart Box' : 'Connect to EON'}
                  </Text>
                  {!!note && <Text style={s.hint}>{note}</Text>}
                  {status === 'Offline' ? (
                    <>
                      {Object.entries(found).map(([address, name]) => (
                        <Pressable
                          key={address}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: ip === address }}
                          accessibilityLabel={name + ' ' + address}
                          onPress={() => {
                            setIP(address)
                            setManual(false)
                          }}
                          style={({ pressed }) => [
                            s.boxRow,
                            pressed && { backgroundColor: c.pressed },
                          ]}
                        >
                          <Ionicons
                            name="tv-outline"
                            size={24}
                            color={c.primary}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={s.label}>{name}</Text>
                            <Text style={s.hint}>{address}</Text>
                          </View>
                          <Ionicons
                            name={
                              ip === address
                                ? 'checkmark-circle'
                                : 'ellipse-outline'
                            }
                            color={ip === address ? c.accent : c.muted}
                            size={24}
                          />
                        </Pressable>
                      ))}
                      {Object.keys(found).length > 0 && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ expanded: manual }}
                          onPress={() => setManual(!manual)}
                          style={s.manual}
                        >
                          <Text style={s.caption}>
                            {manual
                              ? 'Hide manual entry'
                              : 'Enter address manually'}
                          </Text>
                          <Ionicons
                            name={manual ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color={c.secondary}
                          />
                        </Pressable>
                      )}
                      {(manual ||
                        !Object.keys(found).length ||
                        (ip !== '' && !found[ip])) && (
                        <TextInput
                          style={s.input}
                          accessibilityLabel="Box IP address"
                          placeholder="Box IP address"
                          placeholderTextColor={c.muted}
                          keyboardType={
                            Platform.OS === 'ios'
                              ? 'numbers-and-punctuation'
                              : 'numeric'
                          }
                          value={ip}
                          onChangeText={setIP}
                        />
                      )}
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
                            placeholderTextColor={c.muted}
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

                {ready && !trial && (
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
                            onPress: () => {
                              setTab('Remote')
                              setTrial({ route: 'Timeline', keys: [] })
                            },
                          },
                          {
                            text: 'Channel and date',
                            onPress: () => {
                              setTab('Remote')
                              setTrial({ route: 'Channel and date', keys: [] })
                            },
                          },
                          { text: 'Cancel', style: 'cancel' },
                        ],
                      )
                    }
                  >
                    <Ionicons
                      name="stopwatch-outline"
                      size={17}
                      color={c.muted}
                    />
                    <Text style={s.caption}>Time a guide route</Text>
                  </Pressable>
                )}
                {!ready && (
                  <Text style={s.hint}>
                    Select your box and tap Connect. Use Pair phone the first
                    time.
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
                <RemoteControls
                  send={send}
                  tvReady={tvReady}
                  numbers={numbers}
                  toggleNumbers={() => setNumbers(!numbers)}
                  volume={(direction) => {
                    void selectionAsync().catch(() => {})
                    if (box.current)
                      adjustVolume(
                        direction,
                        tvReady ? tv.current : null,
                        box.current,
                      )
                  }}
                />
                {numbers && (
                  <NumberPad close={() => setNumbers(false)} send={send} />
                )}
                {trial && (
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
                <Text style={s.title}>LG TV</Text>
                <Text style={s.hint}>
                  {tvReady
                    ? 'Remote volume controls the LG TV.'
                    : 'Connect to control TV volume directly from the remote.'}
                </Text>
                <Text style={s.hint}>{tvStatus} · Trusted home Wi-Fi only</Text>
                {!tvReady && (
                  <>
                    <TextInput
                      style={s.input}
                      accessibilityLabel="TV IP address"
                      placeholder="TV IP address"
                      placeholderTextColor={c.muted}
                      keyboardType="decimal-pad"
                      editable={!tvReady && !tvBusy}
                      value={lg}
                      onChangeText={setLG}
                    />
                  </>
                )}
                <Button
                  primary={!tvReady}
                  title={tvReady ? 'Disconnect TV' : 'Connect TV'}
                  disabled={tvBusy || !localAddress(lg)}
                  run={async () => {
                    tv.current?.close()
                    if (tvReady) return
                    setTVBusy(true)
                    setTVStatus('Connecting')
                    try {
                      let saved = false
                      tv.current = await connectTV(lg, (msg, ok) => {
                        setTVBusy(!ok && msg === 'Approve Telewise on the TV')
                        setTVStatus(msg)
                        setTVReady(ok)
                        if (ok && !saved) {
                          saved = true
                          Store.setItemAsync('lastTV', lg).catch(() => {})
                        }
                      })
                    } catch {
                      setTVBusy(false)
                      setTVStatus('Unable to connect')
                    }
                  }}
                />
                {tvReady && (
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
                )}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
const s = StyleSheet.create({
  boxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: c.elevated,
  },
  manual: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  page: { flex: 1, backgroundColor: c.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 10,
    width: '100%',
    maxWidth: 490,
    alignSelf: 'center',
  },
  wordmark: {
    fontSize: 29,
    fontWeight: '700',
    letterSpacing: -1,
    color: c.primary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 4,
  },
  device: {
    height: 46,
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 25,
    backgroundColor: c.surface,
  },
  deviceText: { fontSize: 14, color: c.secondary, fontWeight: '500' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  mode: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 18,
    marginVertical: 4,
  },
  content: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 18,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    flexGrow: 1,
  },
  caption: { color: c.secondary, fontSize: 15, fontWeight: '500' },
  lab: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  card: { padding: 16, gap: 10, borderRadius: 20, backgroundColor: c.surface },
  title: { color: 'white', fontSize: 19, fontWeight: '600' },
  hint: { color: c.secondary, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8 },
  btn: {
    backgroundColor: c.elevated,
    borderRadius: 13,
    minHeight: 48,
    minWidth: 46,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  primary: { backgroundColor: c.accent },
  label: { color: 'white', fontSize: 16, fontWeight: '600' },
  input: {
    color: '#fff',
    padding: 13,
    borderWidth: 1,
    borderColor: c.stroke,
    borderRadius: 12,
    fontSize: 16,
  },
})
