import { reactive, ref } from 'vue'

function isInteractiveTarget(target: EventTarget | null) {
  return Boolean(
    target instanceof HTMLElement &&
      target.closest('button,a,input,textarea,select,.el-button,.el-select,.el-input,[role="button"]'),
  )
}

function getScrollWrap(root: HTMLElement | null) {
  const inner =
    root?.querySelector<HTMLElement>('.el-scrollbar__wrap') ||
    root?.querySelector<HTMLElement>('.el-table__body-wrapper')

  if (inner && inner.scrollWidth > inner.clientWidth) return inner
  if (root && root.scrollWidth > root.clientWidth) return root

  return inner || root
}

export function useTableDragScroll() {
  const tableDragRef = ref<HTMLElement | null>(null)
  const tableDragging = ref(false)
  const dragState = reactive({
    active: false,
    startX: 0,
    scrollLeft: 0,
    pointerId: -1,
  })

  function handleTablePointerDown(event: PointerEvent) {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return

    const scrollWrap = getScrollWrap(tableDragRef.value)
    if (!scrollWrap || scrollWrap.scrollWidth <= scrollWrap.clientWidth) return

    dragState.active = true
    dragState.startX = event.clientX
    dragState.scrollLeft = scrollWrap.scrollLeft
    dragState.pointerId = event.pointerId
    tableDragging.value = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }

  function handleTablePointerMove(event: PointerEvent) {
    if (!dragState.active) return

    const scrollWrap = getScrollWrap(tableDragRef.value)
    if (!scrollWrap) return

    const deltaX = event.clientX - dragState.startX
    scrollWrap.scrollLeft = dragState.scrollLeft - deltaX
    if (Math.abs(deltaX) > 3) event.preventDefault()
  }

  function handleTablePointerEnd(event: PointerEvent) {
    if (!dragState.active) return

    dragState.active = false
    tableDragging.value = false
    if ((event.currentTarget as HTMLElement).hasPointerCapture(dragState.pointerId)) {
      ;(event.currentTarget as HTMLElement).releasePointerCapture(dragState.pointerId)
    }
    dragState.pointerId = -1
  }

  return {
    tableDragRef,
    tableDragging,
    handleTablePointerDown,
    handleTablePointerMove,
    handleTablePointerEnd,
  }
}
