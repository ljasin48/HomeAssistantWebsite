import type { VoicePhase } from '../lib/assistVoice'

type VoiceChatProps = {
  phase: VoicePhase
  message: string | null
  onClose: () => void
}

export function VoiceChat({ phase, message, onClose }: VoiceChatProps) {
  if (phase === 'idle') return null

  const title =
    phase === 'connecting'
      ? 'Connecting to Assist'
      : phase === 'listening'
        ? 'Listening'
        : phase === 'speaking'
          ? 'Grok is speaking'
          : 'Grok voice'

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[6.5rem] z-30 flex justify-end px-3 sm:top-[4.5rem] lg:px-4">
      <aside
        className="dash-card pointer-events-auto w-full max-w-sm border-sky-400/25 p-3 shadow-[0_0_28px_rgba(8,47,73,0.45)]"
        role="dialog"
        aria-label="Grok voice"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
              <MicrophoneIcon className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[16px] font-semibold tracking-[0.18em] text-sky-300 uppercase">Voice</p>
              <h2 className="mt-1 text-[18px] font-semibold text-slate-100">{title}</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 bg-black/25 px-2.5 py-1 text-[16px] font-medium tracking-wide text-slate-300"
          >
            Close
          </button>
        </div>
        {message ? <p className="mt-2 text-[18px] leading-5 text-slate-300">{message}</p> : null}
      </aside>
    </div>
  )
}

export function MicrophoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3.5" width="6" height="10" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M6.5 11.5a5.5 5.5 0 0 0 11 0"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M12 17v3.5M9 20.5h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}
