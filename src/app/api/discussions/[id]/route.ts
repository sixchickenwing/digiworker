import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const discussion = await prisma.discussion.findUnique({
    where: { id },
    include: {
      messages: {
        include: { member: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!discussion) {
    return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...discussion,
    tags: JSON.parse(discussion.tags) as string[],
  });
}
