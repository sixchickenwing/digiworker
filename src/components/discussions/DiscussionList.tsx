'use client';

import useSWR from 'swr';
import { Discussion } from '@/types';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface DiscussionListProps {
  selectedId?: string;
  onSelect: (discussion: Discussion) => void;
}

export default function DiscussionList({ selectedId, onSelect }: DiscussionListProps) {
  const { data: discussions, isLoading } = useSWR<Discussion[]>('/api/discussions', fetcher, {
    refreshInterval: 3000,
  });

  if (isLoading) {
    return <div className="p-4 text-sm text-gray-500">加载中...</div>;
  }

  if (!discussions || discussions.length === 0) {
    return (
      <div className="p-4 text-sm text-gray-500 text-center">
        暂无讨论，点击 + 创建新话题
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-100">
      {discussions.map((d) => (
        <button
          key={d.id}
          onClick={() => onSelect(d)}
          className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
            selectedId === d.id ? 'bg-indigo-50 border-r-2 border-indigo-600' : ''
          }`}
        >
          <h3 className="text-sm font-medium text-gray-900 truncate">{d.title}</h3>
          <div className="flex items-center gap-2 mt-1">
            {d.tags.slice(0, 2).map((tag) => (
              <span key={tag} className="text-xs text-indigo-600">#{tag}</span>
            ))}
            {d.tags.length > 2 && (
              <span className="text-xs text-gray-400">+{d.tags.length - 2}</span>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
