import type { SpeechCallbacks } from '../types'
import { SpeechServiceError } from '../types'

const MAX_SECONDS = 10
const FINALIZE_TIMEOUT_MS = 1500

type Termination = 'none' | 'stop' | 'abort'

export function isIOS(): boolean {
  return /iPad|iPhone|iPod/u.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function isIOSStandalone(): boolean {
  const displayModeStandalone = typeof window.matchMedia === 'function'
    && window.matchMedia('(display-mode: standalone)').matches
  return isIOS() && (displayModeStandalone || navigator.standalone === true)
}

export class WebSpeechService {
  private recognition?: BrowserSpeechRecognition
  private timeout?: number
  private latestText = ''
  private finished = false
  private stopping = false
  /** start() は途中で await するため、その間に始まった呼び出しに席を譲るための世代番号。 */
  private generation = 0

  constructor(private readonly callbacks: SpeechCallbacks) {}

  get supported(): boolean {
    return Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition)
  }

  async start(): Promise<void> {
    this.abort()
    const generation = this.generation
    const Constructor = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!Constructor) throw new SpeechServiceError('unsupported')

    const recognition = new Constructor()
    recognition.lang = 'ja-JP'
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 5

    if ('processLocally' in recognition && Constructor.available) {
      try {
        const availability = await Constructor.available({ langs: ['ja-JP'], processLocally: true })
        recognition.processLocally = availability === 'available'
      } catch {
        recognition.processLocally = false
      }
    }

    // await している間に stop/abort や次の start が走っていたら、この呼び出しは捨てる。
    // 席を譲らないと認識セッションが二重に動き、タイマーも取り残される。
    if (generation !== this.generation) return

    this.recognition = recognition
    this.latestText = ''
    this.finished = false
    this.stopping = false

    recognition.onresult = (event) => {
      if (this.finished) return
      let combined = ''
      let allFinal = true
      for (let index = 0; index < event.results.length; index += 1) {
        combined += event.results[index][0]?.transcript ?? ''
        allFinal &&= event.results[index].isFinal
      }
      this.latestText = combined.trim()
      if (this.latestText) this.callbacks.onPartial(this.latestText)
      if (allFinal && this.latestText) this.finish(this.latestText)
    }
    recognition.onerror = (event) => {
      if (this.finished || (this.stopping && event.error === 'aborted')) return
      if (event.error === 'no-speech') {
        if (this.stopping) this.finalizeWithPartial('none')
        else this.cancel()
      } else if (isIOSStandalone() && (event.error === 'service-not-allowed' || event.error === 'aborted')) {
        this.fail(new SpeechServiceError('standalone-unsupported', event.message))
      } else if (event.error === 'not-allowed') {
        this.fail(new SpeechServiceError('permission-denied', event.message))
      } else if (event.error === 'service-not-allowed') {
        this.fail(new SpeechServiceError('speech-service-disabled', event.message))
      } else if (event.error === 'aborted') {
        this.cancel()
      } else if (event.error === 'language-not-supported') {
        this.fail(new SpeechServiceError('unavailable', event.message))
      } else {
        this.fail(new SpeechServiceError('recognition-failed', event.message))
      }
    }
    recognition.onend = () => {
      if (this.finished) return
      this.finalizeWithPartial('none')
    }

    try {
      recognition.start()
      if (this.recognition === recognition && !this.finished) {
        this.timeout = window.setTimeout(() => this.stop(), MAX_SECONDS * 1000)
      }
    } catch (error) {
      this.clear()
      throw new SpeechServiceError('unavailable', error instanceof Error ? error.message : undefined)
    }
  }

  stop(): void {
    const recognition = this.recognition
    if (!recognition || this.finished || this.stopping) return
    this.stopping = true
    this.clearTimer()
    // stop() requests a final result. Keep listening briefly, but never leave the UI waiting indefinitely.
    this.timeout = window.setTimeout(() => this.finalizeWithPartial('abort'), FINALIZE_TIMEOUT_MS)
    try {
      recognition.stop()
    } catch {
      this.finalizeWithPartial('abort')
    }
  }

  abort(): void {
    this.generation += 1
    this.settle(() => {}, 'abort')
  }

  private finalizeWithPartial(termination: Termination): void {
    if (this.latestText) this.finish(this.latestText, termination)
    else this.cancel(termination)
  }

  private finish(text: string, termination: Termination = this.stopping ? 'none' : 'stop'): void {
    this.settle(() => this.callbacks.onFinal(text), termination)
  }

  private cancel(termination: Termination = 'none'): void {
    this.settle(() => this.callbacks.onCancelled(), termination)
  }

  private fail(error: SpeechServiceError): void {
    this.settle(() => this.callbacks.onError(error))
  }

  private settle(deliver: () => void, termination: Termination = 'none'): void {
    if (this.finished) return
    this.finished = true
    const recognition = this.recognition
    this.clear()
    try {
      if (termination === 'abort') recognition?.abort()
      if (termination === 'stop') recognition?.stop()
    } catch {
      // The browser can close the recognizer before we do. Still deliver the outcome.
    }
    deliver()
  }

  private clearTimer(): void {
    if (this.timeout !== undefined) window.clearTimeout(this.timeout)
    this.timeout = undefined
  }

  private clear(): void {
    this.clearTimer()
    if (this.recognition) {
      this.recognition.onresult = null
      this.recognition.onerror = null
      this.recognition.onend = null
    }
    this.recognition = undefined
  }
}
