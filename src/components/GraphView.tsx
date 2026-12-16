import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Menu } from 'lucide-react';
import type { Folder, Note } from '../types/note';
import { extractWikiLinks, getAllNoteTags } from '../utils/noteHelpers';

interface GraphViewProps {
  notes: Note[];
  folders: Folder[];
  onOpenNote: (noteId: string) => void;
  onOpenMenu?: () => void;
}

interface GraphNode {
  id: string;
  title: string;
  folderName: string;
  x: number;
  y: number;
  degree: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
}

export function GraphView({ notes, folders, onOpenNote, onOpenMenu }: GraphViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showTagLinks, setShowTagLinks] = useState(true);
  const [folderFilter, setFolderFilter] = useState<string>('all');

  const activeNotes = useMemo(() => {
    return notes.filter(
      (n) => !n.trashed && (folderFilter === 'all' || n.folderId === folderFilter)
    );
  }, [notes, folderFilter]);

  const { graphNodes, graphEdges } = useMemo(() => {
    const folderMap = new Map(folders.map((f) => [f.id, f.name]));
    const titleToId = new Map<string, string>();
    for (const n of activeNotes) {
      const key = n.title.trim().toLowerCase();
      if (key) titleToId.set(key, n.id);
    }

    const edgeSet = new Set<string>();
    const edges: GraphEdge[] = [];
    const degreeMap = new Map<string, number>();

    const addEdge = (a: string, b: string, kind: 'link' | 'tag') => {
      if (a === b) return;
      const key = a < b ? `${a}|${b}|${kind}` : `${b}|${a}|${kind}`;
      if (edgeSet.has(key)) return;
      edgeSet.add(key);
      edges.push({ source: a, target: b, kind });
      degreeMap.set(a, (degreeMap.get(a) ?? 0) + 1);
      degreeMap.set(b, (degreeMap.get(b) ?? 0) + 1);
    };

    // Wiki-links
    for (const n of activeNotes) {
      for (const link of extractWikiLinks(n.content)) {
        const targetId = titleToId.get(link.toLowerCase());
        if (targetId) addEdge(n.id, targetId, 'link');
      }
    }

    // Shared tags
    if (showTagLinks) {
      const tagMap = new Map<string, string[]>();
      for (const n of activeNotes) {
        for (const t of getAllNoteTags(n)) {
          const list = tagMap.get(t) ?? [];
          list.push(n.id);
          tagMap.set(t, list);
        }
      }
      for (const ids of tagMap.values()) {
        for (let i = 0; i < ids.length; i++) {
          for (let j = i + 1; j < ids.length; j++) {
            const hasDirect =
              edgeSet.has(ids[i] < ids[j] ? `${ids[i]}|${ids[j]}|link` : `${ids[j]}|${ids[i]}|link`);
            if (!hasDirect) addEdge(ids[i], ids[j], 'tag');
          }
        }
      }
    }

    // Deterministic clean layout using concentric rings sorted by degree
    const sorted = [...activeNotes].sort(
      (a, b) => (degreeMap.get(b.id) ?? 0) - (degreeMap.get(a.id) ?? 0)
    );
    const cx = 480;
    const cy = 290;
    const nodes: GraphNode[] = sorted.map((n, index) => {
      if (sorted.length === 1) {
        return {
          id: n.id,
          title: n.title || 'Untitled Note',
          folderName: folderMap.get(n.folderId) ?? 'Personal',
          x: cx,
          y: cy,
          degree: degreeMap.get(n.id) ?? 0,
        };
      }
      const isInner = index < Math.min(4, Math.ceil(sorted.length / 2));
      const ringItems = isInner
        ? Math.min(4, Math.ceil(sorted.length / 2))
        : sorted.length - Math.min(4, Math.ceil(sorted.length / 2));
      const ringIdx = isInner ? index : index - Math.min(4, Math.ceil(sorted.length / 2));
      const rx = isInner ? 155 : 310;
      const ry = isInner ? 105 : 205;
      const angle =
        (ringIdx / Math.max(1, ringItems)) * Math.PI * 2 - Math.PI / 2 + (isInner ? 0 : 0.35);

      return {
        id: n.id,
        title: n.title || 'Untitled Note',
        folderName: folderMap.get(n.folderId) ?? 'Personal',
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        degree: degreeMap.get(n.id) ?? 0,
      };
    });

    return { graphNodes: nodes, graphEdges: edges };
  }, [activeNotes, folders, showTagLinks]);

  const nodeMap = useMemo(
    () => new Map(graphNodes.map((n) => [n.id, n])),
    [graphNodes]
  );

  const activeFocusId = hoveredId ?? selectedNodeId;

  const connectedSet = useMemo(() => {
    if (!activeFocusId) return null;
    const set = new Set<string>([activeFocusId]);
    for (const e of graphEdges) {
      if (e.source === activeFocusId) set.add(e.target);
      if (e.target === activeFocusId) set.add(e.source);
    }
    return set;
  }, [activeFocusId, graphEdges]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const wikiEdgeCount = graphEdges.filter((e) => e.kind === 'link').length;

  return (
    <main className="flex flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-950">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-3 py-2.5 sm:h-13 sm:flex-nowrap sm:px-6 sm:py-0 dark:border-zinc-800">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Open menu"
              className="flex h-10 w-10 -ml-1 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}
          <h1 className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
            Knowledge Graph
          </h1>
          <span className="hidden sm:inline font-mono text-xs tabular-nums text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
            {graphNodes.length} notes · {wikiEdgeCount} direct links
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0">
          <label className="flex min-h-[36px] items-center gap-2 text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showTagLinks}
              onChange={(e) => setShowTagLinks(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="whitespace-nowrap">Tag edges</span>
          </label>

          <select
            aria-label="Filter graph by folder"
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="h-9 sm:h-7 rounded-md border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">All folders</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="relative flex flex-1 flex-col overflow-hidden p-3 sm:p-6">
        {graphNodes.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Create notes and link them with [[Title]] to visualize connections.
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-auto rounded-lg border border-zinc-100 sm:border-0 dark:border-zinc-900">
            <div className="flex min-h-[380px] min-w-[660px] h-full items-center justify-center">
              <svg
                viewBox="0 0 960 580"
                className="h-full max-h-[620px] w-full max-w-[1040px] select-none"
                role="img"
                aria-label="Interactive knowledge graph of connected notes"
              >
                {/* Edges */}
                {graphEdges.map((edge) => {
                  const s = nodeMap.get(edge.source);
                  const t = nodeMap.get(edge.target);
                  if (!s || !t) return null;
                  const isDimmed =
                    connectedSet &&
                    !(activeFocusId === edge.source || activeFocusId === edge.target);
                  const isHighlighted =
                    activeFocusId === edge.source || activeFocusId === edge.target;

                  return (
                    <line
                      key={`${edge.source}-${edge.target}-${edge.kind}`}
                      x1={s.x}
                      y1={s.y}
                      x2={t.x}
                      y2={t.y}
                      strokeDasharray={edge.kind === 'tag' ? '4 4' : undefined}
                      className={`transition-opacity duration-150 ${
                        edge.kind === 'link'
                          ? isHighlighted
                            ? 'stroke-blue-500 dark:stroke-blue-400'
                            : 'stroke-zinc-300 dark:stroke-zinc-700'
                          : isHighlighted
                            ? 'stroke-zinc-400 dark:stroke-zinc-500'
                            : 'stroke-zinc-200 dark:stroke-zinc-800'
                      }`}
                      strokeWidth={edge.kind === 'link' ? (isHighlighted ? 2 : 1.4) : 1}
                      opacity={isDimmed ? 0.16 : 0.9}
                    />
                  );
                })}

                {/* Nodes */}
                {graphNodes.map((node) => {
                  const isDimmed = connectedSet && !connectedSet.has(node.id);
                  const isHighlighted = activeFocusId === node.id;
                  const radius = Math.min(14, 7 + node.degree * 1.4);

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      onMouseEnter={() => setHoveredId(node.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => {
                        if (window.innerWidth < 640 && selectedNodeId !== node.id) {
                          setSelectedNodeId(node.id);
                        } else {
                          onOpenNote(node.id);
                        }
                      }}
                      className="cursor-pointer transition-opacity duration-150"
                      opacity={isDimmed ? 0.22 : 1}
                    >
                      <circle r={radius + 14} className="fill-transparent" />
                      <circle
                        r={radius}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'fill-blue-600 dark:fill-blue-400'
                            : node.degree > 0
                              ? 'fill-zinc-900 dark:fill-zinc-100'
                              : 'fill-zinc-400 dark:fill-zinc-600'
                        }`}
                      />
                      <text
                        y={radius + 18}
                        textAnchor="middle"
                        className={`text-[13px] font-medium ${
                          isHighlighted
                            ? 'fill-blue-600 dark:fill-blue-400'
                            : 'fill-zinc-700 dark:fill-zinc-300'
                        }`}
                      >
                        {node.title.length > 24
                          ? `${node.title.slice(0, 23)}…`
                          : node.title}
                      </text>
                      <text
                        y={radius + 33}
                        textAnchor="middle"
                        className="fill-zinc-400 text-[11px] dark:fill-zinc-500"
                      >
                        {node.folderName}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        {/* Mobile tap-preview bar when a node is selected */}
        {selectedNode && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 sm:hidden dark:border-zinc-800 dark:bg-zinc-900">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {selectedNode.title}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {selectedNode.folderName} · {selectedNode.degree} connections
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenNote(selectedNode.id)}
              className="flex h-9 shrink-0 items-center gap-1 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
            >
              <span>Open</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11.5px] text-zinc-400 dark:text-zinc-500">
          <span>Solid: [[Wiki-Link]]</span>
          <span>Dashed: Shared #tag</span>
          <span className="hidden sm:inline">Click any node to open note</span>
          <span className="sm:hidden">Scroll to pan · Tap node to inspect</span>
        </div>
      </div>
    </main>
  );
}
