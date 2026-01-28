
import { GoogleGenAI, Type } from "@google/genai";
import { LCANode, LCAEdge } from "../types";

// Gemini APIの初期化（ガイドラインに従い、process.env.API_KEYを直接使用）
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getEnvironmentalAdvice = async (nodes: LCANode[], totalEmissions: number) => {
  try {
    const context = nodes.map(n => 
      `${n.name}（種別: ${n.type}）: ${n.activityAmount * n.emissionFactor} kgCO2`
    ).join('、');

    const prompt = `以下のLCAデータ（製品1単位あたりの総排出量: ${totalEmissions} kgCO2）に基づき、環境負荷の分析を行ってください。
データ: ${context}。
主なホットスポット（排出量が多い工程）を特定し、環境負荷を低減するための具体的かつ実効性のあるアクションを3つ日本語で提案してください。
構成は、タイトルと簡潔な説明を含むリスト形式にしてください。`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        temperature: 0.7,
        topP: 0.95,
      }
    });

    return response.text || "アドバイスを生成できませんでした。";
  } catch (error) {
    console.error("Gemini API error:", error);
    return "AIサービスへの接続に失敗しました。";
  }
};
