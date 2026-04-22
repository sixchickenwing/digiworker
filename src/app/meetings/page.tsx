'use client';

import { useState } from 'react';
import useSWR, { mutate } from 'swr';
import { useRouter } from 'next/navigation';
import MeetingCard from '@/components/meetings/MeetingCard';
import MeetingForm from '@/components/meetings/MeetingForm';
import { Meeting } from '@/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function MeetingsPage() {
  const router = useRouter();
  const { data: meetings, isLoading } = useSWR<Meeting[]>('/api/meetings', fetcher);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleSelect = (meeting: Meeting) => {
    router.push(`/meetings/${meeting.id}`);
  };

  const handleCreate = async (data: Record<string, unknown>) => {
    setCreating(true);
    const res = await fetch('/api/meetings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      mutate('/api/meetings');
      setShowForm(false);
    }
    setCreating(false);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white">
        <h1 className="text-lg font-semibold text-gray-900">会议记录</h1>
        <span className="text-xs text-gray-500">
          {meetings?.length || 0} 次会议
        </span>
      </div>

      {showForm && (
        <MeetingForm
          onSubmit={handleCreate}
          onCancel={() => setShowForm(false)}
          loading={creating}
        />
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading ? (
          <div className="text-sm text-gray-500 text-center py-8">加载中...</div>
        ) : !meetings || meetings.length === 0 ? (
          <div className="text-sm text-gray-500 text-center py-8">
            暂无会议记录
          </div>
        ) : (
          meetings.map((meeting) => (
            <MeetingCard key={meeting.id} meeting={meeting} onSelect={handleSelect} />
          ))
        )}
      </div>

      {!showForm && (
        <div className="border-t border-gray-200 bg-white p-3">
          <button
            onClick={() => setShowForm(true)}
            className="w-full px-4 py-2.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
          >
            + 新会议
          </button>
        </div>
      )}
    </div>
  );
}
