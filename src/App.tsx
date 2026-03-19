import React, { useState, useCallback, useRef } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  ReactFlowProvider,
  applyNodeChanges,
  NodeChange,
  NodePositionChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import { Download, Play, Save, LayoutTemplate, Share2, X } from 'lucide-react';
import { extractGraphData } from './services/llm';
import { getLayoutedElements } from './utils/layout';
import { CustomNode } from './components/CustomNode';

const nodeTypes = {
  custom: CustomNode,
};

const defaultText = `Эволюция человека (антропогенез) — часть биологической эволюции, приведшая к появлению вида Homo sapiens (Человек разумный).
Около 7-6 млн лет назад от общего предка с шимпанзе отделился Сахелантроп.
Примерно 4 млн лет назад появились Австралопитеки, которые уже уверенно ходили на двух ногах.
Около 2.5 млн лет назад от австралопитеков произошел Человек умелый (Homo habilis), начавший использовать простейшие каменные орудия.
Затем, около 1.9 млн лет назад, появился Человек прямоходящий (Homo erectus), который освоил огонь и начал расселяться из Африки в Евразию.
Около 300 тысяч лет назад в Европе сформировались Неандертальцы (Homo neanderthalensis), адаптированные к холодному климату.
Примерно в это же время (300-200 тыс. лет назад) в Африке появился Человек разумный (Homo sapiens), который впоследствии вытеснил или ассимилировал другие виды людей.`;

