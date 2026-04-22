const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || '';
const BASE_URL = 'https://api.minimaxi.com/v1';

interface MiniMaxMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chatCompletion(
  messages: MiniMaxMessage[],
  options?: { stream?: boolean; maxTokens?: number }
): Promise<string> {
  const body: Record<string, unknown> = {
    model: 'MiniMax-M2.7',
    messages,
    max_tokens: options?.maxTokens || 4096,
    temperature: 0.7,
    stream: options?.stream || false,
  };

  const url = `${BASE_URL}/chat/completions`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${MINIMAX_API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const error = await res.text();
    throw new Error(`MiniMax API error: ${res.status} - ${error}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}
