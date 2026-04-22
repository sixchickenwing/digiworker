'use client';

import { useRouter } from 'next/navigation';

const features = [
  {
    href: '/discussions',
    icon: '💬',
    title: '讨论',
    desc: '查看和创建讨论话题，AI 智能参与讨论',
    color: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  },
  {
    href: '/meetings',
    icon: '📋',
    title: '会议记录',
    desc: '管理会议录音、转写文本和会议总结',
    color: 'bg-purple-50 border-purple-200 hover:bg-purple-100',
  },
  {
    href: '/transcribe',
    icon: '🎙️',
    title: '语音转写',
    desc: '实时语音录制并转写为文字',
    color: 'bg-green-50 border-green-200 hover:bg-green-100',
  },
];

export default function Home() {
  const router = useRouter();

  return (
    <div className="flex flex-col h-full bg-zinc-50">
      <header className="bg-white border-b border-gray-200 px-4 py-4">
        <h1 className="text-xl font-bold text-gray-900">AI Team Member</h1>
        <p className="text-sm text-gray-500 mt-0.5">培训小组智能协作平台</p>
      </header>

      <main className="flex-1 p-4 space-y-3">
        {features.map((feature) => (
          <button
            key={feature.href}
            onClick={() => router.push(feature.href)}
            className={`w-full text-left p-4 border rounded-xl transition-colors ${feature.color}`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">{feature.icon}</span>
              <div>
                <h2 className="text-sm font-semibold text-gray-900">{feature.title}</h2>
                <p className="text-xs text-gray-600 mt-0.5">{feature.desc}</p>
              </div>
            </div>
          </button>
        ))}
      </main>

      <footer className="p-4 text-center text-xs text-gray-400">
        v0.1.0
      </footer>
    </div>
  );
}
