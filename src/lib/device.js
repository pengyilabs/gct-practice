// The writing pad wants a finger or a stylus. A desktop browser with a mouse
// gets no practice button: drawing with a cursor is not what is being
// practised, and offering it would only mislead.
export function canDraw() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia?.('(pointer: coarse)').matches) return true
  return (navigator.maxTouchPoints || 0) > 0
}
