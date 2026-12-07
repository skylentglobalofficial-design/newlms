/**
 * Stop browser-created image, link and selected-text drag previews throughout the app.
 * Intentional application drag sources opt in with draggable="true"; a nearer
 * draggable="false" boundary keeps controls or assets inside that widget from dragging.
 * Ordinary text selection/copy and incoming file drops remain untouched.
 */
export function installNativeDragGuard(): () => void {
  const onDragStart = (event: DragEvent) => {
    const explicitSource = event.composedPath().find(
      (target): target is Element => target instanceof Element && target.hasAttribute('draggable'),
    )
    if (explicitSource?.getAttribute('draggable')?.toLowerCase() === 'true') return
    event.preventDefault()
  }

  document.addEventListener('dragstart', onDragStart, true)
  return () => document.removeEventListener('dragstart', onDragStart, true)
}

