import type { Snippet } from 'svelte'

export type CaptureTheme = 'seoul' | 'magazine' | 'arcade' | 'tet' | 'lab'
type Shot = { shot: number; total: number }
export type CaptureState =
  | { phase: 'opening' | 'saving' | 'saved-local' | 'deliverable' }
  | { phase: 'camera-error'; message: string; retryable: boolean }
  | ({ phase: 'ready'; resuming: boolean } & Shot)
  | ({ phase: 'countdown'; seconds: number } & Shot)
  | ({ phase: 'captured' } & Shot)
  | { phase: 'review'; total: number; selectedShot: number; message?: string }
  | { phase: 'interrupted'; saved: number; cameraReady: boolean }
export type CaptureAction =
  | { type: 'back' | 'retry-camera' | 'start' | 'cancel-countdown' | 'confirm' | 'open-delivery' }
  | { type: 'select-shot' | 'retake'; shot: number }
export type CaptureScreenProps = {
  state: CaptureState
  theme: CaptureTheme
  preview?: Snippet
  previewAspect?: number
  allowRetake?: boolean
  onAction: (action: CaptureAction) => void
}
