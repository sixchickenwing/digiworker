import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(req: NextRequest) {
  const meetings = await prisma.meeting.findMany({
    include: { member: true },
    orderBy: { date: 'desc' },
  });

  return NextResponse.json(meetings.map((m) => ({
    ...m,
    date: m.date.toISOString(),
    createdAt: m.createdAt.toISOString(),
  })));
}

export async function POST(req: NextRequest) {
  const { title, date, transcript, summary, memberId, audioFile } = await req.json();

  const meeting = await prisma.meeting.create({
    data: {
      title: title || '新会议',
      date: date ? new Date(date) : new Date(),
      transcript: transcript || '',
      summary: summary || '',
      memberId: memberId || null,
      audioFile: audioFile || null,
    },
    include: { member: true },
  });

  return NextResponse.json(
    {
      ...meeting,
      date: meeting.date.toISOString(),
      createdAt: meeting.createdAt.toISOString(),
    },
    { status: 201 }
  );
}
