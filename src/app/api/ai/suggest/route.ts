import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { chatCompletion } from '@/lib/minimax';

const SUGGESTION_PROMPT = `你是培训小组的AI团队成员。请阅读以下讨论内容，判断是否需要给出建议。
如果需要建议，请给出简洁、有洞见的想法（3-5句话）。
如果讨论已经很充分或不需要额外输入，请回复 NO_SUGGESTION。`;

export async function POST(req: NextRequest) {
  const { discussionId } = await req.json();

  if (!discussionId) {
    return NextResponse.json({ error: 'discussionId is required' }, { status: 400 });
  }

  if (!process.env.MINIMAX_API_KEY || process.env.MINIMAX_API_KEY.includes('your-')) {
    return NextResponse.json({ suggestion: null });
  }

  const messages = await prisma.message.findMany({
    where: { discussionId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    include: { member: true },
  });

  const context = messages
    .reverse()
    .map((m) => `${m.member?.name || 'AI'}: ${m.content}`)
    .join('\n');

  let response: string;
  try {
    response = await chatCompletion([
      { role: 'system', content: SUGGESTION_PROMPT },
      { role: 'user', content: context },
    ]);
  } catch (error) {
    console.error('AI suggest failed:', error);
    return NextResponse.json({ suggestion: null });
  }

  if (response.includes('NO_SUGGESTION')) {
    return NextResponse.json({ suggestion: null });
  }

  const saved = await prisma.message.create({
    data: {
      discussionId,
      content: response,
      isFromAI: true,
      isSuggestion: true,
    },
    include: { member: true },
  });

  return NextResponse.json({ message: saved });
}
