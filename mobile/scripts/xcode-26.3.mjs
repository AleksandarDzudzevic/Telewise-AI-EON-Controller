// ExpoModulesJSI 58.0.24 uses a nonisolated(unsafe) local which Swift 6.2
// still diagnoses across assumeIsolated. That call is synchronous and
// nonescaping. Capture the address inside the same temporary allocation.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

if (process.platform !== 'darwin' ||
    !execFileSync('xcodebuild', ['-version'], { encoding: 'utf8' }).startsWith('Xcode 26.3\n')) {
  process.exit(0)
}
const root = new URL('../node_modules/expo-modules-jsi/', import.meta.url)
const version = JSON.parse(readFileSync(new URL('package.json', root))).version
if (version !== '58.0.24') throw Error('Recheck ExpoModulesJSI compatibility first')
const path = new URL('apple/Sources/ExpoModulesJSI/Runtime/Values/JavaScriptObject.swift', root)
const source = readFileSync(path, 'utf8')
const before = `      try JavaScriptActor.assumeIsolated {
        try encode(JavaScriptValue.Slot(slot), runtime)`
const after = `      let slotAddress = UInt(bitPattern: slot)
      try JavaScriptActor.assumeIsolated {
        let localSlot = UnsafeMutablePointer<facebook.jsi.Value>(bitPattern: slotAddress)!
        try encode(JavaScriptValue.Slot(localSlot), runtime)`
if (!source.includes(after)) {
  if (source.split(before).length !== 2) throw Error('Unexpected ExpoModulesJSI source')
  writeFileSync(path, source.replace(before, after))
}
