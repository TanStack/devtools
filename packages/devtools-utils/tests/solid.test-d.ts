import { describe, expectTypeOf, it } from 'vitest'
import {
  constructCoreClass,
  createSolidPanel,
  createSolidPlugin,
} from '../src/solid'
import type { JSX } from '@solidjs/web'
import type { TanStackDevtoolsPluginProps } from '@tanstack/devtools'
import type { ClassType, DevtoolsPanelProps } from '../src/solid'

interface CustomProps extends DevtoolsPanelProps {
  extra: string
}

const importFn = () =>
  Promise.resolve({
    default: (_props: TanStackDevtoolsPluginProps): JSX.Element => null,
  })

describe('constructCoreClass', () => {
  it('should return a core class and a no-op class usable in its place', () => {
    const [DevtoolsCore, NoOpDevtoolsCore] = constructCoreClass(importFn)

    expectTypeOf(DevtoolsCore).toEqualTypeOf<ClassType>()
    expectTypeOf(NoOpDevtoolsCore).toExtend<ClassType>()
  })

  it('should update the props in place and tell whether they were applied', () => {
    const [DevtoolsCore] = constructCoreClass(importFn)

    expectTypeOf(new DevtoolsCore().update).toEqualTypeOf<
      (props: TanStackDevtoolsPluginProps) => boolean
    >()
  })
})

describe('createSolidPanel', () => {
  it('should type the panel props with the given component props', () => {
    const [DevtoolsCore] = constructCoreClass(importFn)
    const [Panel, NoOpPanel] = createSolidPanel<CustomProps>(DevtoolsCore)

    expectTypeOf(Panel).parameter(0).toEqualTypeOf<CustomProps>()
    expectTypeOf(NoOpPanel).toEqualTypeOf<typeof Panel>()
  })
})

describe('createSolidPlugin', () => {
  it('should render the component with the plugin props', () => {
    const [Plugin, NoOpPlugin] = createSolidPlugin({
      name: 'Test',
      Component: () => null,
    })

    expectTypeOf(Plugin().render).toEqualTypeOf<
      (el: HTMLElement, props: TanStackDevtoolsPluginProps) => JSX.Element
    >()
    expectTypeOf(NoOpPlugin).toEqualTypeOf<typeof Plugin>()
  })

  it('should require a component', () => {
    // @ts-expect-error the component is required
    createSolidPlugin({ name: 'Test' })
  })
})
