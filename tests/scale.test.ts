/** المقاييس (خط، زوايا، ظلال، مسافات) تُؤخذ من styles/tokens.css فقط. الطباعة (pt/mm) مستثناة لأنها ورق لا شاشة. */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
const files = ['app', 'components', 'styles'].flatMap(walk).filter(f => /\.(tsx|css)$/.test(f) && !/tokens\.css|auth\/zz|CasePrint/.test(f))
const find = (re: RegExp, bad: (m: RegExpMatchArray) => boolean = () => true) =>
  files.flatMap(f => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (/\d(pt|mm)\b/.test(l) ? [] : [...l.matchAll(re)].filter(bad).map(m => `${f}:${i + 1} ${m[0]}`))))

const SPACES = [0, 1, 2, 4, 8, 12, 16, 24, 32, 48]

describe('scale', () => {
  it('font sizes come from --fs-*', () => {
    assert.deepEqual(find(/(?:font-size|fontSize): *'?(?:\d|clamp)[^;,}]*|(?<![\w-])text-(?:\[\d[^\]]*\]|lg|[3-9]xl)(?![\w-])/g, m => !m[0].includes('em')), [])
  })
  it('weights are 400, 500 or 700', () => {
    assert.deepEqual(find(/(?:font-weight|fontWeight): *(?:600|800|900)|(?<![\w-])font-(?:semibold|extrabold|black)(?![\w-])/g), [])
  })
  it('radii come from --r-*', () => {
    // «border-radius:12px» بلا فراغ = صفحة طباعة الباركود المنفصلة (لا ترى tokens.css)
    assert.deepEqual(find(/(?:border-radius|borderRadius): +'?[1-9]\d*(?:px|\b(?!%))|(?<![\w-])rounded-(?:xl|2xl|3xl|\[)/g), [])
  })
  it('only two elevations: --sh-card and --sh-modal', () => {
    assert.deepEqual(find(/(?<![\w-])shadow-(?:2xs|xs|sm|md|lg|xl|2xl|\[)|var\(--(?:shadow-|sh-[123]|glass-shadow)/g), [])
  })
  it('spacing is on the 4/8/12/16/24/32/48 grid', () => {
    const list = find(/(?<![\w-])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?: *(?:'[^']*'|[^;}']+)/g, m =>
      !/env\(|calc\(/.test(m[0]) && [...m[0].matchAll(/(\d+(?:\.\d+)?)px/g)].some(([, n]) => +n < 64 && !SPACES.includes(+n)))
    assert.deepEqual(list, [])
  })
  it('surfaces stay flat: no light edges or inner shadows, one orange for fills', () => {
    assert.deepEqual(find(/inset 0 -?[1-9][^;]*|background(?:-color)?: *var\(--accent\)/g), [])
  })
})
