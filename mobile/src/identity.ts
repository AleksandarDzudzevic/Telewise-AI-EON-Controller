import forge from 'node-forge'
import { getRandomValues } from 'expo-crypto'
import { Buffer } from 'buffer'
import Tcp from 'react-native-tcp-socket'

export const aliases = {
  androidKeyStore: 'AndroidKeyStore',
  certAlias: 'telewiseCert',
  keyAlias: 'telewiseKey',
}
let preparing: Promise<Awaited<ReturnType<typeof prepareIdentity>>> | undefined

export function identity() {
  // Share work across rapid cancel/retry taps. Never cache the PEM after setup.
  preparing ??= prepareIdentity().finally(() => {
    preparing = undefined
  })
  return preparing
}
async function prepareIdentity() {
  if (await Tcp.hasIdentity(aliases)) return aliases
  const entropy = (n: number) =>
    Buffer.from(getRandomValues(new Uint8Array(n))).toString('latin1')
  Object.assign(forge.random, {
    seedFileSync: entropy,
    seedFile: (n: number, callback: (err: null, bytes: string) => void) =>
      callback(null, entropy(n)),
  })
  const keys = await new Promise<forge.pki.rsa.KeyPair>((resolve, reject) =>
    forge.pki.rsa.generateKeyPair({ bits: 2048, workers: 0 }, (err, pair) =>
      err ? reject(err) : resolve(pair),
    ),
  )
  const cert = forge.pki.createCertificate()
  cert.publicKey = keys.publicKey
  cert.serialNumber =
    '01' + Buffer.from(getRandomValues(new Uint8Array(15))).toString('hex')
  cert.validity.notBefore = new Date(Date.now() - 60000)
  cert.validity.notAfter = new Date()
  cert.validity.notAfter.setFullYear(cert.validity.notAfter.getFullYear() + 5)
  const attrs = [{ name: 'commonName', value: 'Telewise' }]
  cert.setSubject(attrs)
  cert.setIssuer(attrs)
  cert.sign(keys.privateKey, forge.md.sha256.create())
  return {
    ...aliases,
    cert: forge.pki.certificateToPem(cert),
    key: forge.pki.privateKeyInfoToPem(
      forge.pki.wrapRsaPrivateKey(forge.pki.privateKeyToAsn1(keys.privateKey)),
    ),
  }
}
export function publicKey(cert: { modulus: string; exponent: string }) {
  return [cert.modulus, cert.exponent]
    .map((value) => {
      const hex = value.replace(/^0x/i, '').replace(/^0+/, '')
      if (!/^[a-f\d]+$/i.test(hex)) throw Error('Missing peer identity')
      return Buffer.from(hex.length % 2 ? '0' + hex : hex, 'hex')
    })
    .reduce((a, b) => Buffer.concat([a, b]))
}
export function proof(client: Buffer, peer: Buffer, code: string) {
  if (!/^[a-f\d]{6}$/i.test(code))
    throw Error('Enter the six characters shown on TV')
  const input = Buffer.concat([client, peer, Buffer.from(code.slice(2), 'hex')])
  const hash = forge.md.sha256
    .create()
    .update(input.toString('latin1'))
    .digest()
    .toHex()
  if (hash.slice(0, 2) !== code.slice(0, 2).toLowerCase())
    throw Error('Check the TV code')
  return Buffer.from(hash, 'hex')
}
