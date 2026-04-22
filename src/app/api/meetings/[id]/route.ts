import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const meeting = await prisma.meeting.findUnique({
    where: { id },
    include: { member: true },
  });

  if (!meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  return NextResponse.json({
    ...meeting,
    date: meeting.date.toISOString(),
    createdAt: meeting.createdAt.toISOString(),
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { title, transcript, summary, discussionId } = await req.json();

  const meeting = await prisma.meeting.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(transcript !== undefined && { transcript }),
      ...(summary !== undefined && { summary }),
      ...(discussionId !== undefined && { discussionId }),
    },
    include: { member: true },
  });

  return NextResponse.json({
    ...meeting,
    date: meeting.date.toISOString(),
    createdAt: meeting.createdAt.toISOString(),
  });
}
