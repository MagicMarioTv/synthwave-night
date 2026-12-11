import type { ClientModule, ClientSurface } from 'claude-code'

// The drag list that arranges the session pane: one row per section. Press a row,
// drag it up or down and let go; or click a row, then shift+up and shift+down move it.
// The new order goes to the hooks module, which keeps it.

type Props = {
  order: string[]
  labels: Record<string, string>
  accent: string
  second: string
}

type Local = {
  /** The row being dragged, by index; null while nothing is. */
  dragging: number | null
  /** Where the dragged row would land. */
  over: number
  /** The row the keys act on. */
  cursor: number
  /** The order as last drawn or moved here, ahead of the props catching up. */
  order: string[]
  /** The props' order this local order was taken from. */
  from: string
}

const latest = new WeakMap<object, Props>()

function moved(order: string[], from: number, to: number): string[] {
  const next = order.slice()
  const [item] = next.splice(from, 1)
  if (item !== undefined) {
    next.splice(to, 0, item)
  }
  return next
}

const Arrange: ClientModule<Props, Local> = (props, surface: ClientSurface<Local>) => {
  const { Box, Text } = surface.elements
  latest.set(surface, props)
  const base: Local = { dragging: null, over: 0, cursor: 0, order: props.order, from: props.order.join(',') }
  // New props from the hooks module (a reset, another surface) win over the local order.
  const reconcile = (local: Local, p: Props): Local => {
    const key = p.order.join(',')
    return local.from === key ? local : { ...local, dragging: null, order: p.order, from: key }
  }

  if (surface.state === undefined) {
    const local = (): Local => reconcile(surface.state ?? base, latest.get(surface) ?? props)
    const rows = (): number => local().order.length
    const clamp = (y: number): number => Math.max(0, Math.min(rows() - 1, Math.floor(y)))
    const commit = (order: string[], cursor: number): void => {
      surface.setState({ ...local(), dragging: null, order, cursor, over: cursor })
      surface.post({ order })
    }
    surface.onPointer(event => {
      const now = local()
      if (event.type === 'down' && event.button === 'left' && event.y >= 0 && event.y < rows()) {
        const at = clamp(event.y)
        surface.setState({ ...now, dragging: at, over: at, cursor: at })
      } else if (event.type === 'move' && now.dragging !== null) {
        const at = clamp(event.fine?.y ?? event.y)
        if (at !== now.over) {
          surface.setState({ ...now, over: at })
        }
      } else if (event.type === 'up' && now.dragging !== null) {
        if (now.over === now.dragging) {
          surface.setState({ ...now, dragging: null })
        } else {
          commit(moved(now.order, now.dragging, now.over), now.over)
        }
      }
    })
    surface.onKey(event => {
      const now = local()
      const step = event.key === 'up' ? -1 : event.key === 'down' ? 1 : 0
      if (step === 0) {
        return
      }
      const to = Math.max(0, Math.min(rows() - 1, now.cursor + step))
      if (event.shift === true && to !== now.cursor) {
        commit(moved(now.order, now.cursor, to), to)
      } else {
        surface.setState({ ...now, cursor: to })
      }
    })
    surface.setState(base)
  }

  const state = reconcile(surface.state ?? base, props)
  const shown = state.dragging === null ? state.order : moved(state.order, state.dragging, state.over)
  const lifted = state.dragging === null ? -1 : state.over

  return Box({
    flexDirection: 'column',
    children: shown.map((id, i) => {
      const isLifted = i === lifted
      const isCursor = state.dragging === null && i === state.cursor
      return Text({
        wrap: 'truncate-end',
        color: isLifted ? props.accent : isCursor ? props.second : undefined,
        bold: isLifted,
        dimColor: !isLifted && !isCursor,
        children: `${isLifted ? '▶' : '⠿'} ${props.labels[id] ?? id}`,
      })
    }),
  })
}

export default Arrange
