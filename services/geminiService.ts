
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function estimatePrintWeight(description: string): Promise<{ weight: number; reasoning: string }> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Estimate the filament weight (in grams) for a 3D print described as: "${description}". Assume standard settings (2-3 walls, 15-20% infill) unless specified otherwise.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            weight: {
              type: Type.NUMBER,
              description: "Estimated weight in grams"
            },
            reasoning: {
              type: Type.STRING,
              description: "Short explanation of the estimate"
            }
          },
          required: ["weight", "reasoning"]
        }
      }
    });

    const result = JSON.parse(response.text || '{"weight": 0, "reasoning": "Error parsing"}');
    return result;
  } catch (error) {
    console.error("Gemini Error:", error);
    return { weight: 0, reasoning: "Unable to estimate. Please enter weight manually." };
  }
}
