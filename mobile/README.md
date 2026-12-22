# Telewise mobile development build

This Phase 2 prototype tests direct control from iOS and Android on a trusted home network. It does not yet include the schedule, shortcuts or voice input. There is no cloud account or bridge. Expo Go lacks the native discovery and TLS modules.

## Build locally

Use Node 24 and run `npm ci` here. Run `npm test`, `npx tsc --noEmit` and `npm run lint` for offline checks. Run `npx expo export --platform ios --platform android` to check both JavaScript bundles. These checks cannot establish device compatibility.

- For iPhone, install the iOS platform in Xcode and CocoaPods on the Mac. Connect an unlocked phone by USB, trust the Mac and enable Developer Mode. Sign into your Apple account in Xcode and select your development team for signing. Run `npx expo run:ios --device`. If manual signing is needed, open the generated Telewise workspace in Xcode and select the Telewise target under Signing & Capabilities.
- For Android, install JDK 21 and the Android SDK, enable USB debugging and authorize the computer. Run `npx expo run:android --device`.
- On subsequent launches use `npx expo start --dev-client` with the phone on the same network. Regenerate the native projects when changing native configuration or dependencies. Keep signing settings and keys local.

## Real-device checklist

Repeat independently on each phone. Record the OS, build and pass or fail for each step. Keep PINs, keys and network addresses out of reports.

1. Allow local network access. Select the discovered EON box or enter its private IPv4 address. Tap **Pair phone** and enter the six characters displayed on the TV in the app. Tap **Confirm code**, then **Connect**. The Android TV Remote service must be available on ports 6467 and 6466.
2. Check all four arrows, OK, Back, Guide, digits, channel changes and play/pause. Record any buttons that EON ignores. OK on a past program can immediately start playback.
3. Navigate to YouTube, focus its search field and send a short phrase such as “Đoković”. Verify the displayed text and use Home or Back to return to EON. Text is sent to the currently selected field. EON search is outside this test.
4. Disconnect, force quit, reopen and reconnect. Repeat after box sleep and wake. Check that the same address reconnects without a new code. Pair again if the box address or identity changes.
5. Enter the LG TV address, tap **Connect TV**, and approve the TV prompt. Verify volume, mute, unmute, input switching and reconnection. Test power off last with the physical remote nearby. Wake is still pending.

The phone stores a TLS identity and pins the paired box public key. The LG prototype uses unencrypted webOS WebSocket port 3000 and keeps its client key in secure storage. Use only on a trusted LAN. TVs requiring encrypted port 3001 need additional work. A ready connection does not confirm what is on screen. If either platform cannot control EON directly, pause before considering a bridge.
