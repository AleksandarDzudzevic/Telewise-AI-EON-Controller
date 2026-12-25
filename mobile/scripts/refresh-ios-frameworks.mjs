// After a pod reinstall the configuration markers can be missing even
// though the prebuilt frameworks are still Release. Run only between builds.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const mode = process.argv[2]
if (!['Debug', 'Release'].includes(mode))
  throw Error('Specify Debug or Release')
const pods = fileURLToPath(new URL('../ios/Pods/', import.meta.url))
const rn = fileURLToPath(
  new URL('../node_modules/react-native/', import.meta.url),
)
const version = JSON.parse(readFileSync(join(rn, 'package.json'))).version
const hermes = readdirSync(join(pods, 'hermes-engine-artifacts'))
  .map((name) => /^hermes-ios-([\d.]+)-debug\.tar\.gz$/.exec(name)?.[1])
  .filter(Boolean)
if (hermes.length !== 1) throw Error('Expected one installed Hermes version')
const frameworks = [
  [
    'ReactNativeCore',
    'reactnative-core',
    version,
    'scripts/replace-rncore-version.js',
  ],
  [
    'ReactNativeDependencies',
    'reactnative-dependencies',
    version,
    'third-party-podspecs/replace_dependencies_version.js',
  ],
  [
    'hermes-engine',
    'hermes-ios',
    hermes[0],
    'sdks/hermes-engine/utils/replace_hermes_version.js',
  ],
]
for (const [dir, prefix, v, script] of frameworks) {
  for (const flavor of ['debug', 'release']) {
    const archive = join(
      pods,
      dir + '-artifacts',
      prefix + '-' + v + '-' + flavor + '.tar.gz',
    )
    if (!existsSync(archive) || !existsSync(join(rn, script)))
      throw Error('Install matching pods first: ' + dir)
  }
}
const expoSwap = join(
  rn,
  '../expo-modules-autolinking/scripts/ios/replace-xcframework.js',
)
const expoPods = readdirSync(pods).filter(
  (name) =>
    name.startsWith('Expo') &&
    existsSync(join(pods, name, 'artifacts', name + '-debug.tar.gz')),
)
for (const name of expoPods) {
  if (
    !existsSync(expoSwap) ||
    !existsSync(join(pods, name, 'artifacts', name + '-release.tar.gz'))
  )
    throw Error('Install matching Expo pods first: ' + name)
}
for (const config of [mode === 'Debug' ? 'Release' : 'Debug', mode]) {
  for (const [, , v, script] of frameworks) {
    execFileSync(
      process.execPath,
      [join(rn, script), '-c', config, '-r', v, '-p', pods],
      { cwd: pods, stdio: 'inherit' },
    )
  }
  for (const name of expoPods) {
    execFileSync(
      process.execPath,
      [
        expoSwap,
        '-c',
        config.toLowerCase(),
        '-m',
        name,
        '-x',
        join(pods, name),
      ],
      { cwd: pods, stdio: 'inherit' },
    )
  }
}
