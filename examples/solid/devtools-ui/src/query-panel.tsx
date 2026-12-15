import {
  CopyButton,
  DetailRow,
  JsonTree,
  ListDetailPanel,
  PanelAction,
  PanelActions,
  PanelDetails,
  PanelEmptyState,
  PanelFilter,
  PanelHeader,
  PanelRow,
  PanelSort,
  PanelTabs,
  PanelToolbar,
  SortDirectionButton,
  StatusCount,
  StatusIndicator,
} from '@tanstack/devtools-ui'
import { createMemo, createSignal, createUniqueId } from 'solid-js'
import type { TreePath } from '@tanstack/devtools-ui'

const tones = {
  Fresh: 'success',
  Stale: 'warning',
  Fetching: 'info',
  Pending: 'info',
  Success: 'success',
  Error: 'error',
} as const
type Tab = 'queries' | 'mutations'
type Status = keyof typeof tones
type Entry = {
  id: string
  tab: Tab
  key: Array<string | number>
  observers: number
  updated: Date
  status: Status
  data: unknown
}

const statuses: Record<Tab, Array<Status>> = {
  queries: ['Fresh', 'Fetching', 'Stale', 'Error'],
  mutations: ['Pending', 'Success', 'Error'],
}
const now = Date.now()
const samples: Array<Entry> = [
  {
    id: 'project',
    tab: 'queries',
    key: ['projects', 42],
    observers: 3,
    updated: new Date(now - 12000),
    status: 'Fresh',
    data: { name: 'Atlas', archived: false, members: ['Maya', 'Leo'] },
  },
  {
    id: 'issues',
    tab: 'queries',
    key: ['issues', 42, 'open'],
    observers: 1,
    updated: new Date(now - 80000),
    status: 'Stale',
    data: [
      { id: 12, title: 'Update the roadmap' },
      { id: 19, title: 'Review the launch plan' },
    ],
  },
  {
    id: 'team',
    tab: 'queries',
    key: ['team'],
    observers: 0,
    updated: new Date(now - 45000),
    status: 'Fetching',
    data: { total: 2, online: 1 },
  },
  {
    id: 'assign',
    tab: 'mutations',
    key: ['assignIssue', 19],
    observers: 1,
    updated: new Date(now - 1000),
    status: 'Pending',
    data: { assignee: 'Leo', issueId: 19 },
  },
  {
    id: 'rename',
    tab: 'mutations',
    key: ['renameProject', 42],
    observers: 0,
    updated: new Date(now - 18000),
    status: 'Success',
    data: { name: 'Atlas' },
  },
]

// The editor returns JSON. An undefined result removes the selected field.
function changeData(
  value: unknown,
  path: TreePath,
  change: (current: unknown) => unknown,
): unknown {
  if (!path.length) return change(value)
  const [key, ...rest] = path
  if (Array.isArray(value) && typeof key === 'number') {
    const copy: Array<unknown> = value.slice()
    const next = changeData(copy[key], rest, change)
    if (next === undefined) copy.splice(key, 1)
    else copy[key] = next
    return copy
  }
  if (value && typeof value === 'object') {
    const fields: Record<string, unknown> = Object.fromEntries(
      Object.entries(value),
    )
    if (typeof key === 'string') {
      const next = changeData(fields[key], rest, change)
      if (next === undefined) delete fields[key]
      else fields[key] = next
    }
    return fields
  }
  return value
}

