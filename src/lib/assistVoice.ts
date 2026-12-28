export const VOICE_SAMPLE_RATE = 16000

export type VoiceStatusPayload = {
  mode: 'demo' | 'live'
  haConfigured: boolean
  haReachable: boolean
}

export type VoicePhase = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error'

export const DEMO_VOICE_MESSAGE = 'Grok voice needs Home Assistant connected.'
export const HA_UNREACHABLE_MESSAGE = 'Home Assistant is unreachable. Grok voice needs Assist.'
export const ASSIST_UNAVAILABLE_MESSAGE =
  'Home Assistant Assist is not available. Grok voice could not start.'

export async function fetchVoiceStatus(): Promise<VoiceStatusPayload> {
  const response = await fetch('/api/voice/status')
  if (!response.ok) {
    throw new Error('Unable to check Assist voice status')
  }
  return response.json() as Promise<VoiceStatusPayload>
}

export function voiceSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws/voice`
}

export function floatToPcm16Buffer(input: Float32Array): ArrayBuffer {
  const pcm16 = new Int16Array(input.length)
  for (let i = 0; i < input.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, input[i] ?? 0))
    pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
  }
  return pcm16.buffer.slice(pcm16.byteOffset, pcm16.byteOffset + pcm16.byteLength)
}

export function resampleFloat32(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || input.length === 0) return input
  const ratio = fromRate / toRate
  const length = Math.max(1, Math.round(input.length / ratio))
  const output = new Float32Array(length)
  for (let i = 0; i < length; i += 1) {
    const position = i * ratio
    const left = Math.floor(position)
    const right = Math.min(left + 1, input.length - 1)
    const mix = position - left
    output[i] = (input[left] ?? 0) * (1 - mix) + (input[right] ?? 0) * mix
  }
  return output
}

export function rmsLevel(input: Float32Array): number {
  if (input.length === 0) return 0
  let sum = 0
  for (let i = 0; i < input.length; i += 1) {
    const sample = input[i] ?? 0
    sum += sample * sample
  }
  return Math.sqrt(sum / input.length)
}
