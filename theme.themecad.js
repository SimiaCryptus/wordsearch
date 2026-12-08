export default {
  project: 'Predictive Markov Wordsearch',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute', 'class'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `space oklab
units none deg
gamut srgb

var canvasL  = 0.21  locked
var canvasC  = 0.08  locked
var canvasH  = 274   locked
var brandL   = 0.78  locked
var brandC   = 0.16  locked
var brandH   = 292   locked
var stepL    = 0.06  locked
var textL    = 0.94  locked
var mutedL   = 0.80  locked
var borderL  = 0.68  locked
var focalL   = 0.93  locked
var accentC  = 0.15  locked

# orientation references (not exported)
point readingGray at oklch(86% 0.04 275)   orientation
point dangerRef   at oklch(78% 0.16 25)    orientation
point warningRef  at oklch(82% 0.15 82)    orientation
point successRef  at oklch(80% 0.15 152)   orientation

# primary tokens
point canvas      at oklch(21% 0.08 274)   derived
point brand       at oklch(78% 0.16 292)   derived
point brandHover  at oklch(84% 0.13 292)   derived

# UI surfaces & typography
point surface1    at oklch(27% 0.08 284)   derived
point surface2    at oklch(33% 0.08 294)   derived
point text        at oklch(94% 0.04 275)   derived
point textMuted   at oklch(80% 0.04 275)   derived
point border      at oklch(68% 0.10 292)   derived
point link        at oklch(78% 0.16 292)   derived

# wordsearch focal & gameplay tokens
point accent      at oklch(80% 0.15 210)   derived
point onAccent    at oklch(21% 0.08 274)   derived
point player      at oklch(93% 0.10 292)   derived
point bonus       at oklch(80% 0.15 352)   derived
point danger      at oklch(80% 0.16 25)    derived
point warning     at oklch(82% 0.15 82)    derived
point success     at oklch(80% 0.15 152)   derived

# anchor targets (soft in L so contrast + gamut win; strong in C/H)
L canvas = canvasL weight 0.6
C canvas = canvasC weight 6
H canvas = canvasH weight 5
L brand  = brandL  weight 0.6
C brand  = brandC  weight 4
H brand  = brandH  weight 5

# strict sRGB gamut enforcement on all exported tokens
gamut canvas     <= 0 weight 30
gamut brand      <= 0 weight 30
gamut brandHover <= 0 weight 30
gamut surface1   <= 0 weight 30
gamut surface2   <= 0 weight 30
gamut text       <= 0 weight 30
gamut textMuted  <= 0 weight 30
gamut border     <= 0 weight 30
gamut link       <= 0 weight 30
gamut accent     <= 0 weight 30
gamut onAccent   <= 0 weight 30
gamut player     <= 0 weight 30
gamut bonus      <= 0 weight 30
gamut danger     <= 0 weight 30
gamut warning    <= 0 weight 30
gamut success    <= 0 weight 30

# chromatic surface ramp
dL canvas surface1   = stepL weight 2.5
dL surface1 surface2 = stepL weight 2.5
distance canvas surface1   >= 0.05 weight 5
distance surface1 surface2 >= 0.05 weight 5
dH canvas surface1   = 10 weight 0.6
dH surface1 surface2 = 10 weight 0.6
lock C canvas surface1 surface2 weight 1.2

# reading family
lock H readingGray text textMuted
lock C readingGray text textMuted weight 1.5
L text      = textL  weight 0.3
L textMuted = mutedL weight 0.3
contrast text canvas        >= 7   weight 5
contrast text surface1      >= 5.5 weight 4
contrast text surface2      >= 4.5 weight 4
contrast textMuted canvas   >= 4.5 weight 4
contrast textMuted surface1 >= 4   weight 3
contrast textMuted surface2 >= 3.5 weight 3

# borders, brand, brandHover, link, accent, onAccent, bonus
lock H brand border weight 1.5
C border = 0.10 weight 1.5
L border = borderL weight 0.3
contrast border canvas >= 3 weight 3

contrast brand canvas >= 4.5 weight 4
lock H brand brandHover
dL brand brandHover = stepL weight 1.5
C brandHover = 0.13 weight 1.2
contrast brandHover canvas >= 4.5 weight 4

lock H brand link
lock L brand link weight 0.5
lock C brand link weight 0.5
contrast link canvas   >= 4.5 weight 4
contrast link surface1 >= 4   weight 3

dH brand accent = 175
lock L brand accent weight 0.5
C accent = accentC weight 2
contrast accent canvas >= 4.5 weight 4

lock H canvas onAccent weight 1.5
lock C canvas onAccent weight 1.2
L onAccent = canvasL weight 0.6
contrast onAccent brand  >= 4.5 weight 5
contrast onAccent accent >= 4.5 weight 4

dH brand bonus = 60
lock L brand bonus weight 0.5
C bonus = accentC weight 2
contrast bonus canvas >= 4.5 weight 4

# focal selection / active anchor cell
lock H brand player
L player = focalL weight 0.3
C player = 0.10 weight 1.5
contrast player canvas >= 7 weight 5

# semantic status
lock H dangerRef danger
lock L brand danger weight 0.5
C danger = 0.15 weight 2
contrast danger canvas >= 4.5 weight 4

lock H warningRef warning
lock L brand warning weight 0.5
C warning = 0.14 weight 2
contrast warning canvas >= 4.5 weight 4

lock H successRef success
lock L brand success weight 0.5
C success = 0.14 weight 2
contrast success canvas >= 4.5 weight 4

# ---- 8 Canonical Core themes -------------------------------------------

theme mainMenu {
  var canvasL = 0.21
  var canvasC = 0.08
  var canvasH = 274
  var brandL  = 0.78
  var brandC  = 0.16
  var brandH  = 292
  canvas      at oklch(21% 0.08 274)
  brand       at oklch(78% 0.16 292)
  brandHover  at oklch(84% 0.13 292)
  readingGray at oklch(86% 0.04 275)
  surface1    at oklch(27% 0.08 284)
  surface2    at oklch(33% 0.08 294)
  text        at oklch(94% 0.04 275)
  textMuted   at oklch(80% 0.04 275)
  border      at oklch(68% 0.10 292)
  link        at oklch(78% 0.16 292)
  accent      at oklch(78% 0.15 107)
  onAccent    at oklch(21% 0.08 274)
  bonus       at oklch(78% 0.15 352)
  player      at oklch(93% 0.10 292)
}

theme newGame {
  var canvasL = 0.96
  var canvasC = 0.015
  var canvasH = 250
  var brandL  = 0.46
  var brandC  = 0.16
  var brandH  = 252
  var stepL   = -0.05
  var textL   = 0.22
  var mutedL  = 0.44
  var borderL = 0.52
  var focalL  = 0.28
  var accentC = 0.13
  canvas      at oklch(96% 0.015 250)
  brand       at oklch(46% 0.16 252)
  brandHover  at oklch(41% 0.13 252)
  readingGray at oklch(28% 0.02 255)
  surface1    at oklch(91% 0.015 260)
  surface2    at oklch(86% 0.015 270)
  text        at oklch(22% 0.02 255)
  textMuted   at oklch(44% 0.02 255)
  border      at oklch(52% 0.10 252)
  link        at oklch(46% 0.16 252)
  accent      at oklch(46% 0.13 67)
  onAccent    at oklch(96% 0.015 250)
  bonus       at oklch(46% 0.13 312)
  player      at oklch(28% 0.10 252)
  danger      at oklch(46% 0.15 25)
  warning     at oklch(46% 0.12 82)
  success     at oklch(46% 0.13 152)
}

theme hardcoreMode {
  var canvasL = 0.10
  var canvasC = 0.005
  var canvasH = 260
  var brandL  = 0.90
  var brandC  = 0.16
  var brandH  = 95
  var stepL   = 0.06
  var textL   = 0.98
  var mutedL  = 0.86
  var borderL = 0.78
  var focalL  = 0.96
  canvas      at oklch(10% 0.005 260)
  brand       at oklch(90% 0.16 95)
  brandHover  at oklch(95% 0.13 95)
  readingGray at oklch(96% 0.005 260)
  surface1    at oklch(16% 0.005 270)
  surface2    at oklch(22% 0.005 280)
  text        at oklch(98% 0.005 260)
  textMuted   at oklch(86% 0.005 260)
  border      at oklch(78% 0.10 95)
  link        at oklch(90% 0.16 95)
  accent      at oklch(90% 0.15 270)
  onAccent    at oklch(10% 0.005 260)
  bonus       at oklch(90% 0.15 155)
  player      at oklch(96% 0.10 95)
}

theme synthwave {
  var canvasL = 0.27
  var canvasC = 0.12
  var canvasH = 305
  var brandL  = 0.80
  var brandC  = 0.16
  var brandH  = 340
  canvas      at oklch(27% 0.12 305)
  brand       at oklch(80% 0.16 340)
  brandHover  at oklch(86% 0.13 340)
  readingGray at oklch(86% 0.04 315)
  surface1    at oklch(33% 0.12 315)
  surface2    at oklch(39% 0.12 325)
  text        at oklch(94% 0.04 315)
  textMuted   at oklch(80% 0.04 315)
  border      at oklch(68% 0.10 340)
  link        at oklch(80% 0.16 340)
  accent      at oklch(80% 0.15 155)
  onAccent    at oklch(27% 0.12 305)
  bonus       at oklch(80% 0.15 40)
  player      at oklch(93% 0.10 340)
}

theme hydroZone {
  var canvasL = 0.28
  var canvasC = 0.13
  var canvasH = 262
  var brandL  = 0.82
  var brandC  = 0.16
  var brandH  = 78
  canvas      at oklch(28% 0.13 262)
  brand       at oklch(82% 0.16 78)
  brandHover  at oklch(88% 0.13 78)
  readingGray at oklch(88% 0.04 220)
  surface1    at oklch(34% 0.13 272)
  surface2    at oklch(40% 0.13 282)
  text        at oklch(95% 0.04 220)
  textMuted   at oklch(82% 0.04 220)
  border      at oklch(70% 0.10 78)
  link        at oklch(82% 0.16 78)
  accent      at oklch(82% 0.15 253)
  onAccent    at oklch(28% 0.13 262)
  bonus       at oklch(82% 0.15 138)
  player      at oklch(93% 0.10 78)
}

theme jungleBiome {
  var canvasL = 0.27
  var canvasC = 0.075
  var canvasH = 165
  var brandL  = 0.82
  var brandC  = 0.16
  var brandH  = 128
  canvas      at oklch(27% 0.075 165)
  brand       at oklch(82% 0.16 128)
  brandHover  at oklch(88% 0.13 128)
  readingGray at oklch(88% 0.04 145)
  surface1    at oklch(33% 0.075 175)
  surface2    at oklch(39% 0.075 185)
  text        at oklch(95% 0.04 145)
  textMuted   at oklch(82% 0.04 145)
  border      at oklch(70% 0.10 128)
  link        at oklch(82% 0.16 128)
  accent      at oklch(82% 0.15 303)
  onAccent    at oklch(27% 0.075 165)
  bonus       at oklch(82% 0.15 188)
  player      at oklch(93% 0.10 128)
}

theme questLog {
  var canvasL = 0.92
  var canvasC = 0.045
  var canvasH = 64
  var brandL  = 0.48
  var brandC  = 0.16
  var brandH  = 28
  var stepL   = -0.05
  var textL   = 0.22
  var mutedL  = 0.42
  var borderL = 0.50
  var focalL  = 0.28
  var accentC = 0.13
  canvas      at oklch(92% 0.045 64)
  brand       at oklch(48% 0.16 28)
  brandHover  at oklch(43% 0.13 28)
  readingGray at oklch(28% 0.03 45)
  surface1    at oklch(87% 0.045 74)
  surface2    at oklch(82% 0.045 84)
  text        at oklch(22% 0.03 45)
  textMuted   at oklch(42% 0.03 45)
  border      at oklch(50% 0.10 28)
  link        at oklch(48% 0.16 28)
  accent      at oklch(48% 0.13 203)
  onAccent    at oklch(92% 0.045 64)
  bonus       at oklch(48% 0.13 88)
  player      at oklch(28% 0.10 28)
  danger      at oklch(48% 0.15 25)
  warning     at oklch(48% 0.12 82)
  success     at oklch(48% 0.13 152)
}

theme powerUp {
  var canvasL = 0.93
  var canvasC = 0.042
  var canvasH = 132
  var brandL  = 0.45
  var brandC  = 0.14
  var brandH  = 152
  var stepL   = -0.05
  var textL   = 0.22
  var mutedL  = 0.42
  var borderL = 0.50
  var focalL  = 0.28
  var accentC = 0.13
  canvas      at oklch(93% 0.042 132)
  brand       at oklch(45% 0.14 152)
  brandHover  at oklch(40% 0.13 152)
  readingGray at oklch(28% 0.03 140)
  surface1    at oklch(88% 0.042 142)
  surface2    at oklch(83% 0.042 152)
  text        at oklch(22% 0.03 140)
  textMuted   at oklch(42% 0.03 140)
  border      at oklch(50% 0.10 152)
  link        at oklch(45% 0.14 152)
  accent      at oklch(45% 0.13 327)
  onAccent    at oklch(93% 0.042 132)
  bonus       at oklch(45% 0.13 212)
  player      at oklch(28% 0.10 152)
  danger      at oklch(45% 0.15 25)
  warning     at oklch(45% 0.12 82)
  success     at oklch(45% 0.13 152)
}

solver gauss-newton iterations 250 tolerance 1e-6`,

  preview: {
    html: `<h2>Markov Wordsearch</h2>
<p>Find hidden words on <code>canvas</code>. <span class="muted">Timer 01:42</span></p>
<div class="card"><b>surface1</b><div class="card"><b>surface2</b></div></div>
<p><span class="btn">New Game</span> <span class="badge">Found</span> <span class="bonus">Bonus</span></p>`,
    css: `body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; background: var(--color-canvas); color: var(--color-text); }
.muted { color: var(--color-text-muted); }
.card { background: var(--color-surface-1); border: 1px solid var(--color-border); border-radius: 8px; padding: 12px; margin: 12px 0; }
.card .card { background: var(--color-surface-2); }
.btn { display: inline-block; background: var(--color-brand); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }
.badge { display: inline-block; background: var(--color-success); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }
.bonus { display: inline-block; background: var(--color-bonus); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }`,
  },
};