export function QueryPanel() {
  const id = createUniqueId()
  const [entries, setEntries] = createSignal(samples)
  const [tab, setTab] = createSignal<Tab>('queries')
  const [filter, setFilter] = createSignal('')
  const [sort, setSort] = createSignal<'key' | 'updated' | 'observers'>(
    'updated',
  )
  const [direction, setDirection] = createSignal<'asc' | 'desc'>('desc')
  const active = createMemo(() =>
    entries().filter((entry) => entry.tab === tab()),
  )
  const rows = createMemo(() =>
    active()
      .filter((entry) =>
        JSON.stringify(entry.key)
          .toLowerCase()
          .includes(filter().trim().toLowerCase()),
      )
      .sort((a, b) => {
        const field = sort()
        const order =
          field === 'key'
            ? JSON.stringify(a.key).localeCompare(JSON.stringify(b.key))
            : Number(a[field]) - Number(b[field])
        return direction() === 'asc' ? order : -order
      }),
  )
  const [selected, select] = createSignal<string>((previous) => {
    const visible = rows()
    if (previous && visible.some((entry) => entry.id === previous))
      return previous
    return visible.at(0)?.id ?? previous ?? 'project'
  })
  const current = createMemo(() =>
    rows().find((entry) => entry.id === selected()),
  )
  function details(entry: Entry) {
    function update(path: TreePath, change: (value: unknown) => unknown) {
      setEntries((old) =>
        old.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                updated: new Date(),
                data: changeData(item.data, path, change),
              }
            : item,
        ),
      )
    }
    const save = (path: TreePath, next: unknown) => update(path, () => next)
    const key = JSON.stringify(entry.key)
    return (
      <PanelDetails
        title={key}
        actions={
          <PanelActions label="Entry actions">
            <CopyButton label="Copy key" value={entry.key} />
            <PanelAction
              label="Remove entry"
              onClick={() =>
                setEntries((old) => old.filter((item) => item.id !== entry.id))
              }
            >
              Remove
            </PanelAction>
          </PanelActions>
        }
      >
        <DetailRow label="Updated" value={entry.updated.toLocaleString()} />
        <DetailRow label="Observers" value={entry.observers} />
        <JsonTree
          label="Data"
          value={entry.data}
          editKey={entry.id}
          defaultExpansionDepth={2}
          copyable
          onEdit={save}
          onBulkEdit={save}
          onDelete={(path) => update(path, () => undefined)}
          onClear={(path) =>
            update(path, (value) => (Array.isArray(value) ? [] : {}))
          }
        />
        <JsonTree
          label="Cache entry"
          value={entry}
          defaultExpansionDepth={0}
          copyable
        />
      </PanelDetails>
    )
  }
  return (
    <ListDetailPanel
      mode="embedded"
      resizable
      header={
        <PanelHeader title="Query">
          <PanelTabs<Tab>
            label="Cache"
            value={tab()}
            options={[
              { value: 'queries', label: 'Queries', panelId: id + '-queries' },
              {
                value: 'mutations',
                label: 'Mutations',
                panelId: id + '-mutations',
              },
            ]}
            onChange={(next) => {
              setTab(next)
              setFilter('')
            }}
          />
          {statuses[tab()].map((status) => (
            <StatusCount
              label={status}
              tone={tones[status]}
              count={active().filter((entry) => entry.status === status).length}
            />
          ))}
        </PanelHeader>
      }
      toolbar={
        <PanelToolbar>
          <PanelFilter
            label="Filter keys"
            placeholder="Filter keys"
            value={filter()}
            onChange={setFilter}
            onClear={() => setFilter('')}
          />
          <PanelSort<'updated' | 'key' | 'observers'>
            label="Sort by"
            value={sort()}
            onChange={setSort}
            options={[
              { value: 'updated', label: 'Last updated' },
              { value: 'key', label: 'Key' },
              { value: 'observers', label: 'Observers' },
            ]}
          />
          <SortDirectionButton
            label="Reverse order"
            direction={direction()}
            onChange={setDirection}
          />
          <PanelAction
            label="Reset sample cache"
            onClick={() => {
              setEntries(samples)
              setFilter('')
              select(tab() === 'queries' ? 'project' : 'assign')
            }}
          >
            Reset sample cache
          </PanelAction>
        </PanelToolbar>
      }
      list={(['queries', 'mutations'] as const).map((name) => (
        <div
          role="tabpanel"
          id={id + '-' + name}
          aria-label={name}
          hidden={tab() !== name}
        >
          {tab() === name && (
            <>
              {rows().map((entry) => (
                <PanelRow
                  id={entry.id}
                  label={JSON.stringify(entry.key)}
                  selected={entry.id === current()?.id}
                  onSelect={select}
                  status={
                    <StatusIndicator
                      label={entry.status}
                      tone={tones[entry.status]}
                    />
                  }
                  badges={entry.observers + ' watching'}
                  metadata={entry.updated.toLocaleTimeString()}
                />
              ))}
              {!rows().length && (
                <PanelEmptyState>No matching entries.</PanelEmptyState>
              )}
            </>
          )}
        </div>
      ))}
      details={
        current() ? (
          details(current()!)
        ) : (
          <PanelEmptyState>
            Clear the filter or reset the sample cache.
          </PanelEmptyState>
        )
      }
    />
  )
}
