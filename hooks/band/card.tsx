import type { ClientModule } from 'claude-code'

// One cell of a band panel on the desktop, drawn by a Client so a click anywhere on it presses it: a desktop Button
// holds one line and a Box takes no press. The hooks module runs what the press names (its ui.message hook).
export type CardProps = {
  id: string
  text: string
  dot?: string
  color?: string
  bold?: boolean
  dim?: boolean
  // The one in force in its panel (the current level): a solid frame, apart from the faint ones.
  selected?: boolean
  lines: string[]
  pressable: boolean
}
type CardState = { hover: boolean; down: boolean }

const Card: ClientModule<CardProps, CardState> = (p, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    // The key is the id, so the id seen here holds for the instance's life.
    const id = p.id
    // Before the first layout the size reads 0: no edge to check against yet.
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && (surface.columns === 0 || x < surface.columns) && (surface.rows === 0 || y < surface.rows)
    surface.onPointer(ev => {
      const s = surface.state ?? { hover: false, down: false }
      if (ev.type === 'enter' || ev.type === 'leave') surface.setState({ ...s, hover: ev.type === 'enter' })
      else if (ev.type === 'down' && ev.button === 'left') surface.setState({ ...s, down: true })
      else if (ev.type === 'up') {
        // A press is a left button let go over the card it went down on; dragging off it cancels.
        if (s.down && ev.button === 'left' && inside(ev.x, ev.y)) surface.post({ press: id })
        surface.setState({ ...s, down: false })
      }
    })
    surface.onKey(k => {
      if (k.key === 'return' || k.key === ' ') surface.post({ press: id })
    })
    surface.setState({ hover: false, down: false })
  }
  const lit = p.pressable && (surface.state?.hover ?? false)
  return (
    <Box
      flexDirection="column"
      // One column narrower than the region laid out for it: left to grow, or as wide as the region, the frame's
      // right side was drawn past the region's edge and cut off (seen on the F8 desktop, 2026-12-12: the corners
      // showed and the line between them did not).
      {...(surface.columns > 1 ? { width: surface.columns - 1 } : { flexGrow: 1 })}
      borderStyle="round"
      {...(lit ? { borderColor: 'suggestion' } : p.selected ? { borderColor: 'success' } : { borderDimColor: true })}
      paddingX={1}
    >
      <Text>
        {p.dot ? <Text color={p.dot}>● </Text> : ''}
        <Text {...(p.bold ? { bold: true } : {})} {...(p.color ? { color: p.color } : {})} {...(p.dim ? { dimColor: true } : {})}>
          {p.text}
        </Text>
      </Text>
      {p.lines.map(l => (
        // An empty line still takes its row, so a one-line hint's card is as tall as the others.
        <Text dimColor>{l || ' '}</Text>
      ))}
    </Box>
  )
}
export default Card
