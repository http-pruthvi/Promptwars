import type { UserContext } from '../utils/contextEngine';

export const generateAssistantResponse = async (prompt: string, contextData: UserContext): Promise<string> => {
  try {
    // System prompt behavior embedded into the prompt string
    const systemInstruction = `
You are Nova, an Intelligent Workstream Assistant. Your goal is to help the user manage tasks, provide coding advice, and synthesize information contextually.
Keep your responses concise, professional, and visually structured (use markdown).

Here is the current user context:
${JSON.stringify(contextData, null, 2)}
    `;

    const fullPrompt = `${systemInstruction}\n\nUser Request: ${prompt}`;
    
    const response = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: fullPrompt }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data.text;
  } catch (err: unknown) {
    const error = err as Error;
    console.error("Gemini API Error:", error);
    return `**API Error details:** \n\n\`${error?.message || error.toString()}\`\n\nPlease check your key or network.`;
  }
};
