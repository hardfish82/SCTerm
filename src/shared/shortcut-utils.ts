export function normalizeShortcutKey(shortcut: string): string {
  const parts = shortcut
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)

  const modifiers = new Set<string>()
  let primaryKey = ''

  for (const part of parts) {
    const normalized = part.toLowerCase()

    if (normalized === 'cmd' || normalized === 'ctrl' || normalized === 'cmdorctrl') {
      modifiers.add('CmdOrCtrl')
      continue
    }

    if (normalized === 'alt' || normalized === 'option') {
      modifiers.add('Alt')
      continue
    }

    if (normalized === 'shift') {
      modifiers.add('Shift')
      continue
    }

    if (normalized === 'space') {
      primaryKey = 'Space'
      continue
    }

    if (part.length === 1) {
      primaryKey = part.toUpperCase()
      continue
    }

    primaryKey = part
  }

  const orderedModifiers = ['CmdOrCtrl', 'Alt', 'Shift'].filter((modifier) =>
    modifiers.has(modifier)
  )

  return [...orderedModifiers, primaryKey].filter(Boolean).join('+')
}
