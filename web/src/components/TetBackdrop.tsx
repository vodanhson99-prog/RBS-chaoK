import type { CSSProperties } from 'react'

const PETALS = [
  { left: '5%', size: '15px', dur: '21s', delay: '-4s', drift: '9vw', spin: '190deg', opacity: '.52' },
  { left: '17%', size: '11px', dur: '17s', delay: '-11s', drift: '6vw', spin: '-160deg', opacity: '.42' },
  { left: '29%', size: '18px', dur: '25s', delay: '-18s', drift: '10vw', spin: '230deg', opacity: '.44' },
  { left: '44%', size: '12px', dur: '19s', delay: '-7s', drift: '7vw', spin: '-210deg', opacity: '.4' },
  { left: '61%', size: '16px', dur: '23s', delay: '-15s', drift: '8vw', spin: '200deg', opacity: '.48' },
  { left: '76%', size: '11px', dur: '18s', delay: '-2s', drift: '5vw', spin: '-170deg', opacity: '.4' },
  { left: '89%', size: '14px', dur: '22s', delay: '-13s', drift: '6vw', spin: '220deg', opacity: '.46' },
]

const SPARKLES = ['1', '2', '3', '4', '5', '6']

export default function TetBackdrop() {
  return <div className="tet-backdrop" aria-hidden="true">
    <span className="tet-lantern tet-lantern--l" />
    <span className="tet-lantern tet-lantern--r" />
    <span className="tet-lixi tet-lixi--l" />
    <span className="tet-lixi tet-lixi--r" />
    {SPARKLES.map(n => <span key={n} className={`tet-sparkle tet-sparkle--${n}`} />)}
    {PETALS.map((p, i) => <span key={i} className={`tet-petal tet-petal--${i + 1}`} style={{
      left: p.left,
      width: p.size,
      '--tet-dur': p.dur,
      '--tet-delay': p.delay,
      '--tet-drift': p.drift,
      '--tet-spin': p.spin,
      '--tet-o': p.opacity,
    } as CSSProperties} />)}
  </div>
}
