let audioContext = null

/**
 * Pitido corto y vibración breve para confirmar un escaneo sin mirar la pantalla.
 * `ok = false` usa un tono grave (código no encontrado).
 */
export function scanFeedback(ok = true) {
  try {
    navigator.vibrate?.(ok ? 40 : [60, 60, 60])
  } catch {
    // Algunos navegadores no permiten vibrar.
  }
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    audioContext ??= new AudioContextClass()
    if (audioContext.state === 'suspended') audioContext.resume()
    const oscillator = audioContext.createOscillator()
    const gain = audioContext.createGain()
    oscillator.type = 'square'
    oscillator.frequency.value = ok ? 1250 : 330
    const now = audioContext.currentTime
    const length = ok ? 0.08 : 0.22
    gain.gain.setValueAtTime(0.06, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
    oscillator.connect(gain).connect(audioContext.destination)
    oscillator.start(now)
    oscillator.stop(now + length)
  } catch {
    // Sin audio no pasa nada: queda la vibración y el aviso en pantalla.
  }
}
