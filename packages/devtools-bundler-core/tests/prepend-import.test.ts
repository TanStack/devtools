import { describe, expect, it } from 'vitest'
import { prependImport } from '../src/prepend-import'

const PIPE = `import 'pipe';`

describe('prependImport', () => {
  it.each([
    ['other imports', `// a\nimport './a'`, `${PIPE}// a\nimport './a'`],
    ['a decorator', `@a export class A {}`, `${PIPE}@a export class A {}`],
    ['a hashbang', `#!/bin/node\nrun()`, `#!/bin/node\n${PIPE}run()`],
    [
      'a hashbang and a directive',
      `#!/bin/node\r\n'use a'\r\nrun()`,
      `#!/bin/node\r\n'use a';${PIPE}\r\nrun()`,
    ],
    [
      'several directives',
      `/* a */ 'use a'; "use b"; run()`,
      `/* a */ 'use a'; "use b";${PIPE} run()`,
    ],
    [
      'a comment in a directive',
      `'use a' /* a */; run()`,
      `'use a' /* a */;${PIPE} run()`,
    ],
    [
      'a directive that ends in a comment with a new line',
      `'use a' /*\n*/ run()`,
      `'use a';${PIPE} /*\n*/ run()`,
    ],
    [
      'a string that is not a directive',
      `'use a'\n.length`,
      `${PIPE}'use a'\n.length`,
    ],
  ])('should add the import before %s', (_name, code, expected) => {
    expect(prependImport(code, '/a.ts', 'pipe')).toBe(expected)
  })

  it.each([
    ['/a.ts', `const a = <string>b`],
    ['/a.mts', `const a = <string>b`],
    ['/a.tsx', `const a: string = <a />`],
    ['/a.js', `const a = <a />`],
    ['/index.html?html-proxy&index=0.js', `run()`],
  ])('should parse the syntax of %s', (id, code) => {
    expect(prependImport(code, id, 'pipe')).toBe(`${PIPE}${code}`)
  })

  it.each([
    ['is empty', ''],
    ['only has a directive', `'use a'`],
    ['cannot be parsed', `const = 1`],
  ])('should return nothing if the module %s', (_name, code) => {
    expect(prependImport(code, '/a.ts', 'pipe')).toBeUndefined()
  })
})
