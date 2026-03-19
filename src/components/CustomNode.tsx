import { Handle, Position, NodeProps, useReactFlow } from '@xyflow/react';
import { Plus } from 'lucide-react';

export function CustomNode({ id, data, selected, isConnectable }: NodeProps) {
  const { setNodes, setEdges, getNodes } = useReactFlow();

  const onAddChild = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newNodeId = `node-${Date.now()}`;
    const parentNode = getNodes().find(n => n.id === id);
    
    const newNode = {
      id: newNodeId,
      type: 'custom',
      position: { 
        x: (parentNode?.position.x || 0) + 300, 
        y: (parentNode?.position.y || 0) + 100 
      },
      data: { label: 'Новая тема', details: '' },
    };
    
    const newEdge = {
      id: `e-${id}-${newNodeId}`,
      source: id,
      target: newNodeId,
      type: 'default',
      style: { stroke: '#d97706', strokeWidth: 2 },
    };
    
    setNodes((nds) => nds.concat(newNode));
    setEdges((eds) => eds.concat(newEdge));
  };

  return (
    <div className={`relative group px-4 py-2 min-w-[150px] max-w-[300px] transition-all ${
      selected 
        ? 'bg-zinc-800 border-2 border-indigo-500 rounded-lg shadow-lg shadow-indigo-500/20' 
        : 'border-b-2 border-amber-500/70 hover:border-amber-400'
    }`}>
      <Handle type="target" position={Position.Left} isConnectable={isConnectable} className="opacity-0" />
      
      <div className="text-zinc-100 font-medium text-sm break-words">
        {data.label as string}
      </div>
      
      <Handle type="source" position={Position.Right} isConnectable={isConnectable} className="opacity-0" />
      
      {selected && (
        <button 
          onClick={onAddChild}
          className="absolute -right-4 top-1/2 -translate-y-1/2 w-6 h-6 bg-zinc-800 border-2 border-indigo-500 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-indigo-500 transition-colors z-10"
        >
          <Plus className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
