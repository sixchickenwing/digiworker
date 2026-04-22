'use client';

import { Message } from '@/types';
import { formatDistanceToNow } from 'date-fns';
import { zhCN } from 'date-fns/locale';

interface MessageThreadProps {
  messages: Message[];
}

export default function MessageThread({ messages }: MessageThreadProps) {
  if (messages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        暂无消息，开始讨论吧
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 overflow-y-auto">
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex ${msg.isFromAI ? '' : 'justify-end'}`}
        >
          <div
            className={`max-w-[80%] rounded-xl px-4 py-3 ${
              msg.isFromAI
                ? msg.isSuggestion
                  ? 'bg-yellow-50 border border-yellow-200'
                  : 'bg-purple-50 border border-purple-200'
                : 'bg-indigo-600 text-white'
            }`}
          >
            {!msg.isFromAI && (
              <div className="text-xs font-medium mb-1 opacity-80">
                {msg.member?.name || '匿名'}
              </div>
            )}
            {msg.isFromAI && (
              <div className="text-xs font-medium mb-1 text-purple-700">
                {msg.isSuggestion ? 'AI 建议' : 'AI 小智'}
              </div>
            )}
            <div className={`text-sm whitespace-pre-wrap ${msg.isFromAI ? 'text-gray-800' : ''}`}>
              {msg.content}
            </div>
            <div className={`text-xs mt-1 ${msg.isFromAI ? 'text-gray-400' : 'text-indigo-200'}`}>
              {formatDistanceToNow(new Date(msg.createdAt), { locale: zhCN, addSuffix: true })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
