
import { NodeType, LCANode, TransportMode } from './types';

export const NODE_TYPE_CONFIG = {
  [NodeType.RAW_MATERIAL]: { color: 'bg-emerald-500', icon: '📦', label: '原材料' },
  [NodeType.TRANSPORT]: { color: 'bg-blue-500', icon: '🚚', label: '輸送' },
  [NodeType.MANUFACTURING]: { color: 'bg-purple-500', icon: '🏭', label: '製造・加工' },
  [NodeType.ENERGY]: { color: 'bg-amber-500', icon: '⚡', label: 'エネルギー' },
  [NodeType.ASSEMBLY]: { color: 'bg-indigo-500', icon: '🔧', label: '組立' },
  [NodeType.LOGISTICS]: { color: 'bg-sky-500', icon: '🏢', label: '物流' },
};

export const TRANSPORT_MODE_CONFIG: Record<TransportMode, { icon: string, label: string }> = {
  TRUCK: { icon: '🚛', label: 'トラック' },
  SHIP: { icon: '🚢', label: '船舶' },
  AIR: { icon: '✈️', label: '航空' },
  TRAIN: { icon: '🚃', label: '鉄道' },
  OTHER: { icon: '📦', label: 'その他輸送' },
};

export const INITIAL_NODES: LCANode[] = [
  {
    id: '1',
    name: 'アルミ地金',
    type: NodeType.RAW_MATERIAL,
    activityAmount: 10,
    unit: 'kg',
    emissionFactor: 12.5,
    position: { x: 0, y: 0 },
    inputNodeIds: []
  },
  {
    id: '2',
    name: '海外拠点からの輸送',
    type: NodeType.TRANSPORT,
    transportMode: 'SHIP',
    activityAmount: 15000,
    unit: 't-km',
    emissionFactor: 0.015,
    position: { x: 0, y: 0 },
    inputNodeIds: ['1']
  },
  {
    id: '3',
    name: '筐体プレス加工',
    type: NodeType.MANUFACTURING,
    activityAmount: 1,
    unit: '個',
    emissionFactor: 5.2,
    position: { x: 0, y: 0 },
    inputNodeIds: ['2']
  }
];

export const INITIAL_EDGES = [];

export const EMISSION_FACTOR_PRESETS = [
  { name: '電力（国内平均）', factor: 0.441, unit: 'kgCO2/kWh', category: NodeType.ENERGY },
  { name: 'アルミ（バージン）', factor: 12.5, unit: 'kgCO2/kg', category: NodeType.RAW_MATERIAL },
  { name: 'プラスチック(PP)', factor: 1.8, unit: 'kgCO2/kg', category: NodeType.RAW_MATERIAL },
  { name: '大型トラック輸送', factor: 0.15, unit: 'kgCO2/t-km', category: NodeType.TRANSPORT, mode: 'TRUCK' },
  { name: 'コンテナ船輸送', factor: 0.015, unit: 'kgCO2/t-km', category: NodeType.TRANSPORT, mode: 'SHIP' },
  { name: '国際航空貨物', factor: 0.602, unit: 'kgCO2/t-km', category: NodeType.TRANSPORT, mode: 'AIR' },
];
