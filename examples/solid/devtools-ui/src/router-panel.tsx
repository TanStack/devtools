import {
  CopyButton,
  DetailRow,
  JsonTree,
  MultiColumnPanel,
  PanelAction,
  PanelDetails,
  PanelHeader,
  PanelRow,
  PanelTabs,
  PanelTiming,
  StatusIndicator,
} from '@tanstack/devtools-ui'
import { createMemo, createSignal, createUniqueId } from 'solid-js'
import type { JSX } from '@solidjs/web'

type View = 'routes' | 'matches'
type Route = {
  id: string
  parent?: string
  segment: string
  path: string
  matchId: string
  params: Record<string, string>
  search: Record<string, string>
  loader: Record<string, unknown>
  load: number
  age: number
}
const routes: Array<Route> = [
  {
    id: 'root',
    segment: '__root__',
    path: '/',
    matchId: 'root:1',
    params: {},
    search: {},
    loader: { user: 'Maya', workspace: 'Studio' },
    load: 4,
    age: 58,
  },
  {
    id: 'projects',
    parent: 'root',
    segment: 'projects',
    path: '/projects',
    matchId: 'projects:2',
    params: {},
    search: { sort: 'recent' },
    loader: { total: 8, active: 5 },
    load: 23,
    age: 26,
  },
  {
    id: 'project',
    parent: 'projects',
    segment: '$projectId',
    path: '/projects/42',
    matchId: 'project:42',
    params: { projectId: '42' },
    search: { tab: 'issues', state: 'open' },
    loader: { name: 'Atlas', openIssues: 2 },
    load: 37,
    age: 6,
  },
  {
    id: 'settings',
    parent: 'root',
    segment: 'settings',
    path: '/settings',
    matchId: 'settings:3',
    params: {},
    search: { section: 'profile' },
    loader: { theme: 'system', language: 'English' },
    load: 9,
    age: 2,
  },
]
function timing(route: Route) {
  return (
    <PanelTiming
      items={[
        { label: 'Load', value: route.load + ' ms' },
        { label: 'Age', value: route.age + ' s' },
      ]}
    />
  )
}

export function RouterPanel() {
  const id = createUniqueId()
  const [height, setHeight] = createSignal(440)
  const [view, setView] = createSignal<View>('routes')
  const [expanded, setExpanded] = createSignal(['root', 'projects'])
  const [location, navigate] = createSignal(routes[2])
  const [routeId, selectRoute] = createSignal(location().id)
  const [matchId, selectMatch] = createSignal(location().matchId)
  const matches = createMemo(() => {
    const chain = [location()]
    let parent = routes.find((route) => route.id === location().parent)
    while (parent) {
      chain.unshift(parent)
      const parentId = parent.parent
      parent = routes.find((route) => route.id === parentId)
    }
    return chain
  })
  const selected = createMemo(() =>
    view() === 'routes'
      ? routes.find((route) => route.id === routeId())!
      : (matches().find((route) => route.matchId === matchId()) ?? location()),
  )
  const href = () =>
    location().path +
    (Object.keys(location().search).length
      ? '?' + new URLSearchParams(location().search).toString()
      : '')
  function branch(route: Route, depth: number): JSX.Element {
    const children = routes.filter((item) => item.parent === route.id)

    return (
      <PanelRow
        id={route.id}
        label={route.segment}
        depth={depth}
        selected={route.id === routeId()}
        onSelect={selectRoute}
        expanded={children.length ? expanded().includes(route.id) : undefined}
        onToggle={
          children.length
            ? (id, next) =>
                setExpanded((old) =>
                  next ? [...old, id] : old.filter((value) => value !== id),
                )
            : undefined
        }
        status={
          matches().includes(route) && (
            <StatusIndicator label="Active" tone="success" />
          )
        }
        actions={
          <PanelAction
            label={'Go to ' + route.path}
            onClick={() => {
              navigate(route)
              selectMatch(route.matchId)
            }}
          >
            Go
          </PanelAction>
        }
      >
        {children.map((child) => branch(child, depth + 1))}
      </PanelRow>
    )
  }
  return (
    <MultiColumnPanel
      mode="standalone"
      height={height()}
      onHeightChange={setHeight}
      resizable
      header={
        <PanelHeader
          title="Router"
          actions={
            <CopyButton
              label="Copy location"
              value={href()}
              serialize={String}
            />
          }
        >
          {href()}
        </PanelHeader>
      }
      overview={
        <PanelDetails title="Router state">
          <JsonTree
            label="State"
            defaultExpansionDepth={2}
            value={{
              status: 'idle',
              location: location().path,
              matches: matches().map((route) => route.matchId),
            }}
          />
        </PanelDetails>
      }
      list={
        <div>
          <PanelTabs<View>
            label="Router view"
            value={view()}
            onChange={setView}
            options={[
              { value: 'routes', label: 'Routes', panelId: id + '-routes' },
              { value: 'matches', label: 'Matches', panelId: id + '-matches' },
            ]}
          />
          <div
            id={id + '-routes'}
            role="tabpanel"
            aria-label="Routes"
            hidden={view() !== 'routes'}
          >
            {branch(routes[0], 0)}
          </div>
          <div
            id={id + '-matches'}
            role="tabpanel"
            aria-label="Matches"
            hidden={view() !== 'matches'}
          >
            {matches().map((match) => (
              <PanelRow
                id={match.matchId}
                label={match.matchId}
                selected={selected().matchId === match.matchId}
                onSelect={selectMatch}
                timing={timing(match)}
              />
            ))}
          </div>
        </div>
      }
      details={
        <PanelDetails title={selected().path}>
          <DetailRow label="Route" value={selected().id} />
          {matches().includes(selected()) ? (
            <>
              <DetailRow label="Match" value={selected().matchId} />
              {timing(selected())}
              <JsonTree label="Path parameters" value={selected().params} />
              <JsonTree
                label="Loader data"
                value={selected().loader}
                copyable
              />
            </>
          ) : (
            <p>Go to this route to inspect its match.</p>
          )}
        </PanelDetails>
      }
      auxiliary={
        <PanelDetails title="Search parameters">
          <JsonTree label="Search" value={location().search} copyable />
        </PanelDetails>
      }
    />
  )
}
