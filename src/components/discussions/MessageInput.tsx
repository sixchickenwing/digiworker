'use client';

import { useState } from 'react';

interface MessageInputProps {
  onSend: (content: string, isAI: boolean) => void;
  discussionId?: string;
  loading?: boolean;
}

export default function MessageInput({ onSend, discussionId, loading }: MessageInputProps) {
  const [content, setContent] = useState('');
  const [memberName, setMemberName] = useState('');

  const handleSend = () => {
    if (!content.trim()) return;
    onSend(content.trim(), false);
    setContent('');
  };

  const handleAIAsk = () => {
    if (!content.trim()) return;
    onSend(content.trim(), true);
    setContent('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-gray-200 bg-white p-3">
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          placeholder="你的名字（可选）"
          value={memberName}
          onChange={(e) => setMemberName(e.target.value)}
          className="text-xs px-2 py-1 border border-gray-200 rounded-md w-32"
        />
        <span className="text-xs text-gray-400 self-center">使用 #标签 自动分类</span>
      </div>
      <div className="flex gap-2">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入讨论内容... 用 @ 提问AI"
          rows={2}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex flex-col gap-2">
          <button
            onClick={handleSend}
            disabled={loading || !content.trim()}
            className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
          >
            发送
          </button>
          <button
            onClick={handleAIAsk}
            disabled={loading || !content.trim()}
            className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 disabled:opacity-50"
          >
            AI
          </button>
        </div>
      </div>
    </div>
  );
}
