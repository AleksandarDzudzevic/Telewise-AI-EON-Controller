# Telewise mobile development build

Telewise controls an EON box and LG TV from iOS and Android on a trusted home network. It includes live channel and app shortcuts, a keyboard and a manual guide timer. Schedule search and voice input are still pending. There is no cloud account or bridge. Expo Go lacks the native discovery and TLS modules.

## Interface

Use the native mode selector to switch among Remote, Keyboard and TV. It uses a SwiftUI segmented picker on iOS and Material 3 segmented buttons on Android. The directional pad and rockers are custom React Native controls. The settings gear opens device controls and guide timing. The remote uses the system font, native text entry, a modal keypad and selection haptics where available.

## Build locally

Use Node 24 and run `npm ci` here. Run `npm test`, `npx tsc --noEmit` and `npm run lint` for offline checks. Run `npx expo export --platform ios --platform android` to check both JavaScript bundles. These checks cannot establish device compatibility.

- For iPhone, install the iOS platform in Xcode and CocoaPods on the Mac. Connect an unlocked phone by USB, trust the Mac and enable Developer Mode. Sign into your Apple account in Xcode and select your development team for signing. Run `npx expo run:ios --device`. If manual signing is needed, open the generated Telewise workspace in Xcode and select the Telewise target under Signing & Capabilities.
- For Android, install JDK 21 and the Android SDK, enable USB debugging and authorize the computer. Run `npx expo run:android --device`.
- On subsequent launches use `npx expo start --dev-client` with the phone on the same network. Regenerate the native projects when changing native configuration or dependencies. Keep signing settings and keys local.

## Xcode 26.3 compatibility

On the development Mac, run `node scripts/xcode-26.3.mjs` after `npm ci` and before the first iOS build. It adjusts one synchronous closure in the installed ExpoModulesJSI 58.0.24 source for Swift 6.2. It checks the exact dependency version and source before writing. Remove the workaround when the toolchain or dependency is upgraded.

If Xcode reports iOS 26.2 missing even after installation, compare `xcrun simctl runtime list` with `xcrun simctl runtime match list`. The tested SDK build 23C57 expected a different runtime from the installed 23C52. Only for this mismatch, with no existing user override, run the following in a subshell. The temporary mapping applies to other Xcode builds while active.

```sh
(
  set -e
  xcrun simctl runtime match set iphoneos26.2 23C52
  trap 'xcrun simctl runtime match set iphoneos26.2 --default' EXIT
  npx expo run:ios --device
)
```

If an earlier failed build cached an empty ExpoModulesJSI framework, use a fresh Derived Data directory for Telewise and rebuild. An unsigned device build verifies compilation only. Installing on a physical phone needs a valid local development identity and a trusted device.

## Real-device checklist

Repeat independently on each phone. Record the OS, build and pass or fail for each step. Keep PINs, keys and network addresses out of reports.

1. Allow local network access. Select the discovered EON box or enter its private IPv4 address. Tap **Pair phone** and enter the six characters displayed on the TV in the app. Tap **Confirm code**, then **Connect**. The Android TV Remote service must be available on ports 6467 and 6466.
2. Check all four arrows, OK, Back, Guide, digits, channel changes and play/pause. Record any buttons that EON ignores. OK on a past program can immediately start playback.
3. Navigate to YouTube and focus its search field. Open Keyboard on the phone. Hold Delete to remove an existing query. Type “Đoković poeni”, delete a few characters, edit the middle, then press Search. Check for repeated or missing characters. Use the Remote tab to go Home or Back to EON. Text is sent to the currently selected field. EON search is outside this test.
4. Disconnect, force quit, reopen and reconnect. Repeat after box sleep and wake. Check that the same address reconnects without a new code. Pair again if the box address or identity changes.
5. Enter the LG TV address, tap **Connect TV**, and approve the TV prompt. Verify volume, mute, unmute, input switching and reconnection. Test power off last with the physical remote nearby. Wake is still pending.

## Manual navigation trials

From live EON, open the settings gear and tap **Time a guide route** and choose Timeline or Channel and date. Use the same starting channel and known past program for both trials. Timing begins with your first remote key. Mark the correct highlight after checking title, channel and date on the TV. Press OK yourself and mark when the first picture appears. Note the timings and press count before tapping Done. The current trial is held in memory only. Stop on unexpected screens, PINs and purchase prompts. No commands are replayed automatically.

The keyboard assumes TV input appends at the end. It tracks only the edits sent during the current keyboard session. If you change the TV text separately, reopen Keyboard and hold Delete until the TV field is clear.

The phone stores a TLS identity and pins the paired box public key. The LG prototype uses unencrypted webOS WebSocket port 3000 and keeps its client key in secure storage. Use only on a trusted LAN. TVs requiring encrypted port 3001 need additional work. A ready connection does not confirm what is on screen. If either platform cannot control EON directly, pause before considering a bridge.

## Remote shortcuts

The YouTube and Spotify buttons request the installed Android TV apps through Android TV Remote app links. The box must support package launches. The protocol does not confirm that an app opened.

On live EON TV, tap N1 (10), RTS 1 (1), Arena Sport 1 (101), Arena Sport 2 (102) or Nova S (9). Wait for the box to tune before switching again. These shortcuts send digits without OK. Return to live EON first if you are in another app, a menu or search. Custom channel numbering may differ.

Channel numbers and logo images come from the [public Serbian EON guide](https://epg.sbb.rs/) on 25 December 2026. Logos belong to their respective owners. App icons use Font Awesome via Expo Vector Icons.

## Volume and channels

The left rocker changes volume one step per tap. Check the label under VOL for the active device. With an LG connection it sends volume commands directly to the TV. Otherwise it sends Android TV volume keys to the EON box. If the box has fixed audio output, connect the TV in the TV tab. The right rocker changes EON channels. Tap **123** to open the numeric keypad and use the close button to return to the remote.

## Recovering an iOS framework mismatch

If a Debug simulator build reports missing React Native debug symbols at link or launch after switching from Release, stop active builds. Run `node scripts/refresh-ios-frameworks.mjs Debug` here after installing pods. This runs React Native's own configuration scripts with the locally installed archives for React, its native dependencies, Hermes and Expo modules. Build with a fresh Derived Data path so Xcode embeds the matching frameworks. Use `Release` instead for a mismatched device release. The helper checks for both archives of each dependency before replacing any generated frameworks.
