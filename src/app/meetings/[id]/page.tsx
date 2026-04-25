'use client';

import useSWR, { mutate } from 'swr';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function MeetingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { data: meeting, isLoading } = useSWR(`/api/meetings/${id}`, fetcher);

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [transcript, setTranscript] = useState('');
  const [saving, setSaving] = useState(false);

  if (isLoading) {
    return <div className="flex items-center justify-center h-full text-gray-500">加载中...</div>;
  }

  if (!meeting) {
    return <div className="flex items-center justify-center h-full text-gray-500">会议不存在</div>;
  }

  const handleEdit = () => {
    setTitle(meeting.title);
    setSummary(meeting.summary);
    setTranscript(meeting.transcript);
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    await fetch(`/api/meetings/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, summary, transcript }),
    });
    mutate(`/api/meetings/${id}`);
    setEditing(false);
    setSaving(false);
  };

  const handleCreateDiscussion = async () => {
    const res = await fetch('/api/discussions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `【${meeting.title}】会议讨论`,
        content: meeting.transcript || meeting.summary,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      router.push(`/discussions/${data.discussion.id}`);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-200 bg-white">
        <button
          onClick={() => router.push('/meetings')}
          className="text-sm text-gray-500 hover:text-gray-700"
        >
          &larr; 返回
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-medium text-gray-900 truncate">
            {editing ? (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-2 py-0.5 border border-gray-300 rounded text-sm"
              />
            ) : (
              meeting.title
            )}
          </h2>
        </div>
        {!editing && (
          <button
            onClick={handleEdit}
            className="text-xs text-indigo-600 hover:text-indigo-700"
          >
            编辑
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div>
          <h3 className="text-xs font-medium text-gray-500 uppercase mb-1">会议时间</h3>
          <p className="text-sm text-gray-900">
            {new Date(meeting.date).toLocaleString('zh-CN')}
          </p>
        </div>

        {meeting.member && (
          <div>
            <h3 className="text-xs font-medium text-gray-500 uppercase mb-1">记录人</h3>
            <p className="text-sm text-gray-900">{meeting.member.name}</p>
          </div>
        )}

        <div>
          <h3 className="text-xs font-medium text-gray-500 uppercase mb-1">会议记录</h3>
          {editing ? (
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={8}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          ) : (
            <div className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 rounded-lg p-3 max-h-[40vh] overflow-y-auto">
              {meeting.transcript || '暂无记录'}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-xs font-medium text-gray-500 uppercase mb-1">会议总结</h3>
          {editing ? (
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          ) : (
            <div className="text-sm text-gray-800 whitespace-pre-wrap bg-gray-50 rounded-lg p-3 max-h-[40vh] overflow-y-auto">
              {meeting.summary || '暂无总结'}
            </div>
          )}
        </div>

        {editing && (
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              保存
            </button>
            <button
              onClick={() => setEditing(false)}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200"
            >
              取消
            </button>
          </div>
        )}
      </div>

      {!editing && (
        <div className="border-t border-gray-200 bg-white p-3">
          <button
            onClick={handleCreateDiscussion}
            className="w-full px-4 py-2.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
          >
            转为讨论话题
          </button>
        </div>
      )}
    </div>
  );
}
