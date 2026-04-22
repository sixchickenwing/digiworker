'use client';

import { Meeting } from '@/types';
import { format, formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface MeetingCardProps {
  meeting: Meeting;
  onSelect: (meeting: Meeting) => void;
}

export default function MeetingCard({ meeting, onSelect }: MeetingCardProps) {
  return (
    <button
      onClick={() => onSelect(meeting)}
      className="w-full text-left p-4 border border-gray-200 rounded-xl hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-gray-900 truncate">{meeting.title}</h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-gray-500">
              {format(new Date(meeting.date), 'yyyy年MM月dd日 HH:mm', { locale: zhCN })}
            </span>
            {meeting.member && (
              <span className="text-xs text-gray-400">· {meeting.member.name}</span>
            )}
          </div>
        </div>
        <span className="text-xs text-gray-400 whitespace-nowrap">
          {formatDistanceToNow(new Date(meeting.createdAt), { locale: zhCN, addSuffix: true })}
        </span>
      </div>
      {meeting.summary && (
        <p className="mt-2 text-xs text-gray-600 line-clamp-2">{meeting.summary}</p>
      )}
      {meeting.audioFile && (
        <span className="inline-block mt-2 text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
          有录音
        </span>
      )}
    </button>
  );
}
