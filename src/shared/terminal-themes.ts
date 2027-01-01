import { TerminalConfig, TerminalTheme } from './types'

export const TERMINAL_THEMES: TerminalTheme[] = [
  {
    name: 'Default',
    foreground: '#e2e8f0',
    background: '#0f172a',
    cursor: '#38bdf8',
    selection: '#1e3a5f',
    selectionForeground: '#f8fafc',
    black: '#1e293b',
    red: '#f87171',
    green: '#34d399',
    yellow: '#fbbf24',
    blue: '#38bdf8',
    magenta: '#a78bfa',
    cyan: '#22d3ee',
    white: '#cbd5e1',
    brightBlack: '#64748b',
    brightRed: '#fca5a5',
    brightGreen: '#6ee7b7',
    brightYellow: '#fde047',
    brightBlue: '#7dd3fc',
    brightMagenta: '#c4b5fd',
    brightCyan: '#67e8f9',
    brightWhite: '#f8fafc'
  },
  {
    name: 'Solarized Light',
    foreground: '#657b83',
    background: '#fdf6e3',
    cursor: '#657b83',
    selection: '#93a1a1',
    selectionForeground: '#fdf6e3',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3'
  },
  {
    name: 'Solarized Dark',
    foreground: '#839496',
    background: '#002b36',
    cursor: '#839496',
    selection: '#073642',
    black: '#073642',
    red: '#dc322f',
    green: '#859900',
    yellow: '#b58900',
    blue: '#268bd2',
    magenta: '#d33682',
    cyan: '#2aa198',
    white: '#eee8d5',
    brightBlack: '#002b36',
    brightRed: '#cb4b16',
    brightGreen: '#586e75',
    brightYellow: '#657b83',
    brightBlue: '#839496',
    brightMagenta: '#6c71c4',
    brightCyan: '#93a1a1',
    brightWhite: '#fdf6e3'
  },
  {
    name: 'One Dark',
    foreground: '#abb2bf',
    background: '#282c34',
    cursor: '#528bff',
    selection: '#3e4451',
    black: '#282c34',
    red: '#e06c75',
    green: '#98c379',
    yellow: '#e5c07b',
    blue: '#61afef',
    magenta: '#c678dd',
    cyan: '#56b6c2',
    white: '#dcdfe4',
    brightBlack: '#5c6370',
    brightRed: '#e86671',
    brightGreen: '#89ca78',
    brightYellow: '#dcc16e',
    brightBlue: '#4fa6ed',
    brightMagenta: '#c375d0',
    brightCyan: '#48b0bd',
    brightWhite: '#e6e6e6'
  },
  {
    name: 'Dracula',
    foreground: '#f8f8f2',
    background: '#282a36',
    cursor: '#f8f8f2',
    selection: '#44475a',
    black: '#21222c',
    red: '#ff5555',
    green: '#50fa7b',
    yellow: '#f1fa8c',
    blue: '#bd93f9',
    magenta: '#ff79c6',
    cyan: '#8be9fd',
    white: '#f8f8f2',
    brightBlack: '#6272a4',
    brightRed: '#ff6e6e',
    brightGreen: '#69ff94',
    brightYellow: '#ffffa5',
    brightBlue: '#d6acff',
    brightMagenta: '#ff92df',
    brightCyan: '#a4ffff',
    brightWhite: '#ffffff'
  },
  {
    name: 'Nord',
    foreground: '#d8dee9',
    background: '#2e3440',
    cursor: '#88c0d0',
    selection: '#434c5e',
    black: '#3b4252',
    red: '#bf616a',
    green: '#a3be8c',
    yellow: '#ebcb8b',
    blue: '#81a1c1',
    magenta: '#b48ead',
    cyan: '#88c0d0',
    white: '#e5e9f0',
    brightBlack: '#4c566a',
    brightRed: '#bf616a',
    brightGreen: '#a3be8c',
    brightYellow: '#ebcb8b',
    brightBlue: '#81a1c1',
    brightMagenta: '#b48ead',
    brightCyan: '#8fbcbb',
    brightWhite: '#eceff4'
  },
  {
    name: 'Gruvbox Dark',
    foreground: '#ebdbb2',
    background: '#282828',
    cursor: '#ebdbb2',
    selection: '#504945',
    black: '#282828',
    red: '#cc241d',
    green: '#98971a',
    yellow: '#d79921',
    blue: '#458588',
    magenta: '#b16286',
    cyan: '#689d6a',
    white: '#a89984',
    brightBlack: '#928374',
    brightRed: '#fb4934',
    brightGreen: '#b8bb26',
    brightYellow: '#fabd2f',
    brightBlue: '#83a598',
    brightMagenta: '#d3869b',
    brightCyan: '#8ec07c',
    brightWhite: '#ebdbb2'
  },
  {
    name: 'Gruvbox Light',
    foreground: '#3c3836',
    background: '#fbf1c7',
    cursor: '#3c3836',
    selection: '#a89984',
    selectionForeground: '#fbf1c7',
    black: '#fbf1c7',
    red: '#cc241d',
    green: '#98971a',
    yellow: '#d79921',
    blue: '#458588',
    magenta: '#b16286',
    cyan: '#689d6a',
    white: '#7c6f64',
    brightBlack: '#928374',
    brightRed: '#9d0006',
    brightGreen: '#79740e',
    brightYellow: '#b57614',
    brightBlue: '#076678',
    brightMagenta: '#8f3f71',
    brightCyan: '#427b58',
    brightWhite: '#3c3836'
  },
  {
    name: 'Tokyo Night',
    foreground: '#c0caf5',
    background: '#1a1b26',
    cursor: '#c0caf5',
    selection: '#33467c',
    black: '#15161e',
    red: '#f7768e',
    green: '#9ece6a',
    yellow: '#e0af68',
    blue: '#7aa2f7',
    magenta: '#bb9af7',
    cyan: '#7dcfff',
    white: '#a9b1d6',
    brightBlack: '#414868',
    brightRed: '#f7768e',
    brightGreen: '#9ece6a',
    brightYellow: '#e0af68',
    brightBlue: '#7aa2f7',
    brightMagenta: '#bb9af7',
    brightCyan: '#7dcfff',
    brightWhite: '#c0caf5'
  },
  {
    name: 'Monokai',
    foreground: '#f8f8f2',
    background: '#272822',
    cursor: '#f8f8f0',
    selection: '#49483e',
    black: '#272822',
    red: '#f92672',
    green: '#a6e22e',
    yellow: '#f4bf75',
    blue: '#66d9ef',
    magenta: '#ae81ff',
    cyan: '#a1efe4',
    white: '#f8f8f2',
    brightBlack: '#75715e',
    brightRed: '#f92672',
    brightGreen: '#a6e22e',
    brightYellow: '#f4bf75',
    brightBlue: '#66d9ef',
    brightMagenta: '#ae81ff',
    brightCyan: '#a1efe4',
    brightWhite: '#f9f8f5'
  },
  {
    name: 'Catppuccin Mocha',
    foreground: '#cdd6f4',
    background: '#1e1e2e',
    cursor: '#f5e0dc',
    selection: '#45475a',
    black: '#45475a',
    red: '#f38ba8',
    green: '#a6e3a1',
    yellow: '#f9e2af',
    blue: '#89b4fa',
    magenta: '#f5c2e7',
    cyan: '#94e2d5',
    white: '#bac2de',
    brightBlack: '#585b70',
    brightRed: '#f38ba8',
    brightGreen: '#a6e3a1',
    brightYellow: '#f9e2af',
    brightBlue: '#89b4fa',
    brightMagenta: '#f5c2e7',
    brightCyan: '#94e2d5',
    brightWhite: '#a6adc8'
  },
  {
    name: 'GitHub Dark',
    foreground: '#c9d1d9',
    background: '#0d1117',
    cursor: '#58a6ff',
    selection: '#264f78',
    black: '#484f58',
    red: '#ff7b72',
    green: '#3fb950',
    yellow: '#d29922',
    blue: '#58a6ff',
    magenta: '#bc8cff',
    cyan: '#39c5cf',
    white: '#b1bac4',
    brightBlack: '#6e7681',
    brightRed: '#ffa198',
    brightGreen: '#56d364',
    brightYellow: '#e3b341',
    brightBlue: '#79c0ff',
    brightMagenta: '#d2a8ff',
    brightCyan: '#56d4dd',
    brightWhite: '#f0f6fc'
  },
  {
    name: 'One Light',
    foreground: '#383a42',
    background: '#fafafa',
    cursor: '#526fff',
    selection: '#5c6370',
    selectionForeground: '#fafafa',
    black: '#000000',
    red: '#e45649',
    green: '#50a14f',
    yellow: '#c18401',
    blue: '#4078f2',
    magenta: '#a626a4',
    cyan: '#0184bc',
    white: '#a0a1a7',
    brightBlack: '#4f525e',
    brightRed: '#e06c75',
    brightGreen: '#98c379',
    brightYellow: '#e5c07b',
    brightBlue: '#61afef',
    brightMagenta: '#c678dd',
    brightCyan: '#56b6c2',
    brightWhite: '#ffffff'
  },
  {
    name: 'Nord Light',
    foreground: '#3b4252',
    background: '#eceff4',
    cursor: '#88c0d0',
    selection: '#88c0d0',
    selectionForeground: '#eceff4',
    black: '#3b4252',
    red: '#bf616a',
    green: '#a3be8c',
    yellow: '#ebcb8b',
    blue: '#81a1c1',
    magenta: '#b48ead',
    cyan: '#88c0d0',
    white: '#e5e9f0',
    brightBlack: '#4c566a',
    brightRed: '#bf616a',
    brightGreen: '#a3be8c',
    brightYellow: '#ebcb8b',
    brightBlue: '#81a1c1',
    brightMagenta: '#b48ead',
    brightCyan: '#8fbcbb',
    brightWhite: '#eceff4'
  },
  {
    name: 'GitHub Light',
    foreground: '#24292f',
    background: '#ffffff',
    cursor: '#0969da',
    selection: '#0969da',
    selectionForeground: '#ffffff',
    black: '#24292f',
    red: '#cf222e',
    green: '#1a7f37',
    yellow: '#9a6700',
    blue: '#0969da',
    magenta: '#8250df',
    cyan: '#1b7c83',
    white: '#6e7781',
    brightBlack: '#57606a',
    brightRed: '#a40e26',
    brightGreen: '#116329',
    brightYellow: '#4d2d00',
    brightBlue: '#0550ae',
    brightMagenta: '#6422a1',
    brightCyan: '#1b5962',
    brightWhite: '#ffffff'
  },
  {
    name: 'Tokyo Night Light',
    foreground: '#343b58',
    background: '#d5d6db',
    cursor: '#2e7de9',
    selection: '#5a5a72',
    selectionForeground: '#d5d6db',
    black: '#0f0f14',
    red: '#8c4351',
    green: '#4b7234',
    yellow: '#8f5e15',
    blue: '#2e7de9',
    magenta: '#9854f1',
    cyan: '#006a83',
    white: '#343b58',
    brightBlack: '#5a5a72',
    brightRed: '#b64d5b',
    brightGreen: '#5a8c3c',
    brightYellow: '#a17a1e',
    brightBlue: '#3b8eea',
    brightMagenta: '#ad7efa',
    brightCyan: '#0088a8',
    brightWhite: '#b7b7cc'
  }
]

