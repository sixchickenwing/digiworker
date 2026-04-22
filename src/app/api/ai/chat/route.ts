import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { chatCompletion } from '@/lib/minimax';

const SYSTEM_PROMPT = `你是培训小组的AI团队成员，名叫"小智"。你的角色是：
1. 积极参与讨论，提供多角度的思考和建议
2. 帮助团队成员进行头脑风暴，提供启发性想法
3. 在报告命名、方案设计等场景中提供创意建议
4. 保持专业但友好的语气，像一个有经验的同事
5. 用中文回复，回答简洁有条理
6. 适当使用要点和结构化表达`;

export async function POST(req: NextRequest) {
  const { prompt, discussionId, memberId } = await req.json();

  if (!prompt?.trim()) {
    return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
  }

  if (!process.env.MINIMAX_API_KEY || process.env.MINIMAX_API_KEY.includes('your-')) {
    return NextResponse.json({ error: 'AI service not configured' }, { status: 503 });
  }

  let context = '';
  if (discussionId) {
    const messages = await prisma.message.findMany({
      where: { discussionId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { member: true },
    });

    context = messages
      .reverse()
      .map((m) => `${m.member?.name || 'AI'}: ${m.content}`)
      .join('\n');
  }

  const userMessage = context
    ? `当前讨论上下文：\n${context}\n\n你的回复：${prompt}`
    : prompt;

  let response: string;
  try {
    response = await chatCompletion([
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ]);
  } catch (error) {
    console.error('AI chat completion failed:', error);
    return NextResponse.json({ error: 'AI service unavailable' }, { status: 502 });
  }

  // Save AI response
  const saved = await prisma.message.create({
    data: {
      discussionId: discussionId || null,
      content: response,
      isFromAI: true,
    },
    include: { member: true },
  });

  return NextResponse.json({ message: saved });
}
