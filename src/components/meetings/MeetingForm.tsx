'use client';

import { useState } from 'react';

interface MeetingFormProps {
  onSubmit: (data: Record<string, unknown>) => void;
  onCancel: () => void;
  loading?: boolean;
}

export default function MeetingForm({ onSubmit, onCancel, loading }: MeetingFormProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [transcript, setTranscript] = useState('');
  const [summary, setSummary] = useState('');

  const handleSubmit = () => {
    if (!title.trim()) return;
    onSubmit({
      title: title.trim(),
      date: date || new Date().toISOString(),
      transcript: transcript.trim(),
      summary: summary.trim(),
    });
  };

  return (
    <div className="p-4 border-b border-gray-200 bg-white">
      <h2 className="text-sm font-medium text-gray-900 mb-3">新建会议记录</h2>
      <input
        type="text"
        placeholder="会议标题"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <input
        type="datetime-local"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <textarea
        placeholder="会议记录内容..."
        value={transcript}
        onChange={(e) => setTranscript(e.target.value)}
        rows={4}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none mb-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <textarea
        placeholder="会议总结（可选）"
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        rows={2}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none mb-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
      <div className="flex gap-2">
        <button
          onClick={handleSubmit}
          disabled={loading || !title.trim()}
          className="flex-1 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50"
        >
          创建
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200"
        >
          取消
        </button>
      </div>
    </div>
  );
}