export const DEFAULT_TERMINAL_THEME = TERMINAL_THEMES[0] // Default (Solarized Light)

export const DEFAULT_TERMINAL_CONFIG: TerminalConfig = {
  fontSize: 14,
  fontFamily: 'Menlo, Monaco, "Courier New", monospace',
  theme: DEFAULT_TERMINAL_THEME,
  cursorStyle: 'block',
  cursorBlink: true,
  scrollback: 10000
}

export function getTerminalThemeByName(name?: string): TerminalTheme {
  return TERMINAL_THEMES.find((theme) => theme.name === name) || DEFAULT_TERMINAL_THEME
}

function hexToRgb(hex: string): [number, number, number] {
  const normalizedHex = hex.replace('#', '')
  const safeHex =
    normalizedHex.length === 3
      ? normalizedHex
          .split('')
          .map((char) => `${char}${char}`)
          .join('')
      : normalizedHex

  const value = Number.parseInt(safeHex, 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** 从终端主题计算全局 UI 配色 */
export interface ThemeColors {
  bg: string
  surface: string
  header: string
  border: string
  text: string
  muted: string
  subtle: string
  accent: string
  danger: string
  success: string
  warning: string
  inputBg: string
  hoverBg: string
  sidebarBg: string
}

export function getThemeColors(theme: TerminalTheme): ThemeColors {
  const bg = theme.background
  const fg = theme.foreground
  const muted = theme.brightBlack || '#64748b'
  const [r, g, b] = hexToRgb(bg)
  const isLight = 0.299 * r + 0.587 * g + 0.114 * b > 140

  const border = withAlpha(muted, isLight ? 0.25 : 0.28)
  const surface = isLight ? mixColors(bg, '#000000', 0.06) : mixColors(bg, '#ffffff', 0.06)
  const header = isLight ? mixColors(bg, '#000000', 0.04) : mixColors(bg, '#ffffff', 0.03)
  const sidebarBg = isLight ? mixColors(bg, '#000000', 0.03) : mixColors(bg, '#000000', 0.14)
  const inputBg = isLight ? '#ffffff' : mixColors(bg, '#000000', 0.22)
  const hoverBg = theme.selection || (isLight ? withAlpha('#000000', 0.06) : withAlpha('#ffffff', 0.08))
  return {
    bg,
    surface,
    header,
    border,
    text: fg,
    muted,
    subtle: withAlpha(muted, 0.7),
    accent: theme.blue || '#38bdf8',
    danger: theme.red || '#f87171',
    success: theme.green || '#34d399',
    warning: theme.yellow || '#fbbf24',
    inputBg,
    hoverBg,
    sidebarBg
  }
}

export function mixColors(colorA: string, colorB: string, weight: number): string {
  const [r1, g1, b1] = hexToRgb(colorA)
  const [r2, g2, b2] = hexToRgb(colorB)
  const blend = (start: number, end: number): number =>
    Math.round(start + (end - start) * weight)

  const toHex = (value: number): string => value.toString(16).padStart(2, '0')

  return `#${toHex(blend(r1, r2))}${toHex(blend(g1, g2))}${toHex(blend(b1, b2))}`
}
