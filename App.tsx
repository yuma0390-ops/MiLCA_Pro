
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  BarChart3, 
  Database, 
  Network, 
  Zap, 
  Lightbulb,
  Settings2,
  RefreshCw,
  X,
  Cloud,
  ShieldAlert,
  Edit3,
  AlertTriangle,
  FileSpreadsheet,
  Code,
  Settings,
  Link2,
  Save,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  Info,
  ArrowRight,
  GitBranch,
  Truck,
  Anchor,
  Plane,
  Train,
  Box,
  ExternalLink,
  Key,
  Copy,
  Check
} from 'lucide-react';
import { NodeType, LCANode, AnalysisResult, Product, TransportMode } from './types';
import { INITIAL_NODES, INITIAL_EDGES, NODE_TYPE_CONFIG, TRANSPORT_MODE_CONFIG, EMISSION_FACTOR_PRESETS } from './constants';
import { getEnvironmentalAdvice } from './services/geminiService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const STORAGE_KEY = 'milca_v2_data_v4';
const ACTIVE_PROD_KEY = 'milca_v2_active_id';
const GAS_URL_KEY = 'milca_v2_gas_url';

interface ModalState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  isDanger: boolean;
  onConfirm: () => void;
  showCancel: boolean;
}

const App: React.FC = () => {
  const getInitialProducts = (): Product[] => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) { console.error(e); }
    }
    return [{
      id: 'prod-1',
      name: '次世代EVバッテリー',
      nodes: [...INITIAL_NODES],
      edges: [...INITIAL_EDGES]
    }];
  };

  const [products, setProducts] = useState<Product[]>(getInitialProducts);
  const [gasUrl, setGasUrl] = useState<string>(() => localStorage.getItem(GAS_URL_KEY) || "");
  const [activeProductId, setActiveProductId] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_PROD_KEY) || products[0]?.id || 'prod-1';
  });
  
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'flow' | 'analysis' | 'database'>('flow');
  const [lastSaved, setLastSaved] = useState<string>(new Date().toLocaleTimeString());
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [showGasGuide, setShowGasGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const [modal, setModal] = useState<ModalState>({
    isOpen: false, title: '', message: '', confirmLabel: 'OK', isDanger: false, onConfirm: () => {}, showCancel: true
  });

  const closeModal = () => setModal(prev => ({ ...prev, isOpen: false }));
  const showAlert = (title: string, message: string) => setModal({ isOpen: true, title, message, confirmLabel: '了解', isDanger: false, onConfirm: closeModal, showCancel: false });
  const showConfirm = (title: string, message: string, onConfirm: () => void, isDanger: boolean = false) => setModal({ isOpen: true, title, message, confirmLabel: isDanger ? '削除' : '実行', isDanger, onConfirm: () => { onConfirm(); closeModal(); }, showCancel: true });

  useEffect(() => {
    setIsSaving(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    localStorage.setItem(ACTIVE_PROD_KEY, activeProductId);
    localStorage.setItem(GAS_URL_KEY, gasUrl);
    const timer = setTimeout(() => { setIsSaving(false); setLastSaved(new Date().toLocaleTimeString()); }, 300);
    return () => clearTimeout(timer);
  }, [products, activeProductId, gasUrl]);

  const currentProduct = useMemo(() => products.find(p => p.id === activeProductId) || products[0] || { name: '', nodes: [], edges: [], id: '' }, [products, activeProductId]);

  const totalEmissions = useMemo(() => 
    currentProduct ? currentProduct.nodes.reduce((sum, n) => sum + (n.activityAmount * n.emissionFactor), 0) : 0
  , [currentProduct?.nodes]);

  const analysisResults = useMemo(() => {
    if (!currentProduct) return [];
    const total = totalEmissions;
    return currentProduct.nodes.map(node => {
      const val = node.activityAmount * node.emissionFactor;
      return {
        id: node.id,
        name: node.name,
        individualEmissions: val,
        contributionPercentage: total > 0 ? (val / total) * 100 : 0
      };
    }).sort((a, b) => b.individualEmissions - a.individualEmissions);
  }, [currentProduct?.nodes, totalEmissions]);

  const handleSyncToSheets = async () => {
    if (!gasUrl) {
      showAlert("設定エラー", "「外部連携」タブでGASのURLを設定してください。");
      setActiveTab('database');
      return;
    }

    setIsSyncing(true);
    setSyncStatus('idle');

    // 送信用にリッチなデータを生成
    const exportData = products.map(p => ({
      id: p.id,
      name: p.name,
      totalEmissions: p.nodes.reduce((s, n) => s + (n.activityAmount * n.emissionFactor), 0),
      nodeCount: p.nodes.length,
      nodes: p.nodes
    }));

    try {
      await fetch(gasUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ 
          action: 'save', 
          products: exportData,
          timestamp: new Date().toLocaleString('ja-JP')
        }),
      });
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 3000);
      showAlert("保存成功", "スプレッドシートへの保存リクエストを送信しました。\n各プロジェクトが行として書き込まれます。");
    } catch (e) { 
      setSyncStatus('error');
      showAlert("通信エラー", "URLが正しいか、GASが公開されているか確認してください。");
    } finally { setIsSyncing(false); }
  };

  const handleFetchFromSheets = async () => {
    if (!gasUrl) {
      showAlert("設定エラー", "「外部連携」タブでGASのURLを設定してください。");
      setActiveTab('database');
      return;
    }

    showConfirm("データのインポート", "スプレッドシートの行データから全プロジェクトを復元します。現在の内容は上書きされます。よろしいですか？", async () => {
      setIsFetching(true);
      try {
        const response = await fetch(`${gasUrl}?action=fetch&t=${Date.now()}`, { 
          method: 'GET',
          cache: 'no-store'
        });
        
        if (!response.ok) throw new Error(`HTTP ${response.status}: 接続失敗`);
        
        const rawText = await response.text();
        
        if (rawText.includes('<!DOCTYPE') || rawText.includes('google-login')) {
          throw new Error("権限エラーです。GASのデプロイ設定を『全員』にしてください。");
        }

        let data;
        try {
          data = JSON.parse(rawText);
        } catch (e) {
          throw new Error("JSONパース失敗。シートのデータ形式を確認してください。");
        }

        if (Array.isArray(data) && data.length > 0) {
          setProducts(data);
          setActiveProductId(data[0].id);
          showAlert("同期成功", `${data.length}件のプロジェクトを復元しました。`);
        } else {
          throw new Error("有効なデータがシートに見つかりませんでした。");
        }
      } catch (error: any) {
        showAlert("読み取り失敗", error.message);
      } finally { setIsFetching(false); }
    });
  };

  const copyGasCode = () => {
    const code = `/**
 * MiLCA Pro 同期スクリプト v5.0 (行単位保存形式)
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('DB') || ss.insertSheet('DB');
    
    if (data.action === 'save') {
      // 一度クリアしてヘッダーを書き込む
      sheet.clear();
      sheet.appendRow(["最終保存日時", "プロジェクトID", "製品名", "総排出量 (kgCO2e)", "工程数", "詳細データ(JSON)"]);
      
      // 各製品を1行ずつ書き込む
      data.products.forEach(function(p) {
        sheet.appendRow([
          data.timestamp, 
          p.id,
          p.name, 
          p.totalEmissions, 
          p.nodeCount,
          JSON.stringify(p.nodes)
        ]);
      });
      
      // セルの書式を整える
      sheet.getRange(1, 1, 1, 6).setBackground("#f3f4f6").setFontWeight("bold");
      
      return ContentService.createTextOutput(JSON.stringify({status:'ok'}))
        .setMimeType(ContentService.MimeType.JSON);
    }
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({status:'error', message: error.toString()}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('DB');
    if (!sheet) return ContentService.createTextOutput("[]").setMimeType(ContentService.MimeType.JSON);
    
    var action = e.parameter.action;
    if (action === 'fetch') {
      var rows = sheet.getDataRange().getValues();
      var products = [];
      
      // 1行目はヘッダーなので2行目から読み取る
      for (var i = 1; i < rows.length; i++) {
        var row = rows[i];
        products.push({
          id: row[1],
          name: row[2],
          nodes: JSON.parse(row[5]),
          edges: []
        });
      }
      
      return ContentService.createTextOutput(JSON.stringify(products))
        .setMimeType(ContentService.MimeType.JSON);
    }
  } catch (error) {
    return ContentService.createTextOutput("[]").setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput("MiLCA API Ready").setMimeType(ContentService.MimeType.TEXT);
}`;
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDeleteProduct = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    showConfirm(
      "プロジェクトの削除",
      `「${name}」を削除しますか？`,
      () => {
        const newProducts = products.filter(p => p.id !== id);
        if (newProducts.length === 0) {
          const defaultProd = { id: 'prod-1', name: '新規製品', nodes: [], edges: [] };
          setProducts([defaultProd]);
          setActiveProductId(defaultProd.id);
        } else {
          setProducts(newProducts);
          if (activeProductId === id) setActiveProductId(newProducts[0].id);
        }
        setSelectedNodeId(null);
      },
      true
    );
  };

  const handleUpdateProductName = (id: string, name: string) => {
    setProducts(prev => prev.map(p => p.id === id ? { ...p, name } : p));
  };

  const updateNode = (id: string, updates: Partial<LCANode>) => {
    setProducts(prev => prev.map(p => p.id === activeProductId ? {
      ...p,
      nodes: p.nodes.map(n => n.id === id ? { ...n, ...updates } : n)
    } : p));
  };

  const handleAddInput = (nodeId: string, inputId: string) => {
    const node = currentProduct.nodes.find(n => n.id === nodeId);
    if (!node) return;
    const currentInputs = node.inputNodeIds || [];
    if (currentInputs.includes(inputId) || nodeId === inputId) return;
    updateNode(nodeId, { inputNodeIds: [...currentInputs, inputId] });
  };

  const handleRemoveInput = (nodeId: string, inputId: string) => {
    const node = currentProduct.nodes.find(n => n.id === nodeId);
    if (!node) return;
    updateNode(nodeId, { inputNodeIds: (node.inputNodeIds || []).filter(id => id !== inputId) });
  };

  const handleAskGemini = async () => {
    if (!currentProduct) return;
    setIsAiLoading(true);
    const advice = await getEnvironmentalAdvice(currentProduct.nodes, totalEmissions);
    setAiAdvice(advice);
    setIsAiLoading(false);
  };

  const getTransportIcon = (mode?: TransportMode) => {
    switch (mode) {
      case 'TRUCK': return <Truck className="w-5 h-5" />;
      case 'SHIP': return <Anchor className="w-5 h-5" />;
      case 'AIR': return <Plane className="w-5 h-5" />;
      case 'TRAIN': return <Train className="w-5 h-5" />;
      default: return <Box className="w-5 h-5" />;
    }
  };

  const selectedNode = useMemo(() => {
    if (!currentProduct || !selectedNodeId) return null;
    return currentProduct.nodes.find(n => n.id === selectedNodeId) || null;
  }, [currentProduct, selectedNodeId]);

  return (
    <div className="flex flex-col h-screen bg-slate-50 overflow-hidden text-slate-900 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      
      {modal.isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-300">
            <div className={`p-10 flex flex-col items-center text-center ${modal.isDanger ? 'bg-red-50' : 'bg-slate-50'}`}>
              <div className={`p-5 rounded-3xl mb-6 shadow-sm ${modal.isDanger ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                {modal.isDanger ? <AlertTriangle className="w-10 h-10" /> : <CheckCircle2 className="w-10 h-10" />}
              </div>
              <h3 className="text-2xl font-black text-slate-800 mb-3">{modal.title}</h3>
              <p className="text-sm text-slate-500 font-bold whitespace-pre-wrap leading-relaxed">{modal.message}</p>
            </div>
            <div className="p-8 flex flex-col gap-3">
              <button onClick={modal.onConfirm} className={`w-full py-5 rounded-[1.5rem] font-black text-sm transition-all shadow-xl active:scale-95 ${modal.isDanger ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}>
                {modal.confirmLabel}
              </button>
              {modal.showCancel && (
                <button onClick={closeModal} className="w-full py-4 rounded-xl font-black text-sm text-slate-400 hover:bg-slate-100 transition-all">キャンセル</button>
              )}
            </div>
          </div>
        </div>
      )}

      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 px-8 py-4 flex items-center justify-between shadow-sm z-30 sticky top-0">
        <div className="flex items-center gap-4">
          <div className="bg-emerald-600 p-2.5 rounded-2xl shadow-lg rotate-3">
            <Network className="text-white w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter leading-none text-slate-800">MiLCA <span className="text-emerald-600">Pro</span></h1>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Row-Based Sync Architecture</p>
          </div>
        </div>
        
        <nav className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-[1.2rem] shadow-inner">
          <button onClick={() => setActiveTab('flow')} className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'flow' ? 'bg-white text-emerald-600 shadow-sm scale-105' : 'text-slate-500 hover:text-slate-800'}`}>
            <Settings2 className="w-4 h-4 inline mr-2"/>工程設計
          </button>
          <button onClick={() => setActiveTab('analysis')} className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'analysis' ? 'bg-white text-emerald-600 shadow-sm scale-105' : 'text-slate-500 hover:text-slate-800'}`}>
            <BarChart3 className="w-4 h-4 inline mr-2"/>分析
          </button>
          <button onClick={() => setActiveTab('database')} className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all ${activeTab === 'database' ? 'bg-white text-emerald-600 shadow-sm scale-105' : 'text-slate-500 hover:text-slate-800'}`}>
            <Database className="w-4 h-4 inline mr-2"/>外部連携
          </button>
        </nav>

        <div className="flex items-center gap-8">
          <div className="flex flex-col text-right">
             <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">TOTAL EMISSIONS</span>
             <div className="flex items-center gap-2 justify-end">
               <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
               <span className="text-2xl font-black text-emerald-600 leading-none">{totalEmissions.toLocaleString()}</span>
               <span className="text-[10px] font-bold text-slate-400">kgCO₂e</span>
             </div>
          </div>
          <button onClick={handleSyncToSheets} disabled={isSyncing} className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-xs font-black transition-all shadow-md active:scale-95 ${syncStatus === 'success' ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white hover:bg-black'}`}>
            {isSyncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
            同期保存
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <aside className="w-72 bg-slate-900 flex flex-col border-r border-slate-800 z-20">
          <div className="p-6 flex items-center justify-between border-b border-white/5 bg-slate-950/30">
            <h2 className="text-white font-black text-[10px] uppercase tracking-[0.2em] opacity-50">プロジェクト</h2>
            <button onClick={() => {
              const newProd: Product = { id: `prod-${Date.now()}`, name: `新製品 ${products.length + 1}`, nodes: [], edges: [] };
              setProducts(prev => [...prev, newProd]);
              setActiveProductId(newProd.id);
            }} className="p-1.5 text-emerald-400 hover:bg-emerald-400/20 rounded-lg transition-all"><Plus className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
            {products.map(product => (
              <div 
                key={product.id} 
                onClick={() => setActiveProductId(product.id)} 
                className={`group p-4 rounded-2xl cursor-pointer transition-all border relative flex items-center justify-between ${activeProductId === product.id ? 'bg-emerald-600 text-white shadow-lg border-emerald-400/30' : 'text-slate-400 border-transparent hover:bg-white/5'}`}
              >
                <span className="font-black text-xs truncate max-w-[150px]">{product.name}</span>
                <button 
                  onClick={(e) => handleDeleteProduct(e, product.id, product.name)}
                  className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/30 text-white transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 relative overflow-hidden flex flex-col">
          {activeTab === 'flow' ? (
            <div className="p-10 flex-1 overflow-auto custom-scrollbar">
               <div className="flex items-center justify-between mb-10">
                 <input 
                   type="text" 
                   value={currentProduct.name} 
                   onChange={(e) => handleUpdateProductName(currentProduct.id, e.target.value)} 
                   className="text-3xl font-black text-slate-800 bg-transparent border-b-2 border-transparent focus:border-emerald-500 outline-none transition-all w-full max-lg pb-1" 
                 />
                 <button onClick={() => {
                    const newNode: LCANode = { id: `node-${Date.now()}`, name: '新規工程', type: NodeType.MANUFACTURING, activityAmount: 1, unit: 'kg', emissionFactor: 0, position: { x: 0, y: 0 }, inputNodeIds: [] };
                    setProducts(prev => prev.map(p => p.id === activeProductId ? { ...p, nodes: [...p.nodes, newNode] } : p));
                    setSelectedNodeId(newNode.id);
                 }} className="px-6 py-3 bg-white border border-slate-200 rounded-2xl text-xs font-black text-emerald-600 shadow-sm hover:shadow-md transition-all flex items-center gap-2">
                   <Plus className="w-4 h-4" /> 工程追加
                 </button>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                 {currentProduct.nodes.map(node => {
                   const inputs = currentProduct.nodes.filter(n => node.inputNodeIds?.includes(n.id));
                   return (
                     <div key={node.id} onClick={() => setSelectedNodeId(node.id)} className={`group p-6 bg-white rounded-[2rem] shadow-sm border-2 transition-all cursor-pointer relative ${selectedNodeId === node.id ? 'border-emerald-500 shadow-xl' : 'border-transparent hover:border-slate-200'}`}>
                        <div className="absolute -left-3 top-1/2 -translate-y-1/2 flex flex-col gap-1">
                           {inputs.map(input => (
                              <div key={input.id} className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center border-2 border-white shadow-sm" title={input.name}>
                                 <ArrowRight className="w-3 h-3 text-white" />
                              </div>
                           ))}
                        </div>
                        <div className="flex items-center justify-between mb-4">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${NODE_TYPE_CONFIG[node.type].color} bg-opacity-20`}>{NODE_TYPE_CONFIG[node.type].label}</span>
                          <span className="text-2xl">{node.type === NodeType.TRANSPORT ? TRANSPORT_MODE_CONFIG[node.transportMode || 'OTHER'].icon : NODE_TYPE_CONFIG[node.type].icon}</span>
                        </div>
                        <h3 className="text-lg font-black text-slate-800 mb-1">{node.name}</h3>
                        <div className="text-xl font-black text-emerald-600">
                          {(node.activityAmount * node.emissionFactor).toLocaleString()} <span className="text-[10px] text-slate-400">kgCO₂e</span>
                        </div>
                     </div>
                   );
                 })}
               </div>
            </div>
          ) : activeTab === 'analysis' ? (
            <div className="p-10 flex-1 overflow-y-auto custom-scrollbar space-y-10">
               <div className="bg-slate-900 p-10 rounded-[2.5rem] text-white flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Total Product Footprint</span>
                    <h2 className="text-5xl font-black mt-2 tracking-tighter">{totalEmissions.toLocaleString()} <span className="text-xl font-bold opacity-40">kg</span></h2>
                  </div>
                  <button onClick={handleAskGemini} disabled={isAiLoading} className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-sm transition-all flex items-center gap-3">
                    {isAiLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <ShieldAlert className="w-5 h-5" />}
                    AIで改善案を作成
                  </button>
               </div>
               <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                  <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm">
                    <h3 className="text-lg font-black text-slate-800 mb-6">排出量内訳</h3>
                    <div className="h-[350px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analysisResults} layout="vertical">
                          <XAxis type="number" hide />
                          <YAxis dataKey="name" type="category" width={120} tick={{fontSize: 10, fontWeight: 'bold'}} />
                          <Tooltip cursor={{fill: '#f8fafc'}} />
                          <Bar dataKey="individualEmissions" radius={[0, 10, 10, 0]}>
                            {analysisResults.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={index === 0 ? '#10b981' : '#a7f3d0'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="bg-emerald-50/50 p-8 rounded-[2rem] border border-emerald-100 overflow-y-auto max-h-[450px]">
                    <h3 className="text-lg font-black text-emerald-900 mb-4 flex items-center gap-2"><Lightbulb className="w-5 h-5" /> AIアドバイス</h3>
                    {aiAdvice ? <div className="text-sm font-bold text-slate-700 leading-relaxed whitespace-pre-wrap italic">{aiAdvice}</div> : <p className="text-slate-400 text-sm font-bold">右上のボタンからアドバイスを生成してください。</p>}
                  </div>
               </div>
            </div>
          ) : (
            <div className="p-10 flex-1 overflow-y-auto custom-scrollbar">
               <div className="max-w-3xl mx-auto space-y-8">
                 <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-xl space-y-8">
                   <div className="flex items-center gap-5">
                      <div className="p-4 bg-slate-100 rounded-2xl text-slate-800"><FileSpreadsheet className="w-8 h-8" /></div>
                      <div>
                        <h3 className="text-2xl font-black text-slate-800">スプレッドシート行単位同期</h3>
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Multi-Row Database Connector</p>
                      </div>
                   </div>

                   <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
                      <h4 className="text-blue-800 font-black text-sm flex items-center gap-2 mb-2">
                        <Info className="w-4 h-4" /> この同期モードの特徴
                      </h4>
                      <ul className="text-[10px] text-blue-700 font-bold space-y-1 list-disc ml-4 leading-relaxed">
                        <li><b>1製品1行:</b> スプレッドシート上で各プロジェクトの排出量や工程数が一覧できます。</li>
                        <li><b>履歴管理:</b> 保存のたびにシートが更新され、プロジェクトごとのデータが正確に行単位で管理されます。</li>
                        <li><b>安全なパース:</b> 工程データは最終列にJSONとして格納され、読み込み時に自動でフローとして復元されます。</li>
                      </ul>
                   </div>

                   <div className="space-y-4">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">GAS Web App URL</label>
                      <input 
                        type="text" 
                        value={gasUrl} 
                        onChange={(e) => setGasUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl font-bold text-sm focus:border-emerald-500 outline-none transition-all shadow-inner"
                      />
                   </div>

                   <div className="grid grid-cols-2 gap-4 pt-4">
                      <button onClick={handleSyncToSheets} disabled={isSyncing} className="p-8 bg-slate-900 text-white rounded-[2rem] font-black hover:bg-black transition-all shadow-xl active:scale-95 flex flex-col items-center gap-4">
                        <Upload className="w-8 h-8 text-emerald-400" />
                        <div className="text-center">
                          <span className="block">書き込み (Push)</span>
                          <span className="text-[9px] font-normal opacity-50 block mt-1">行ごとに書き出します</span>
                        </div>
                      </button>
                      <button onClick={handleFetchFromSheets} disabled={isFetching} className="p-8 bg-white border-2 border-slate-100 text-slate-800 rounded-[2rem] font-black hover:border-blue-500 hover:text-blue-600 transition-all shadow-md active:scale-95 flex flex-col items-center gap-4">
                        <Download className="w-8 h-8 text-blue-500" />
                        <div className="text-center">
                          <span className="block">読み込み (Pull)</span>
                          <span className="text-[9px] font-normal opacity-50 block mt-1">行から全製品を復元</span>
                        </div>
                      </button>
                   </div>

                   <div className="flex justify-center">
                     <button onClick={() => setShowGasGuide(!showGasGuide)} className="text-xs font-black text-slate-400 hover:text-slate-600 flex items-center gap-2 py-2 px-4 rounded-xl hover:bg-slate-100 transition-all">
                       <Code className="w-4 h-4" /> 行単位保存用GASコードを表示
                     </button>
                   </div>

                   {showGasGuide && (
                      <div className="bg-slate-950 p-8 rounded-[2rem] space-y-6 animate-in fade-in zoom-in-95 border border-white/10">
                         <div className="flex items-center justify-between border-b border-white/10 pb-4">
                           <h4 className="text-white font-black text-sm">最新の同期用GASスクリプト (行保存版)</h4>
                           <button onClick={copyGasCode} className="flex items-center gap-2 text-[10px] font-black text-emerald-400 hover:text-emerald-300 transition-all bg-emerald-400/10 py-2 px-3 rounded-lg">
                             {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                             {copied ? 'コピーしました' : 'コードをコピー'}
                           </button>
                         </div>
                         <pre className="text-[10px] font-mono text-blue-400 overflow-x-auto leading-relaxed bg-black/40 p-4 rounded-xl border border-blue-500/10 custom-scrollbar">
{`/**
 * MiLCA Pro 同期スクリプト v5.0 (行単位保存形式)
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('DB') || ss.insertSheet('DB');
    
    if (data.action === 'save') {
      sheet.clear();
      sheet.appendRow(["最終保存日時", "プロジェクトID", "製品名", "総排出量 (kgCO2e)", "工程数", "詳細データ(JSON)"]);
      
      data.products.forEach(function(p) {
        sheet.appendRow([
          data.timestamp, 
          p.id,
          p.name, 
          p.totalEmissions, 
          p.nodeCount,
          JSON.stringify(p.nodes)
        ]);
      });
      
      sheet.getRange(1, 1, 1, 6).setBackground("#f3f4f6").setFontWeight("bold");
      return ContentService.createTextOutput(JSON.stringify({status:'ok'})).setMimeType(ContentService.MimeType.JSON);
    }
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({status:'error', message: error.toString()})).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('DB');
    if (!sheet) return ContentService.createTextOutput("[]").setMimeType(ContentService.MimeType.JSON);
    
    if (e.parameter.action === 'fetch') {
      var rows = sheet.getDataRange().getValues();
      var products = [];
      for (var i = 1; i < rows.length; i++) {
        var row = rows[i];
        if (!row[1]) continue;
        products.push({ id: row[1], name: row[2], nodes: JSON.parse(row[5]), edges: [] });
      }
      return ContentService.createTextOutput(JSON.stringify(products)).setMimeType(ContentService.MimeType.JSON);
    }
  } catch (error) {
    return ContentService.createTextOutput("[]").setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput("MiLCA Ready").setMimeType(ContentService.MimeType.TEXT);
}`}
                         </pre>
                      </div>
                   )}
                 </div>
               </div>
            </div>
          )}
        </div>

        {activeTab === 'flow' && selectedNode && (
          <aside className="w-96 bg-white border-l border-slate-200 p-8 overflow-y-auto custom-scrollbar z-40 shadow-2xl animate-in slide-in-from-right duration-300">
             <div className="flex items-center justify-between mb-8">
               <h2 className="text-xl font-black text-slate-800">工程設定</h2>
               <button onClick={() => setSelectedNodeId(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-400"><X className="w-6 h-6" /></button>
             </div>
             <div className="space-y-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">名称</label>
                  <input type="text" value={selectedNode.name} onChange={(e) => updateNode(selectedNode.id, {name: e.target.value})} className="w-full px-5 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold text-sm focus:border-emerald-500 outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">種別</label>
                  <select value={selectedNode.type} onChange={(e) => updateNode(selectedNode.id, {type: e.target.value as NodeType})} className="w-full px-5 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold text-sm outline-none">
                    {Object.entries(NODE_TYPE_CONFIG).map(([key, cfg]) => (
                      <option key={key} value={key}>{cfg.icon} {cfg.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">活動量 ({selectedNode.unit})</label>
                    <input type="number" value={selectedNode.activityAmount} onChange={(e) => updateNode(selectedNode.id, {activityAmount: parseFloat(e.target.value) || 0})} className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-black text-lg focus:border-emerald-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">排出係数</label>
                    <input type="number" step="0.001" value={selectedNode.emissionFactor} onChange={(e) => updateNode(selectedNode.id, {emissionFactor: parseFloat(e.target.value) || 0})} className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl font-black text-lg focus:border-emerald-500 outline-none" />
                  </div>
                </div>

                <div className="p-5 bg-slate-900 rounded-2xl text-white space-y-4">
                  <label className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">入力元を追加 (枝分かれ)</label>
                  <div className="space-y-2">
                    {currentProduct.nodes.filter(n => selectedNode.inputNodeIds?.includes(n.id)).map(inputNode => (
                      <div key={inputNode.id} className="flex items-center justify-between bg-white/10 p-2.5 rounded-lg">
                        <span className="text-[10px] font-bold truncate max-w-[150px]">{inputNode.name}</span>
                        <button onClick={() => handleRemoveInput(selectedNode.id, inputNode.id)} className="text-red-400 p-1"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                    <select onChange={(e) => { if (e.target.value) { handleAddInput(selectedNode.id, e.target.value); e.target.value = ""; } }} className="w-full bg-white/5 border border-white/10 text-[10px] p-2 rounded-lg text-white font-bold outline-none">
                      <option value="" className="bg-slate-900">入力を追加...</option>
                      {currentProduct.nodes.filter(n => n.id !== selectedNode.id && !selectedNode.inputNodeIds?.includes(n.id)).map(n => (
                        <option key={n.id} value={n.id} className="bg-slate-900">{n.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <button onClick={() => {
                    showConfirm("工程の削除", `${selectedNode.name}を削除しますか？`, () => {
                      setProducts(prev => prev.map(p => p.id === activeProductId ? { 
                        ...p, 
                        nodes: p.nodes.filter(n => n.id !== selectedNodeId).map(n => ({
                          ...n,
                          inputNodeIds: (n.inputNodeIds || []).filter(id => id !== selectedNodeId)
                        }))
                      } : p));
                      setSelectedNodeId(null);
                    }, true);
                  }} className="w-full py-4 text-red-500 font-black text-xs uppercase hover:bg-red-50 rounded-xl transition-all tracking-widest border border-red-100">
                    この工程を削除
                  </button>
                </div>
             </div>
          </aside>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 px-8 py-3 flex items-center justify-between text-[9px] font-black text-slate-400 uppercase tracking-widest z-30">
        <div className="flex items-center gap-6">
           <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isSaving || isSyncing || isFetching ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
              <span>{isSaving ? 'Saving...' : (isSyncing || isFetching) ? 'Syncing...' : 'System Ready'}</span>
           </div>
           <span>Last Edit: {lastSaved}</span>
        </div>
        <div>Build 5.0.0 - Row Sync Architecture</div>
      </footer>
    </div>
  );
};

export default App;
