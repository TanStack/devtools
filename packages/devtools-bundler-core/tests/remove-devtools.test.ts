import { describe, expect, it } from 'vitest'
import { removeDevtools } from '../src/remove-devtools'

const removeEmptySpace = (str: string) => {
  return str.replace(/\s/g, '').trim()
}

describe('remove-devtools', () => {
  it('removes devtools if Imported directly', () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { TanStackDevtools } from '@tanstack/react-devtools'
 

 
export default function DevtoolsExample() {
  return (
    <>
      <TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          },
          {
            name: 'TanStack Router',
            render: <TanStackRouterDevtoolsPanel router={router} />,
          },
          /* {
            name: "The actual app",
            render: <iframe style={{ width: '100%', height: '100%' }} src="http://localhost:3005" />,
          } */
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}

        `,
        'test.jsx',
      )!.code,
    )
    expect(output).toBe(
      removeEmptySpace(`
          import {
            Link,
            Outlet,
            RouterProvider,
            createRootRoute,
            createRoute,
            createRouter,
          } from '@tanstack/react-router'

          export default function DevtoolsExample() {
            return (
              <>
                <RouterProvider router={router} />
              </>
            )
          }
        `),
    )
  })

  it("removes devtools if Imported and renamed with 'as'", () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { TanStackDevtools as Devtools } from '@tanstack/react-devtools'



export default function DevtoolsExample() {
  return (
    <>
      <Devtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          },
          {
            name: 'TanStack Router',
            render: <TanStackRouterDevtoolsPanel router={router} />,
          },
          /* {
            name: "The actual app",
            render: <iframe style={{ width: '100%', height: '100%' }} src="http://localhost:3005" />,
          } */
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}

        `,
        'test.jsx',
      )!.code,
    )
    expect(output).toBe(
      removeEmptySpace(`
          import {
            Link,
            Outlet,
            RouterProvider,
            createRootRoute,
            createRoute,
            createRouter,
          } from '@tanstack/react-router'

          export default function DevtoolsExample() {
            return (
              <>
                <RouterProvider router={router} />
              </>
            )
          }
        `),
    )
  })

  it('removes devtools if Imported as * then used as a subcomponent', () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import * as Tools from '@tanstack/react-devtools'



export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          },
          {
            name: 'TanStack Router',
            render: <TanStackRouterDevtoolsPanel router={router} />,
          },
          /* {
            name: "The actual app",
            render: <iframe style={{ width: '100%', height: '100%' }} src="http://localhost:3005" />,
          } */
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}

        `,
        'test.jsx',
      )!.code,
    )
    expect(output).toBe(
      removeEmptySpace(`
          import {
            Link,
            Outlet,
            RouterProvider,
            createRootRoute,
            createRoute,
            createRouter,
          } from '@tanstack/react-router'

          export default function DevtoolsExample() {
            return (
              <>
                <RouterProvider router={router} />
              </>
            )
          }
        `),
    )
  })

  it('removes devtools and all possible variations of the plugins', () => {
    const output = removeEmptySpace(
      removeDevtools(
        ` 
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import * as Tools from '@tanstack/react-devtools'
 

 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          },
                 {
            name: 'TanStack Query',
            render: () => <ReactQueryDevtoolsPanel />,
          },
          {
            name: 'TanStack Router',
            render: TanStackRouterDevtoolsPanel,
          },
          some()
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
        'test.jsx',
      )!.code,
    )

    expect(output).toBe(
      removeEmptySpace(`
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'

export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
    )
  })

  describe('removing plugin imports', () => {
    it('removes the plugin import from the import array if multiple import identifiers exist', () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import { ReactQueryDevtoolsPanel, test } from '@tanstack/react-query-devtools'
 
import * as Tools from '@tanstack/react-devtools'
 

 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
   import { test } from '@tanstack/react-query-devtools'

export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })

    it("doesn't remove the whole import if imported with * as", () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import * as Stuff from '@tanstack/react-query-devtools'
 
import * as Tools from '@tanstack/react-devtools'
 

 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <Stuff.ReactQueryDevtoolsPanel />,
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
   import * as Stuff from '@tanstack/react-query-devtools'

export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })

    it('removes the import completely if nothing is left', () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools' 
import * as Tools from '@tanstack/react-devtools' 
 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: <ReactQueryDevtoolsPanel />,
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })

    it('removes the import when a plugin factory is called directly in the plugins array', () => {
      const output = removeEmptySpace(
        removeDevtools(
          `
import { TanStackDevtools } from '@tanstack/react-devtools'
import { hotkeysDevtoolsPlugin } from '@tanstack/react-hotkeys-devtools'

export const App = () => (
  <TanStackDevtools plugins={[hotkeysDevtoolsPlugin()]} />
)
`,
          'test.tsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export const App = () => (null)
`),
      )
    })

    it('removes the import when a plugin identifier is used directly in the plugins array', () => {
      const output = removeEmptySpace(
        removeDevtools(
          `
import { TanStackDevtools } from '@tanstack/react-devtools'
import { myPlugin } from './my-plugin'

export const App = () => (
  <TanStackDevtools plugins={[myPlugin]} />
)
`,
          'test.tsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export const App = () => (null)
`),
      )
    })

    it('retains plugin imports referenced by an export or a call outside devtools', () => {
      const output = removeDevtools(
        `
import { TanStackDevtools } from '@tanstack/react-devtools'
import { exportedPlugin, createPlugin, removedPlugin } from './plugins'

export { exportedPlugin }
export const standalone = createPlugin()
export const App = () => (
  <TanStackDevtools plugins={[exportedPlugin, createPlugin(), removedPlugin]} />
)
`,
        'test.tsx',
      )

      expect(output?.code).toContain(
        "import { exportedPlugin, createPlugin } from './plugins'",
      )
      expect(output?.code).not.toContain('removedPlugin')
    })

    it('preserves a default specifier when removing a named plugin', () => {
      const output = removeDevtools(
        `
import { TanStackDevtools } from '@tanstack/react-devtools'
import Widget, { myPlugin } from './plugins'

export const App = () => (
  <>
    <Widget />
    <TanStackDevtools plugins={[myPlugin]} />
  </>
)
`,
        'test.tsx',
      )

      expect(output?.code).toContain("import Widget from './plugins'")
      expect(output?.code).not.toContain('myPlugin')
      expect(output?.code).toContain('<Widget />')
    })

    it('removes the import completely even if used as a function instead of jsx', () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import { plugin } from '@tanstack/react-query-devtools' 
import * as Tools from '@tanstack/react-devtools' 
 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: plugin()
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })

    it('removes the import completely even if used as a function inside of render', () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools' 
import * as Tools from '@tanstack/react-devtools' 
 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: () => <ReactQueryDevtoolsPanel />
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })

    it('removes the import completely even if used as a reference inside of render', () => {
      const output = removeEmptySpace(
        removeDevtools(
          ` 
      import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools' 
import * as Tools from '@tanstack/react-devtools' 
 
export default function DevtoolsExample() {
  return (
    <>
      <Tools.TanStackDevtools
        eventBusConfig={{
          connectToServerBus: true,
        }}
        plugins={[
          {
            name: 'TanStack Query',
            render: ReactQueryDevtoolsPanel
          } 
        ]}
      />
      <RouterProvider router={router} />
    </>
  )
}`,
          'test.jsx',
        )!.code,
      )

      expect(output).toBe(
        removeEmptySpace(`
export default function DevtoolsExample() {
  return (
    <>
      <RouterProvider router={router} />
    </>
  )
}
          `),
      )
    })
  })

  describe('keeping devtools imports that are still used', () => {
    it.each([
      [
        'named',
        "import { TanStackDevtools } from '@tanstack/vue-devtools'",
        'TanStackDevtools',
      ],
      [
        'renamed',
        "import { TanStackDevtools as Devtools } from '@tanstack/vue-devtools'",
        'Devtools',
      ],
      ['default', "import Devtools from '@tanstack/vue-devtools'", 'Devtools'],
      [
        'namespace',
        "import * as Devtools from '@tanstack/vue-devtools'",
        'Devtools',
      ],
    ])(
      'keeps a %s import used outside the removed element',
      (_, statement, name) => {
        const output = removeDevtools(
          `${statement}
export const components = [${name}]
export const App = () => <><${name} /></>
`,
          'test.tsx',
        )

        expect(output!.code).toBe(`${statement}
export const components = [${name}]
export const App = () => <></>
`)
      },
    )

    it.each([
      ['named', "import { TanStackDevtools } from '@tanstack/vue-devtools'"],
      [
        'renamed',
        "import { TanStackDevtools as Devtools } from '@tanstack/vue-devtools'",
      ],
      ['default', "import Devtools from '@tanstack/vue-devtools'"],
      ['namespace', "import * as Devtools from '@tanstack/vue-devtools'"],
    ])('removes a %s import that is not used', (_, statement) => {
      const output = removeDevtools(
        `${statement}
export const a = 1
`,
        'test.tsx',
      )

      expect(output!.code).toBe('export const a = 1\n')
    })

    it('removes only the side-effect import of the devtools', () => {
      const output = removeDevtools(
        `import './styles.css'
import '@tanstack/devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
export const a = 1
`,
        'test.tsx',
      )

      expect(output!.code).toBe("import './styles.css'\nexport const a = 1\n")
    })

    it('removes a side-effect import of the devtools that is the only devtools import', () => {
      const output = removeDevtools(
        `import '@tanstack/devtools'
export const a = 1
`,
        'test.tsx',
      )

      expect(output!.code).toBe('export const a = 1\n')
    })

    it.each([
      ['a member property', 'export const a = registry.TanStackDevtools'],
      ['an object key', 'export const a = { TanStackDevtools: 1 }'],
      ['a class member', 'export class A { TanStackDevtools = 1 }'],
      ['a type member', 'export interface A { TanStackDevtools: string }'],
      ['a JSX member', 'export const a = <Registry.TanStackDevtools />'],
      ['a JSX attribute', 'export const a = <Registry TanStackDevtools />'],
    ])('removes an import whose name is only used as %s', (_, usage) => {
      const output = removeDevtools(
        `import { TanStackDevtools } from '@tanstack/react-devtools'
${usage}
`,
        'test.tsx',
      )

      expect(output!.code).toBe(`${usage}\n`)
    })

    it.each([
      ['a computed member', 'export const a = registry[TanStackDevtools]'],
      ['a computed key', 'export const a = { [TanStackDevtools]: 1 }'],
      ['a shorthand property', 'export const a = { TanStackDevtools }'],
      ['the object of a member', 'export const a = TanStackDevtools.name'],
    ])('keeps an import used as %s', (_, usage) => {
      expect(
        removeDevtools(
          `import { TanStackDevtools } from '@tanstack/react-devtools'
${usage}
`,
          'test.tsx',
        ),
      ).toBeUndefined()
    })

    it.each([
      [
        'a named specifier',
        "import { TanStackDevtools, other } from '@tanstack/react-devtools'",
        "import { other } from '@tanstack/react-devtools'",
      ],
      [
        'a default specifier',
        "import other, { TanStackDevtools } from '@tanstack/react-devtools'",
        "import other from '@tanstack/react-devtools'",
      ],
      [
        'a namespace specifier',
        "import TanStackDevtools, * as other from '@tanstack/react-devtools'",
        "import * as other from '@tanstack/react-devtools'",
      ],
      [
        'a type specifier',
        "import type { TanStackDevtools, other } from '@tanstack/react-devtools'",
        "import type { other } from '@tanstack/react-devtools'",
      ],
    ])('keeps only %s that is still used', (_, statement, expected) => {
      const output = removeDevtools(
        `${statement}
export type Other = typeof other
export const App = () => <><TanStackDevtools /></>
`,
        'test.tsx',
      )

      expect(output!.code).toBe(`${expected}
export type Other = typeof other
export const App = () => <></>
`)
    })

    it.each([
      [
        "a Vue '<script setup>' module that only returns the binding",
        'App.vue?vue&type=script&setup=true&lang.ts',
        `import { defineComponent as _defineComponent } from 'vue'
import { TanStackDevtools } from '@tanstack/vue-devtools'

export default /*@__PURE__*/_defineComponent({
  setup(__props, { expose: __expose }) {
    __expose();
    const __returned__ = { get TanStackDevtools() { return TanStackDevtools } }
    return __returned__
  }
})
`,
      ],
      [
        "a Vue 'components' option",
        'App.vue?vue&type=script&lang.ts',
        `import { defineComponent } from 'vue'
import { TanStackDevtools } from '@tanstack/vue-devtools'

export default defineComponent({ components: { TanStackDevtools } })
`,
      ],
      [
        "an Angular component's 'imports'",
        'app.component.ts',
        `import { Component } from '@angular/core'
import { TanStackDevtools } from '@tanstack/angular-devtools'

@Component({ imports: [TanStackDevtools], template: '<tanstack-devtools />' })
export class App {}
`,
      ],
      [
        'the core class',
        'main.ts',
        `import { TanStackDevtoolsCore } from '@tanstack/devtools'

new TanStackDevtoolsCore({}).mount(document.body)
`,
      ],
    ])('leaves %s unchanged', (_, id, code) => {
      expect(removeDevtools(code, id)).toBeUndefined()
    })
  })

  describe('framework devtools package coverage', () => {
    it.each([
      ['@tanstack/preact-devtools'],
      ['@tanstack/vue-devtools'],
      ['@tanstack/svelte-devtools'],
      ['@tanstack/angular-devtools'],
    ])('strips imports + JSX from %s', (pkg) => {
      const output = removeDevtools(
        `
import { TanStackDevtools } from '${pkg}'

export default function App() {
  return <TanStackDevtools />
}
        `,
        'test.jsx',
      )

      expect(output).toBeDefined()
      expect(output!.code).not.toContain(pkg)
      expect(output!.code).not.toContain('TanStackDevtools')
    })
  })

  it('preserves valid syntax when removing parenthesized devtools return', () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
import { TanStackDevtools } from '@tanstack/react-devtools'

export function DevtoolsProvider() {
  return (
    <TanStackDevtools />
  )
}
`,
        'test.tsx',
      )!.code,
    )

    expect(output).toBe(
      removeEmptySpace(`
export function DevtoolsProvider() {
  return (
    null
  )
}
`),
    )
  })

  it('replaces removed devtools expressions with null', () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
import { TanStackDevtools } from '@tanstack/react-devtools'

function functionCall(value: unknown) {
  return value
}

export function DevtoolsProvider() {
  const devtools1 = <TanStackDevtools />
  const devtools2 = functionCall(<TanStackDevtools />)
  const devtools3 = true ? <TanStackDevtools /> : <>fallback</>
  const devtools4 = {
    devtools: <TanStackDevtools />
  }
  const devtools5 = (<div>
      {<TanStackDevtools plugins={[]} />}
  </div>)
  return { devtools1, devtools2, devtools3, devtools4, devtools5 }
}
`,
        'test.tsx',
      )!.code,
    )

    expect(output).toBe(
      removeEmptySpace(`
function functionCall(value: unknown) {
  return value
}

export function DevtoolsProvider() {
  const devtools1 = null
  const devtools2 = functionCall(null)
  const devtools3 = true ? null : <>fallback</>
  const devtools4 = {
    devtools: null
  }
  const devtools5 = (<div>
      {null}
  </div>)
  return { devtools1, devtools2, devtools3, devtools4, devtools5 }
}
`),
    )
  })

  it.each([
    ['LF', '\n'],
    ['CRLF', '\r\n'],
  ])(
    'keeps the %s line break after devtools replaced with null',
    (_, lineBreak) => {
      const output = removeDevtools(
        [
          "import { TanStackDevtools } from '@tanstack/react-devtools'",
          'const a = <TanStackDevtools />',
          'const b = 1',
        ].join(lineBreak),
        'test.tsx',
      )

      expect(output!.code.trimStart()).toBe(
        ['const a = null', 'const b = 1'].join(lineBreak),
      )
    },
  )

  it('removes devtools jsx children entirely', () => {
    const output = removeEmptySpace(
      removeDevtools(
        `
import { TanStackDevtools } from '@tanstack/react-devtools'

export function DevtoolsProvider() {
  return (
    <>
      <div>
        <div>before</div>
        <TanStackDevtools />
        <div>after</div>
      </div>
      <TanStackDevtools />
    </>
  )
}
`,
        'test.tsx',
      )!.code,
    )

    expect(output).toBe(
      removeEmptySpace(`
export function DevtoolsProvider() {
  return (
  <>
    <div>
      <div>before</div>
      <div>after</div>
    </div>
  </>
  )
}
`),
    )
  })
})
