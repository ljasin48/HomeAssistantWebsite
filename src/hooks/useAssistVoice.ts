import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ASSIST_UNAVAILABLE_MESSAGE,
  DEMO_VOICE_MESSAGE,
  HA_UNREACHABLE_MESSAGE,
  VOICE_SAMPLE_RATE,
  fetchVoiceStatus,
  floatToPcm16Buffer,
  resampleFloat32,
  rmsLevel,
  voiceSocketUrl,
  type VoicePhase,
} from '../lib/assistVoice'

type AssistVoiceState = {
  phase: VoicePhase
  message: string | null
}

const SPEECH_RMS = 0.02
const SILENCE_MS = 1100
const MIN_SPEECH_MS = 350
const MAX_LISTEN_MS = 12000

export function useAssistVoice() {
  const [state, setState] = useState<AssistVoiceState>({
    phase: 'idle',
    message: null,
  })

  const socketRef = useRef<WebSocket | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const workletRef = useRef<AudioWorkletNode | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const playbackRef = useRef<AudioBufferSourceNode | null>(null)
  const listeningRef = useRef(false)
  const audioEndedRef = useRef(false)
  const speechStartedAtRef = useRef<number | null>(null)
  const lastSpeechAtRef = useRef<number | null>(null)
  const listenStartedAtRef = useRef(0)
  const closingRef = useRef(false)

  const stopCapture = useCallback(() => {
    listeningRef.current = false
    workletRef.current?.disconnect()
    workletRef.current = null
    sourceRef.current?.disconnect()
    sourceRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const stopSession = useCallback(() => {
    stopCapture()
    playbackRef.current?.stop()
    playbackRef.current = null
    socketRef.current?.close()
    socketRef.current = null
    if (audioContextRef.current) {
      void audioContextRef.current.close()
      audioContextRef.current = null
    }
    audioEndedRef.current = false
    speechStartedAtRef.current = null
    lastSpeechAtRef.current = null
    listenStartedAtRef.current = 0
  }, [stopCapture])

  const close = useCallback(() => {
    closingRef.current = true
    stopSession()
    setState({ phase: 'idle', message: null })
  }, [stopSession])

  useEffect(() => {
    return () => {
      stopSession()
    }
  }, [stopSession])

  const finishListening = useCallback(() => {
    if (audioEndedRef.current) return
    audioEndedRef.current = true
    listeningRef.current = false
    stopCapture()
    const socket = socketRef.current
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'audio.end' }))
    }
    setState((current) =>
      current.phase === 'listening'
        ? { phase: 'connecting', message: 'Working on a reply…' }
        : current,
    )
  }, [stopCapture])

  const start = useCallback(async () => {
    if (state.phase === 'listening') {
      finishListening()
      return
    }
    if (state.phase !== 'idle') {
      close()
      return
    }

    closingRef.current = false

    let status
    try {
      status = await fetchVoiceStatus()
    } catch {
      setState({
        phase: 'error',
        message: ASSIST_UNAVAILABLE_MESSAGE,
      })
      return
    }

    if (!status.haConfigured || status.mode === 'demo') {
      setState({ phase: 'error', message: DEMO_VOICE_MESSAGE })
      return
    }

    if (!status.haReachable) {
      setState({ phase: 'error', message: HA_UNREACHABLE_MESSAGE })
      return
    }

    setState({ phase: 'connecting', message: 'Connecting to Home Assistant Assist…' })

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          channelCount: 1,
        },
      })
      streamRef.current = stream

      const audioContext = new AudioContext()
      audioContextRef.current = audioContext
      await audioContext.audioWorklet.addModule('/pcm-capture-worklet.js')

      const socket = new WebSocket(voiceSocketUrl())
      socket.binaryType = 'arraybuffer'
      socketRef.current = socket

      socket.addEventListener('message', (event) => {
        void handleSocketMessage(event.data)
      })

      socket.addEventListener('close', () => {
        if (socketRef.current !== socket || closingRef.current) return
        stopSession()
        setState((current) =>
          current.phase === 'idle' || current.phase === 'error'
            ? current
            : { phase: 'idle', message: null },
        )
      })

      await waitForOpen(socket)

      const source = audioContext.createMediaStreamSource(stream)
      const worklet = new AudioWorkletNode(audioContext, 'pcm-capture')
      const silent = audioContext.createGain()
      silent.gain.value = 0
      sourceRef.current = source
      workletRef.current = worklet
      source.connect(worklet)
      worklet.connect(silent)
      silent.connect(audioContext.destination)

      worklet.port.onmessage = (message: MessageEvent<Float32Array>) => {
        if (!listeningRef.current || audioEndedRef.current) return
        if (socket.readyState !== WebSocket.OPEN) return

        const now = Date.now()
        const level = rmsLevel(message.data)
        if (level >= SPEECH_RMS) {
          if (speechStartedAtRef.current == null) speechStartedAtRef.current = now
          lastSpeechAtRef.current = now
        }

        const resampled = resampleFloat32(message.data, audioContext.sampleRate, VOICE_SAMPLE_RATE)
        socket.send(floatToPcm16Buffer(resampled))

        const speechStartedAt = speechStartedAtRef.current
        const lastSpeechAt = lastSpeechAtRef.current
        const heardSpeech =
          speechStartedAt != null && lastSpeechAt != null && lastSpeechAt - speechStartedAt >= MIN_SPEECH_MS
        const silentLongEnough = lastSpeechAt != null && now - lastSpeechAt >= SILENCE_MS
        const timedOut = now - listenStartedAtRef.current >= MAX_LISTEN_MS
        if ((heardSpeech && silentLongEnough) || timedOut) {
          finishListening()
        }
      }
    } catch (error) {
      stopSession()
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      setState({
        phase: 'error',
        message: denied
          ? 'Microphone permission is required to talk to Grok through Home Assistant Assist.'
          : 'Grok voice could not start through Home Assistant Assist.',
      })
    }
  }, [close, finishListening, state.phase, stopSession])

  async function handleSocketMessage(raw: unknown) {
    if (typeof raw !== 'string') return
    let event: Record<string, unknown>
    try {
      event = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return
    }

    if (event.type === 'voice.error') {
      stopSession()
      setState({
        phase: 'error',
        message: typeof event.error === 'string' ? event.error : ASSIST_UNAVAILABLE_MESSAGE,
      })
      return
    }

    if (event.type === 'voice.status') {
      const status = typeof event.status === 'string' ? event.status : ''
      const message = typeof event.message === 'string' ? event.message : null
      if (status === 'connecting' || status === 'thinking') {
        if (status === 'thinking') stopCapture()
        setState({ phase: 'connecting', message: message || 'Working on a reply…' })
        return
      }
      if (status === 'listening') {
        listeningRef.current = true
        audioEndedRef.current = false
        speechStartedAtRef.current = null
        lastSpeechAtRef.current = null
        listenStartedAtRef.current = Date.now()
        setState({ phase: 'listening', message: message || 'Listening. Speak to Grok.' })
        return
      }
      if (status === 'speaking') {
        stopCapture()
        setState({ phase: 'speaking', message: message || 'Grok is speaking.' })
        return
      }
      if (status === 'ended') {
        return
      }
    }

    if (event.type === 'voice.reply' && typeof event.text === 'string' && event.text.trim()) {
      setState((current) =>
        current.phase === 'speaking'
          ? current
          : { phase: 'connecting', message: event.text as string },
      )
      return
    }

    if (event.type === 'voice.tts' && typeof event.url === 'string') {
      stopCapture()
      setState({ phase: 'speaking', message: 'Grok is speaking.' })
      try {
        await playSpokenReply(event.url)
        if (!closingRef.current) {
          stopSession()
          setState({ phase: 'idle', message: null })
        }
      } catch {
        stopSession()
        setState({
          phase: 'error',
          message: 'Assist could not play the spoken reply.',
        })
      }
    }
  }

  async function playSpokenReply(url: string) {
    const audioContext = audioContextRef.current
    if (!audioContext) throw new Error('Audio is not ready')
    if (audioContext.state === 'suspended') {
      await audioContext.resume()
    }
    const response = await fetch(url)
    if (!response.ok) throw new Error('Spoken reply missing')
    const encoded = await response.arrayBuffer()
    const decoded = await audioContext.decodeAudioData(encoded.slice(0))
    await new Promise<void>((resolve, reject) => {
      const source = audioContext.createBufferSource()
      playbackRef.current = source
      source.buffer = decoded
      source.connect(audioContext.destination)
      source.onended = () => {
        if (playbackRef.current === source) playbackRef.current = null
        resolve()
      }
      try {
        source.start()
      } catch (error) {
        reject(error)
      }
    })
  }

  return {
    ...state,
    active: state.phase !== 'idle',
    start,
    close,
  }
}

function waitForOpen(socket: WebSocket): Promise<void> {
  if (socket.readyState === WebSocket.OPEN) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const onOpen = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Voice socket failed'))
    }
    const cleanup = () => {
      socket.removeEventListener('open', onOpen)
      socket.removeEventListener('error', onError)
    }
    socket.addEventListener('open', onOpen)
    socket.addEventListener('error', onError)
  })
}
