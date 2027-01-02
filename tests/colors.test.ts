import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** حارس الألوان: أي لون يُكتب مباشرة خارج styles/tokens.css يوقف الفحص، حتى لا ترجع الألوان المتفرقة */
const walk = (d: string): string[] => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
const RAW = /#[0-9a-f]{6}\b|rgba?\(\s*(?!0\s*,\s*0\s*,\s*0\b|255\s*,\s*255\s*,\s*255\b)\d/i
const PALETTE = /\b(?:bg|text|border|ring|from|via|to|fill|stroke|shadow)-(?:red|rose|pink|amber|yellow|orange|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|slate|gray|zinc)-\d{2,3}\b/
// ملفات تحتاج رقم لون فعلي: رسم السماء والأرض ببطاقة الساعة، شريط المتصفح، الصور والـ PDF، نافذة طباعة الباركود، القصاصات
const ALLOWED = /tokens\.css|app\/layout\.tsx|app\/manifest\.ts|lib\/(theme|confetti)\.ts|lib\/tools\/|lib\/clock\/|BarcodeUploader|CompanyDetailsModal|auth\/zz/

describe('colors', () => {
  it('live only in styles/tokens.css', () => {
    const bad = ['app', 'components', 'lib', 'styles'].flatMap(walk).filter(f => /\.(tsx?|css)$/.test(f) && !ALLOWED.test(f)).flatMap(f =>
      readFileSync(f, 'utf8').split('\n').map((l, i) => [l, `${f}:${i + 1}`]).filter(([l]) => RAW.test(l) || PALETTE.test(l)).map(([, at]) => at))
    assert.deepEqual(bad, [])
  })
})
