'use client';

import { useState, useCallback } from 'react';
import useSWR, { mutate } from 'swr';
import { useParams, useRouter } from 'next/navigation';
import MessageThread from '@/components/discussions/MessageThread';
import MessageInput from '@/components/discussions/MessageInput';
import { Message } from '@/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function DiscussionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { data: discussion, isLoading } = useSWR(`/api/discussions/${id}`, fetcher, {
    refreshInterval: 3000,
  });

  const messages: Message[] = discussion?.messages || [];
  const tags: string[] = discussion?.tags || [];

  const handleSend = useCallback(async (content: string, isAI: boolean) => {
    if (isAI) {
      await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: content, discussionId: id }),
      });
    } else {
      const res = await fetch('/api/discussions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, discussionId: id }),
      });
      if (!res.ok) {
        const err = await res.json();
        console.error('Failed to send message:', err);
      }
    }
    mutate(`/api/discussions/${id}`);
  }, [id]);

  if (isLoading) {
    return <div className="flex items-center justify-center h-full text-gray-500">加载中...</div>;
  }

  if (!discussion) {
    return <div className="flex items-center justify-center h-full text-gray-500">讨论不存在</div>;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-200 bg-white">
        <button
          onClick={() => router.push('/discussions')}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          &larr; 返回
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-medium text-gray-900 truncate">{discussion.title}</h2>
          {tags.length > 0 && (
            <div className="flex gap-1 mt-0.5">
              {tags.map((tag: string) => (
                <span key={tag} className="text-xs text-indigo-500">#{tag}</span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <MessageThread messages={messages} />
      </div>
      <MessageInput onSend={handleSend} discussionId={id} />
    </div>
  );
}
