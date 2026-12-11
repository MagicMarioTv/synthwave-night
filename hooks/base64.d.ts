// The mod's runtime has the base64 methods of Uint8Array (see the claude-code
// types' examples); the es2023 library the mod type-checks against predates them.
interface Uint8ArrayConstructor {
  fromBase64(base64: string): Uint8Array<ArrayBuffer>
}

interface Uint8Array {
  toBase64(): string
}
