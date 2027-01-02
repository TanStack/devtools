import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const entry = readFileSync(join(root, 'src/index.tsx'), 'utf8')
const fixture = readFileSync(join(root, 'src/a11y-audit-fixture.tsx'), 'utf8')

assert.match(
  entry,
  /import\s+\{\s*a11yDevtoolsPlugin\s*\}\s+from\s+['"]@tanstack\/devtools-a11y\/react['"]/,
)
assert.equal(entry.match(/a11yDevtoolsPlugin\(\)/g)?.length, 1)
assert.match(entry, /import\.meta\.env\.DEV\s*&&\s*<A11yAuditFixture\s*\/>/)
assert.match(fixture, /import ['"]\.\/a11y-audit-fixture\.css['"]/)
assert.match(fixture, /data-testid="a11y-image-alt"[^>]*src=[^>]*\/>/)
assert.doesNotMatch(fixture, /data-testid="a11y-image-alt"[^>]*\balt=/)
assert.match(
  fixture,
  /<button\s+data-testid="a11y-button-name"\s+type="button"\s*\/>/,
)
assert.match(fixture, /<input\s+data-testid="a11y-label"\s+type="text"\s*\/>/)
assert.doesNotMatch(fixture, /setTimeout|setInterval|fetch\(|https?:\/\//)
