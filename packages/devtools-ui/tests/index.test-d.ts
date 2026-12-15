import { describe, expectTypeOf, it } from 'vitest'
import { PanelSort, PanelTabs } from '../src'
import type { JSX } from '@solidjs/web'
import type {
  Button,
  Checkbox,
  CopyButton,
  DetailRow,
  Input,
  JsonTree,
  ListDetailPanel,
  MainPanel,
  MultiColumnPanel,
  PanelAction,
  PanelActions,
  PanelDetails,
  PanelEmptyState,
  PanelFilter,
  PanelHeader,
  PanelResizeHandle,
  PanelRow,
  PanelTiming,
  PanelToolbar,
  Select,
  SortDirectionButton,
  StatusCount,
  StatusIndicator,
  TanStackDevtoolsTheme,
  TreeNode,
  TreePath,
} from '../src'
import type { CopiedCopier } from '../src/components/icons'

describe('CopiedCopier', () => {
  it('keeps theme required', () => {
    expectTypeOf<Parameters<typeof CopiedCopier>[0]>().toEqualTypeOf<{
      theme: TanStackDevtoolsTheme
    }>()
  })
})

describe('public panel props', () => {
  it('keeps the original controls usable without compact or inspector options', () => {
    expectTypeOf<typeof MainPanel>().toBeCallableWith({})
    expectTypeOf<typeof Input>().toBeCallableWith({ value: 'text' })
    expectTypeOf<typeof Button>().toBeCallableWith({ children: 'Save' })
    expectTypeOf<typeof Checkbox>().toBeCallableWith({ checked: true })
    expectTypeOf<typeof Select>().toBeCallableWith({
      options: [{ label: 'One', value: 1 }],
    })
    expectTypeOf<typeof JsonTree>().toBeCallableWith({ value: { id: 1 } })
  })

  it('infers mixed inline values from options', () => {
    PanelSort({
      label: 'Order',
      options: [
        { value: 1, label: 'Number' },
        { value: '1', label: 'String' },
      ],
      value: 1,
      onChange: (value) => {
        expectTypeOf(value).toEqualTypeOf<1 | '1'>()
      },
    })
    PanelTabs({
      label: 'Views',
      options: [
        { value: 1, label: 'Number', panelId: 'number' },
        { value: '1', label: 'String', panelId: 'string' },
      ],
      value: '1',
      onChange: (value) => {
        expectTypeOf(value).toEqualTypeOf<1 | '1'>()
      },
    })
  })

  it('uses option values and row IDs in callbacks', () => {
    type Sort = Parameters<typeof PanelSort<'name' | 'age'>>[0]
    type Tabs = Parameters<typeof PanelTabs<1 | 2>>[0]
    expectTypeOf<Sort['onChange']>()
      .parameter(0)
      .toEqualTypeOf<'name' | 'age'>()
    expectTypeOf<'other'>().not.toExtend<Sort['value']>()
    expectTypeOf<3>().not.toExtend<Tabs['options'][number]['value']>()
    expectTypeOf<Tabs['onChange']>().parameter(0).toEqualTypeOf<1 | 2>()
    expectTypeOf<typeof SortDirectionButton>()
      .parameter(0)
      .toHaveProperty('direction')
      .toEqualTypeOf<'asc' | 'desc'>()
    type Row = Parameters<typeof PanelRow<42>>[0]
    expectTypeOf<NonNullable<Row['onSelect']>>()
      .parameter(0)
      .toEqualTypeOf<42>()
    expectTypeOf<(id: string) => void>().not.toExtend<Row['onSelect']>()
    expectTypeOf<NonNullable<Row['onToggle']>>().parameters.toEqualTypeOf<
      [42, boolean]
    >()
  })

  it('preserves tree paths and unknown values', () => {
    type Tree = Parameters<typeof JsonTree>[0]
    expectTypeOf<TreePath>().toEqualTypeOf<ReadonlyArray<string | number>>()
    expectTypeOf<[boolean]>().not.toExtend<TreePath>()
    expectTypeOf<NonNullable<Tree['filter']>>()
      .parameter(0)
      .toEqualTypeOf<TreeNode>()
    expectTypeOf<NonNullable<Tree['onEdit']>>().parameters.toEqualTypeOf<
      [TreePath, unknown]
    >()
    expectTypeOf<(path: string) => void>().not.toExtend<Tree['onDelete']>()
    expectTypeOf<typeof CopyButton>().toBeCallableWith({ value: 1 })
  })

  it('accepts JSX slots and exposes each independent part', () => {
    expectTypeOf<typeof ListDetailPanel>()
      .parameter(0)
      .toHaveProperty('details')
      .toEqualTypeOf<JSX.Element | undefined>()
    expectTypeOf<typeof MultiColumnPanel>()
      .parameter(0)
      .toHaveProperty('auxiliary')
      .toEqualTypeOf<JSX.Element | undefined>()
    expectTypeOf<typeof PanelResizeHandle>()
      .parameter(0)
      .toHaveProperty('onChange')
      .parameter(0)
      .toEqualTypeOf<number>()
    expectTypeOf<typeof PanelHeader>().toBeCallableWith({ title: 'Router' })
    expectTypeOf<typeof PanelToolbar>().toBeCallableWith({ actions: 'Refresh' })
    expectTypeOf<typeof PanelFilter>()
      .parameter(0)
      .toHaveProperty('value')
      .toEqualTypeOf<string>()
    expectTypeOf<typeof PanelAction>()
      .parameter(0)
      .toHaveProperty('onClick')
      .toBeFunction()
    expectTypeOf<typeof PanelActions>().toBeCallableWith({
      label: 'Actions',
      children: 'Save',
    })
    expectTypeOf<typeof PanelDetails>().toBeCallableWith({ title: 'Details' })
    expectTypeOf<typeof DetailRow>().toBeCallableWith({
      label: 'ID',
      value: '42',
    })
    expectTypeOf<typeof PanelEmptyState>().toBeCallableWith({
      children: 'Empty',
    })
    expectTypeOf<typeof PanelTiming>().toBeCallableWith({
      items: [{ label: 'Load', value: '1 ms' }],
    })
    expectTypeOf<typeof StatusIndicator>().toBeCallableWith({ label: 'Active' })
    expectTypeOf<typeof StatusCount>().toBeCallableWith({
      label: 'Active',
      count: 0,
    })
  })
})
