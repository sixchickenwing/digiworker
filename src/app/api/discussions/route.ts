import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const tag = searchParams.get('tag');

  const discussions = await prisma.discussion.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { messages: true } },
    },
  });

  let filtered = discussions;
  if (tag) {
    filtered = discussions.filter((d) => {
      const tags = JSON.parse(d.tags) as string[];
      return tags.includes(tag);
    });
  }

  return NextResponse.json(
    filtered.map((d) => ({
      ...d,
      tags: JSON.parse(d.tags) as string[],
    }))
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, content, memberId, discussionId } = body;

    if (discussionId) {
      if (!content?.trim()) {
        return NextResponse.json({ error: 'Content is required' }, { status: 400 });
      }

      const message = await prisma.message.create({
        data: {
          discussionId,
          memberId: memberId || null,
          content: content.trim(),
          isFromAI: false,
        },
        include: { member: true },
      });

      await prisma.discussion.update({
        where: { id: discussionId },
        data: { updatedAt: new Date() },
      });

      const tagMatches = content.match(/#(\S+)/g);
      if (tagMatches && tagMatches.length > 0) {
        const discussion = await prisma.discussion.findUnique({
          where: { id: discussionId },
        });
        const existingTags = discussion ? (JSON.parse(discussion.tags) as string[]) : [];
        const newTags = [...new Set([...existingTags, ...tagMatches.map((t: string) => t.slice(1))])];
        await prisma.discussion.update({
          where: { id: discussionId },
          data: { tags: JSON.stringify(newTags) },
        });
      }

      return NextResponse.json({ message });
    }

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Title is required for new discussions' }, { status: 400 });
    }

    const tagMatches = content?.match(/#(\S+)/g) || [];
    const tags = tagMatches.map((t: string) => t.slice(1));

    const discussion = await prisma.discussion.create({
      data: {
        title: title.trim(),
        tags: JSON.stringify(tags),
        messages: content?.trim()
          ? {
              create: {
                memberId: memberId || null,
                content: content.trim(),
              },
            }
          : undefined,
      },
    });

    return NextResponse.json({ discussion }, { status: 201 });
  } catch (error) {
    console.error('Error in /api/discussions POST:', error);
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 });
  }
}
