import { useMemo, useState } from 'react'
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'

const reference = z.object({
  title: z.string(),
  uri: z.string().startsWith('viking://resources/'),
})
const schema = z.object({
  nodes: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        x: z.number(),
        y: z.number(),
        wiki: z.array(reference),
        sources: z.array(reference),
      }),
    )
    .min(1),
  edges: z.array(
    z.object({ from: z.string(), to: z.string(), label: z.string() }),
  ),
})
type Graph = z.infer<typeof schema>

function References({ items }: { items: Graph['nodes'][number]['wiki'] }) {
  return (
    <ul className="m-0 grid gap-1 p-0">
      {items.map(({ title, uri }) => {
        const search = new URLSearchParams({
          uri: uri.slice(0, uri.lastIndexOf('/') + 1),
          file: uri,
        })
        return (
          <li className="list-none" key={uri}>
            <a
              className="text-primary underline"
              href={'?' + search}
              target="_blank"
              rel="noreferrer"
            >
              {title}
            </a>
          </li>
        )
      })}
    </ul>
  )
}

function Viewer({ graph }: { graph: Graph }) {
  const { t } = useTranslation('resources')
  const [selected, select] = useState(graph.nodes[0].id)
  const { fitView } = useReactFlow()
  const item =
    graph.nodes.find((node) => node.id === selected) ?? graph.nodes[0]
  const nodes = useMemo(
    () =>
      graph.nodes.map((node) => ({
        id: node.id,
        position: { x: node.x, y: node.y },
        data: { label: node.title },
        selected: node.id === selected,
        style: {
          width: 155,
          background: node.id === selected ? '#064e53' : 'var(--background)',
          color: node.id === selected ? 'white' : 'var(--foreground)',
          borderColor: '#5a9592',
        },
      })),
    [graph.nodes, selected],
  )
  const edges = useMemo(
    () =>
      graph.edges.map((edge, i) => {
        const active = edge.from === selected || edge.to === selected
        return {
          id: String(i),
          source: edge.from,
          target: edge.to,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: {
            stroke: active ? '#388e89' : '#87949c',
            opacity: active ? 1 : 0.42,
          },
        }
      }),
    [graph.edges, selected],
  )
  function focus(id: string) {
    select(id)
    void fitView({ nodes: [{ id }], maxZoom: 1.1, duration: 250 })
  }
  return (
    <section className="not-prose space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <strong>{t('filePreview.graph.title')}</strong>
        <span>
          {graph.nodes.length} {t('filePreview.graph.entities')} ·{' '}
          {graph.edges.length} {t('filePreview.graph.relations')}
        </span>
        <select
          className="max-w-full rounded border bg-background p-1"
          aria-label={t('filePreview.graph.choose')}
          value={item.id}
          onChange={(e) => focus(e.target.value)}
        >
          {graph.nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
        </select>
      </div>
      <div
        className="overflow-hidden rounded-lg border"
        style={{ height: 'min(56vh, 560px)', minHeight: 300 }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          minZoom={0.05}
          maxZoom={3}
          nodesDraggable={false}
          nodesConnectable={false}
          onNodeClick={(_, node) => select(node.id)}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <h3 className="text-lg font-semibold">{item.title}</h3>
      <p>{item.description}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h4>{t('filePreview.graph.wiki')}</h4>
          <References items={item.wiki} />
        </div>
        <div>
          <h4>{t('filePreview.graph.sources')}</h4>
          <References items={item.sources} />
        </div>
      </div>
      <details>
        <summary>{t('filePreview.graph.neighbors')}</summary>
        {graph.edges
          .filter((e) => e.from === item.id || e.to === item.id)
          .map((e, i) => (
            <button
              className="block text-left underline"
              key={i}
              onClick={() => focus(e.from === item.id ? e.to : e.from)}
            >
              {e.from} → {e.label} → {e.to}
            </button>
          ))}
      </details>
    </section>
  )
}

export default function KnowledgeGraph({ content }: { content: string }) {
  const graph = useMemo(() => {
    try {
      return schema.parse(JSON.parse(content))
    } catch {
      return null
    }
  }, [content])
  if (!graph) return <pre>{content}</pre>
  return (
    <ReactFlowProvider>
      <Viewer graph={graph} />
    </ReactFlowProvider>
  )
}
