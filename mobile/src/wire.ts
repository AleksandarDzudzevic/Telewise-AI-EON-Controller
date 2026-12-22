import { Buffer } from 'buffer'
import { Reader, Writer } from 'protobufjs/minimal.js'

// Android TV Remote v2. A TCP chunk may contain any number of partial or full envelopes.
export type Fields = Record<number, number | string | Uint8Array | FieldsObject>
interface FieldsObject {
  [key: number]: number | string | Uint8Array | FieldsObject
}
export function encode(fields: Fields, frame = false): Uint8Array {
  const w = Writer.create()
  for (const [k, v] of Object.entries(fields)) {
    const tag = Number(k) << 3
    if (typeof v === 'number') w.uint32(tag).uint32(v)
    else if (typeof v === 'string') w.uint32(tag | 2).string(v)
    else w.uint32(tag | 2).bytes(v instanceof Uint8Array ? v : encode(v))
  }
  return (frame ? w.ldelim() : w).finish()
}
export function decode(bytes: Uint8Array) {
  const r = Reader.create(bytes)
  const fields: Record<number, number | Uint8Array> = {}
  while (r.pos < r.len) {
    const tag = r.uint32()
    if ((tag & 7) === 0) fields[tag >>> 3] = r.uint32()
    else if ((tag & 7) === 2) fields[tag >>> 3] = r.bytes()
    else r.skipType(tag & 7)
  }
  return fields
}
export class Frames {
  private pending = Buffer.alloc(0)
  push(chunk: Uint8Array) {
    this.pending = Buffer.concat([this.pending, chunk])
    const messages = []
    while (this.pending.length) {
      let length = 0,
        i = 0
      for (;;) {
        if (i === 4) throw Error('Invalid frame length')
        if (i >= this.pending.length) return messages
        const byte = this.pending[i]
        length += (byte & 127) * 2 ** (7 * i++)
        if (!(byte & 128)) break
      }
      if (!length || length > 1024 * 1024) throw Error('Invalid remote frame')
      if (this.pending.length < i + length) break
      messages.push(decode(this.pending.subarray(i, i + length)))
      this.pending = this.pending.subarray(i + length)
    }
    return messages
  }
}
export function localAddress(input: string) {
  const parts = input.split('.')
  if (
    parts.length !== 4 ||
    parts.some((s) => !/^(0|[1-9]\d{0,2})$/.test(s) || Number(s) > 255)
  )
    return false
  const [a, b] = parts.map(Number)
  return (
    a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
  )
}
