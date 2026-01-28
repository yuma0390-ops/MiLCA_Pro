
export enum NodeType {
  RAW_MATERIAL = 'RAW_MATERIAL',
  TRANSPORT = 'TRANSPORT',
  MANUFACTURING = 'MANUFACTURING',
  ENERGY = 'ENERGY',
  ASSEMBLY = 'ASSEMBLY',
  LOGISTICS = 'LOGISTICS'
}

export type TransportMode = 'TRUCK' | 'SHIP' | 'AIR' | 'TRAIN' | 'OTHER';

export interface LCANode {
  id: string;
  name: string;
  type: NodeType;
  activityAmount: number; // e.g., kg, kWh, km
  unit: string;
  emissionFactor: number; // kgCO2e per unit
  description?: string;
  position: { x: number; y: number };
  // 枝分かれフロー用：この工程の入力となる工程のIDリスト
  inputNodeIds?: string[];
  // 輸送詳細
  transportMode?: TransportMode;
  transportDistance?: number;
  transportWeight?: number;
}

export interface LCAEdge {
  id: string;
  source: string;
  target: string;
}

export interface Product {
  id: string;
  name: string;
  nodes: LCANode[];
  edges: LCAEdge[];
}

export interface AnalysisResult {
  nodeId: string;
  name: string;
  individualEmissions: number;
  cumulativeEmissions: number;
  contributionPercentage: number;
}
