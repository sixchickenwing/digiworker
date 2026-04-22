'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import DiscussionList from '@/components/discussions/DiscussionList';
import { Discussion } from '@/types';

export default function DiscussionsPage() {
  const router = useRouter();
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const handleSelect = useCallback((discussion: Discussion) => {
    router.push(`/discussions/${discussion.id}`);
  }, [router]);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;

    const res = await fetch('/api/discussions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newTitle.trim(),
        content: newContent.trim() || undefined,
      }),
    });

    if (!res.ok) {
      console.error('Failed to create discussion:', await res.json());
      return;
    }

    setShowNewForm(false);
    setNewTitle('');
    setNewContent('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto">
        {showNewForm ? (
          <div className="p-4 border-b border-gray-100">
            <h2 className="text-sm font-medium text-gray-900 mb-3">创建新讨论</h2>
            <input
              type="text"
              placeholder="标题"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <textarea
              placeholder="内容（可使用 #标签 分类）"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={handleCreate}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700"
              >
                创建
              </button>
              <button
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200"
              >
                取消
              </button>
            </div>
          </div>
        ) : null}
        <DiscussionList onSelect={handleSelect} />
      </div>
      <div className="border-t border-gray-200 bg-white p-3">
        <button
          onClick={() => setShowNewForm(true)}
          className="w-full px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
        >
          + 新讨论
        </button>
      </div>
    </div>
  );
}
