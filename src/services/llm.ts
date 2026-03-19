import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ExtractedNode {
  id: string;
  label: string;
  type: 'root' | 'branch' | 'leaf';
  details?: string;
}

export interface ExtractedEdge {
  source: string;
  target: string;
  label?: string;
}

export interface GraphData {
  nodes: ExtractedNode[];
  edges: ExtractedEdge[];
}

export async function extractGraphData(text: string, url?: string): Promise<GraphData> {
  const tools = url ? [{ urlContext: {} }] : undefined;
  
  const prompt = `Analyze the following text ${url ? `and the content at the URL (${url}) ` : ''}and extract a mind map representing the hierarchical structure of the information.
  
  Rules:
  1. Extract the main topic as the root node.
  2. Extract subtopics and key points as child nodes. Normalize names to be concise.
  3. For EACH node, provide a detailed explanation or content summary in the "details" field.
  4. Return the result as a JSON object with "nodes" and "edges" arrays.
  5. The structure must be a tree (mind map).
  
  Text:
  ${text || '(No text provided, use URL)'}
  
  ${url ? `URL:\n${url}` : ''}`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-pro-preview',
    contents: prompt,
    config: {
      tools: tools as any,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: 'Unique identifier for the node (e.g., "n1")' },
                label: { type: Type.STRING, description: 'Concise name of the topic' },
                type: { type: Type.STRING, description: 'Type of entity: "root", "branch", or "leaf"' },
                details: { type: Type.STRING, description: 'Detailed explanation or content summary for this topic' },
              },
              required: ['id', 'label', 'type', 'details'],
            },
          },
          edges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                source: { type: Type.STRING, description: 'ID of the source node' },
                target: { type: Type.STRING, description: 'ID of the target node' },
              },
              required: ['source', 'target'],
            },
          },
        },
        required: ['nodes', 'edges'],
      },
    },
  });

  const jsonStr = response.text?.trim() || '{"nodes":[],"edges":[]}';
  try {
    return JSON.parse(jsonStr) as GraphData;
  } catch (e) {
    console.error('Failed to parse JSON:', e);
    return { nodes: [], edges: [] };
  }
}
