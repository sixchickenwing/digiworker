import { NextRequest, NextResponse } from 'next/server';
import { detectTriggers, TriggerType } from '@/lib/keyword-trigger';
import { chatCompletion } from '@/lib/minimax';

const SYSTEM_PROMPT = `你是会议助理"小智"，旁听会议并判断是否需要主动发言。
最近这段对话里有人需要你的意见吗？
如果涉及方案、预算、风险、创意、命名、分工等话题，或者有人在寻求建议，回答 YES。
如果只是闲聊、确认信息、或者已经讨论得很充分了，回答 NO。
只回答 YES 或 NO 一个字。`;

export async function POST(req: NextRequest) {
  if (!process.env.MINIMAX_API_KEY) {
    return NextResponse.json({ needSpeak: false, reason: 'API key not configured' });
  }

  try {
    const body = await req.json();
    const transcript = body.transcript as string;

    if (!transcript) {
      return NextResponse.json({ needSpeak: false, reason: 'No transcript provided' });
    }

    // Phase 1: Keyword detection — instant, zero cost
    console.log('[AI Evaluate] Checking transcript:', transcript.slice(0, 50));
    const matches = detectTriggers(transcript);
    console.log('[AI Evaluate] Keyword matches:', JSON.stringify(matches), 'transcript:', transcript.slice(0, 50));
    if (matches.some(m => m.type === TriggerType.NAME || m.type === TriggerType.REQUEST)) {
      return NextResponse.json({ needSpeak: true, reason: 'keyword-triggered', matches });
    }
    console.log('[AI Evaluate] No keyword trigger, falling back to LLM');

    // Phase 2: LLM smart evaluation for scene triggers or contextual judgment
    const response = await chatCompletion(
      [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: transcript },
      ],
      { maxTokens: 10 }
    );

    const text = response.trim().toUpperCase();
    const needSpeak = text.includes('YES') || text.includes('需要') || text.includes('应该');

    return NextResponse.json({ needSpeak, reason: 'llm-evaluated' });
  } catch (err) {
    console.error('[AI Evaluate] Error:', err);
    return NextResponse.json({ needSpeak: false, reason: 'Evaluation failed' }, { status: 500 });
  }
}
