import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { AppProvider, useApp } from './AppContext'
import { I18nProvider } from './i18n/I18nContext'
import { HistoryRepository } from './services/historyRepository'
import type { SpeechCallbacks } from './types'

const speech = vi.hoisted(() => ({ callbacks: undefined as SpeechCallbacks | undefined }))

vi.mock('./services/speechService', () => ({
  WebSpeechService: class {
    constructor(callbacks: SpeechCallbacks) { speech.callbacks = callbacks }
    async start() {}
    abort() {}
  }
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function mount() {
  let app!: ReturnType<typeof useApp>
  function Probe() { app = useApp(); return null }
  render(<I18nProvider><AppProvider><Probe /></AppProvider></I18nProvider>)
  await act(async () => app.clearHistory())
  async function record() {
    await act(async () => app.startRecording())
    await act(async () => speech.callbacks?.onFinal('きらきら'))
    await waitFor(() => expect(app.recordingState.kind).toBe('result'))
  }
  await record()
  return { current: () => app, record }
}

it('saves once per result even on consecutive clicks, and can save a new recording of the same word', async () => {
  const { current, record } = await mount()
  await act(async () => {
    const results = await Promise.all([current().saveCurrentResult(), current().saveCurrentResult()])
    expect(results).toEqual([true, false])
    expect(await current().saveCurrentResult()).toBe(false)
  })
  expect(current().history).toHaveLength(1)
  await act(async () => current().resetToIdle())
  await record()
  await act(async () => { expect(await current().saveCurrentResult()).toBe(true) })
  expect(current().history).toHaveLength(2)
})

it('allows retry after a failed save', async () => {
  const { current } = await mount()
  vi.spyOn(HistoryRepository.prototype, 'add').mockRejectedValueOnce(new Error('save failed'))
  await act(async () => { expect(await current().saveCurrentResult()).toBe(false) })
  expect(current().history).toHaveLength(0)
  await act(async () => { expect(await current().saveCurrentResult()).toBe(true) })
  expect(current().history).toHaveLength(1)
})