function Flow() {
  const [nodes, setNodes] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [text, setText] = useState(defaultText);
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const onNodesChangeCustom = useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => {
        const nextNodes = applyNodeChanges(changes, nds);
        
        const positionChanges = changes.filter(c => c.type === 'position' && c.position) as NodePositionChange[];
        if (positionChanges.length === 0) return nextNodes;

        const NODE_WIDTH = 250;
        const NODE_HEIGHT = 60;
        const PADDING = 20;

        const resolvedNodes = [...nextNodes];

        for (const change of positionChanges) {
          const movedNodeIndex = resolvedNodes.findIndex(n => n.id === change.id);
          if (movedNodeIndex === -1) continue;
          const movedNode = resolvedNodes[movedNodeIndex];

          const hasCollision = resolvedNodes.some(otherNode => {
            if (otherNode.id === movedNode.id) return false;
            
            const dx = Math.abs((movedNode.position.x + NODE_WIDTH/2) - (otherNode.position.x + NODE_WIDTH/2));
            const dy = Math.abs((movedNode.position.y + NODE_HEIGHT/2) - (otherNode.position.y + NODE_HEIGHT/2));
            
            return dx < (NODE_WIDTH + PADDING) && dy < (NODE_HEIGHT + PADDING);
          });

          if (hasCollision) {
            const originalNode = nds.find(n => n.id === change.id);
            if (originalNode) {
              resolvedNodes[movedNodeIndex] = {
                ...movedNode,
                position: originalNode.position
              };
            }
          }
        }

        return resolvedNodes;
      });
    },
    [setNodes]
  );

  const onConnect = useCallback(
    (params: Connection | Edge) => setEdges((eds) => addEdge({ ...params, type: 'default', style: { stroke: '#d97706', strokeWidth: 2 } }, eds)),
    [setEdges],
  );

  const onSelectionChange = useCallback(({ nodes }: { nodes: Node[] }) => {
    setSelectedNodeId(nodes.length > 0 ? nodes[0].id : null);
  }, []);

  const selectedNode = nodes.find(n => n.id === selectedNodeId);

  const updateNodeData = (id: string, newData: any) => {
    setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, ...newData } } : n));
  };

  const handleProcessText = async () => {
    if (!text.trim() && !url.trim()) return;
    setIsLoading(true);
    try {
      const data = await extractGraphData(text, url);
      
      const initialNodes: Node[] = data.nodes.map((n) => ({
        id: n.id,
        type: 'custom',
        position: { x: 0, y: 0 },
        data: { label: n.label, type: n.type, details: n.details },
      }));

      const initialEdges: Edge[] = data.edges.map((e, i) => ({
        id: `e${e.source}-${e.target}-${i}`,
        source: e.source,
        target: e.target,
        type: 'default',
        style: { stroke: '#d97706', strokeWidth: 2 },
      }));

      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
        initialNodes,
        initialEdges,
        'LR'
      );

      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      setSelectedNodeId(null);
    } catch (error) {
      console.error("Error processing text:", error);
      alert("Failed to process text. Check console for details.");
    } finally {
      setIsLoading(false);
    }
  };

  const onLayout = useCallback(
    (direction: string) => {
      const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
        nodes,
        edges,
        direction
      );
      setNodes([...layoutedNodes]);
      setEdges([...layoutedEdges]);
    },
    [nodes, edges, setNodes, setEdges]
  );

  const downloadImage = useCallback(() => {
    if (reactFlowWrapper.current === null) {
      return;
    }
    toPng(reactFlowWrapper.current, {
      backgroundColor: '#09090b',
      width: reactFlowWrapper.current.offsetWidth,
      height: reactFlowWrapper.current.offsetHeight,
      style: {
        transform: 'translate(0, 0) scale(1)',
      },
    }).then((dataUrl) => {
      const a = document.createElement('a');
      a.setAttribute('download', 'mind-map.png');
      a.setAttribute('href', dataUrl);
      a.click();
    });
  }, []);

  const downloadJson = useCallback(() => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ nodes, edges }, null, 2));
    const a = document.createElement('a');
    a.setAttribute("href", dataStr);
    a.setAttribute("download", "mind-map.json");
    a.click();
  }, [nodes, edges]);

  return (
    <div className="flex h-screen w-full bg-zinc-950 text-zinc-100 font-sans overflow-hidden">
      {/* Canvas */}
      <div className="flex-grow relative" ref={reactFlowWrapper}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChangeCustom}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onSelectionChange={onSelectionChange}
          nodeTypes={nodeTypes}
          fitView
          className="bg-zinc-950"
          colorMode="dark"
        >
          <Background color="#27272a" gap={16} size={1} />
          <Controls className="bg-zinc-800 border-zinc-700 fill-zinc-300" />
          <MiniMap 
            nodeColor={(n) => n.id === selectedNodeId ? '#6366f1' : '#3f3f46'}
            maskColor="rgba(9, 9, 11, 0.7)"
            className="bg-zinc-900 border-zinc-800"
          />
        </ReactFlow>
      </div>

      {/* Sidebar (Right) */}
      <div className="w-80 flex-shrink-0 bg-zinc-900 border-l border-zinc-800 flex flex-col z-10 shadow-xl">
        <div className="p-4 border-b border-zinc-800">
          <h1 className="text-xl font-bold flex items-center gap-2 text-indigo-400">
            <Share2 className="w-6 h-6" />
            Mind Map Builder
          </h1>
          <p className="text-xs text-zinc-400 mt-1">LLM-powered knowledge extraction</p>
        </div>
        
        {selectedNode ? (
          <div className="p-4 flex-grow flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-zinc-300 uppercase tracking-wider">Детали темы</h3>
              <button onClick={() => setSelectedNodeId(null)} className="text-zinc-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-medium text-zinc-500">Название</label>
              <input
                className="w-full bg-zinc-950 border border-zinc-700 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-zinc-300"
                value={selectedNode.data.label as string}
                onChange={(e) => updateNodeData(selectedNode.id, { label: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-2 flex-grow">
              <label className="text-xs font-medium text-zinc-500">Подробное описание</label>
              <textarea
                className="w-full h-full min-h-[300px] bg-zinc-950 border border-zinc-700 rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-zinc-300 leading-relaxed"
                value={(selectedNode.data.details as string) || ''}
                onChange={(e) => updateNodeData(selectedNode.id, { details: e.target.value })}
                placeholder="Добавьте подробное описание темы..."
              />
            </div>
          </div>
        ) : (
          <div className="p-4 flex-grow flex flex-col gap-4 overflow-y-auto">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-zinc-300">Source URL (Optional)</label>
              <input
                type="url"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-zinc-300"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/article"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-zinc-300">Input Text</label>
              <textarea
                className="w-full h-48 bg-zinc-950 border border-zinc-700 rounded-md p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none text-zinc-300"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste your text here..."
              />
            </div>
            
            <button
              onClick={handleProcessText}
              disabled={isLoading || (!text.trim() && !url.trim())}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-md font-medium transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Structure Text
                </>
              )}
            </button>

            <div className="mt-6">
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Controls</h3>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => onLayout('TB')} className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded text-sm flex items-center justify-center gap-2 transition-colors">
                  <LayoutTemplate className="w-4 h-4" />
                  Vertical
                </button>
                <button onClick={() => onLayout('LR')} className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded text-sm flex items-center justify-center gap-2 transition-colors">
                  <LayoutTemplate className="w-4 h-4 rotate-90" />
                  Horizontal
                </button>
              </div>
            </div>

            <div className="mt-2">
              <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">Export</h3>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={downloadImage} className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded text-sm flex items-center justify-center gap-2 transition-colors">
                  <Download className="w-4 h-4" />
                  PNG
                </button>
                <button onClick={downloadJson} className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded text-sm flex items-center justify-center gap-2 transition-colors">
                  <Save className="w-4 h-4" />
                  JSON
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <Flow />
    </ReactFlowProvider>
  );
}
