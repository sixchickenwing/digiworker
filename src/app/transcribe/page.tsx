'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getAITriggerService, type ActivityLog, type TriggerMode } from '@/lib/ai-trigger-service';
import type { TriggerMatch } from '@/lib/keyword-trigger';

const WORKLET_PROCESSOR = `
class PCMRecorder extends AudioWorkletProcessor {
  process(inputs) {
    if (inputs[0] && inputs[0].length > 0) {
      const channel = inputs[0][0];
      const int16 = new Int16Array(channel.length);
      for (let i = 0; i < channel.length; i++) {
        const s = Math.max(-1, Math.min(1, channel[i]));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      this.port.postMessage({ pcm: int16.buffer }, [int16.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-recorder', PCMRecorder);
`;

interface TimelineEntry {
  id: string;
  type: 'transcript' | 'ai';
  /** Absolute timestamp when this entry was generated (ms from recording start) */
  timestamp: number;
  text: string;
  /** For transcript entries: FunASR sentence begin time (ms) */
  beginTime?: number;
}

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
}

function generateId() {
  return `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function TranscribePage() {
  const router = useRouter();
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [interimText, setInterimText] = useState('');
  const [interimBeginTime, setInterimBeginTime] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [duration, setDuration] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);

  // AI participation state
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiMode, setAiMode] = useState<TriggerMode>('smart');
  const [aiSpeakCount, setAiSpeakCount] = useState(0);
  const [aiInterval, setAiInterval] = useState(3);
  const [aiLogs, setAiLogs] = useState<ActivityLog[]>([]);
  const [aiSpeaking, setAiSpeaking] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunkAccumulator = useRef<number[]>([]);
  const CHUNK_SIZE = 3200;
  const triggerService = useRef(getAITriggerService());
  const timelineEndRef = useRef<HTMLDivElement | null>(null);

  const addLog = (msg: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  // Scroll to bottom on new entries
  useEffect(() => {
    timelineEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [timeline, interimText, aiSpeaking]);

  // AI trigger callbacks
  const handleTrigger = useCallback(async (matches: TriggerMatch[]) => {
    setAiSpeaking(true);
    // Get the current recording duration as the timestamp
    const currentMs = duration * 1000;
    const primaryType = matches[0]?.type || 'request';

    // Build recent transcript context from timeline
    const recentContext = timeline
      .filter(e => e.type === 'transcript')
      .slice(-10)
      .map(e => e.text)
      .join('');

    try {
      const res = await fetch('/api/ai/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: recentContext, triggerType: primaryType }),
      });
      const data = await res.json();
      if (data.response) {
        setTimeline(prev => [...prev, {
          id: generateId(),
          type: 'ai',
          timestamp: currentMs,
          text: data.response,
        }]);
      }
    } catch {
      // Skip on error
    }
    setAiSpeaking(false);
  }, [duration, timeline]);

  const handleAiLog = useCallback((log: ActivityLog) => {
    setAiLogs(prev => [log, ...prev].slice(0, 20));
  }, []);

  // Initialize trigger service
  useEffect(() => {
    triggerService.current.init({
      onTrigger: handleTrigger,
      onLog: handleAiLog,
    });
  }, [handleTrigger, handleAiLog]);

  // Start/stop AI participation
  const toggleAiParticipation = useCallback((enabled: boolean) => {
    setAiEnabled(enabled);
    if (enabled) {
      triggerService.current.resetForNewSession();
      triggerService.current.start(aiMode);
    } else {
      triggerService.current.stop();
      setAiLogs([]);
    }
  }, [aiMode]);

  const changeAiMode = useCallback((mode: TriggerMode) => {
    setAiMode(mode);
    triggerService.current.setMode(mode);
  }, []);

  // Update AI state periodically
  useEffect(() => {
    if (!aiEnabled) {
      setAiSpeakCount(0);
      setAiInterval(0);
      return;
    }
    const timer = setInterval(() => {
      const state = triggerService.current.getState();
      setAiSpeakCount(state.todaySpoke);
      setAiInterval(state.intervalMinutes);
    }, 5000);
    return () => clearInterval(timer);
  }, [aiEnabled]);

  // Feed transcript to trigger service when new final entries are added
  useEffect(() => {
    const lastEntry = timeline[timeline.length - 1];
    if (lastEntry?.type === 'transcript') {
      triggerService.current.addTranscript(lastEntry.text);
    }
  }, [timeline]);

  // Connect to WebSocket server
  const connect = () => {
    if (isConnected || isConnecting) return;
    setIsConnecting(true);
    setError('');
    addLog('连接 ws://localhost:3001');

    try {
      const ws = new WebSocket('ws://localhost:3001');
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setIsConnecting(false);
        addLog('连接成功');
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'result') {
            const entry: TimelineEntry = {
              id: generateId(),
              type: 'transcript',
              timestamp: data.beginTime ?? Date.now(),
              text: data.text,
              beginTime: data.beginTime ?? undefined,
            };
            if (data.isFinal) {
              setTimeline(prev => [...prev, entry]);
              setInterimText('');
              setInterimBeginTime(null);
            } else {
              setInterimText(data.text);
              setInterimBeginTime(data.beginTime ?? null);
            }
          } else if (data.type === 'error') {
            addLog('服务器错误: ' + data.message);
          }
        } catch {}
      };

      ws.onerror = () => {
        addLog('连接失败');
        setIsConnecting(false);
      };

      ws.onclose = (e) => {
        setIsConnected(false);
        setIsConnecting(false);
        addLog(`断开 (code: ${e.code})`);
        if (isRecording) stopRecording();
      };
    } catch (e) {
      addLog('异常: ' + (e as Error).message);
      setIsConnecting(false);
    }
  };

  const disconnect = () => {
    if (isRecording) stopRecording();
    if (wsRef.current) { wsRef.current.close(); wsRef.current = null; }
    setIsConnected(false);
    setIsConnecting(false);
  };

  const startRecording = async () => {
    if (!isConnected || !wsRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, sampleRate: 16000, echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const audioCtx = new AudioContext({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const blob = new Blob([WORKLET_PROCESSOR], { type: 'application/javascript' });
      const workletUrl = URL.createObjectURL(blob);
      await audioCtx.audioWorklet.addModule(workletUrl);
      URL.revokeObjectURL(workletUrl);

      const workletNode = new AudioWorkletNode(audioCtx, 'pcm-recorder');
      workletNode.port.onmessage = (e) => {
        const pcm = new Int16Array(e.data.pcm);
        chunkAccumulator.current.push(...Array.from(pcm));
        while (chunkAccumulator.current.length >= CHUNK_SIZE) {
          const chunk = chunkAccumulator.current.splice(0, CHUNK_SIZE);
          const blob = new Blob([new Int16Array(chunk)]);
          const reader = new FileReader();
          reader.onload = () => {
            const base64 = (reader.result as string).split(',')[1];
            wsRef.current?.send(JSON.stringify({ type: 'audio', data: base64 }));
          };
          reader.readAsDataURL(blob);
        }
      };
      source.connect(workletNode);
      workletNode.connect(audioCtx.destination);

      chunkAccumulator.current = [];
      setIsRecording(true);
      setDuration(0);
      setTimeline([]);
      setInterimText('');
      addLog('开始录音');

      // Start AI participation if enabled
      if (aiEnabled) {
        triggerService.current.resetForNewSession();
        triggerService.current.start(aiMode);
      }

      timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);

      const trackLevel = () => {
        if (!analyserRef.current) return;
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setAudioLevel(Math.min(avg / 128, 1));
        animFrameRef.current = requestAnimationFrame(trackLevel);
      };
      trackLevel();
    } catch (e) {
      setError('无法访问麦克风: ' + (e as Error).message);
    }
  };

  const stopRecording = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    if (audioCtxRef.current) { audioCtxRef.current.close(); audioCtxRef.current = null; }
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    chunkAccumulator.current = [];
    setIsRecording(false);
    setAudioLevel(0);
    triggerService.current.stop();
    addLog('停止录音');
  };

  const formatDuration = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  /** Build formatted transcript text for saving */
  const buildSaveTranscript = (): string => {
    const allEntries = [...timeline];
    // Add interim text as a pending entry
    if (interimText && interimBeginTime !== null) {
      allEntries.push({
        id: 'interim',
        type: 'transcript',
        timestamp: interimBeginTime,
        text: interimText,
        beginTime: interimBeginTime,
      });
    }
    // Sort by timestamp
    allEntries.sort((a, b) => a.timestamp - b.timestamp);

    return allEntries
      .map(e => {
        const timeStr = e.type === 'transcript' && e.beginTime !== undefined
          ? `[${formatTime(e.beginTime)}]`
          : e.type === 'ai'
            ? `[${formatTime(e.timestamp)}]`
            : '';
        const prefix = e.type === 'ai' ? '🟣 AI小智: ' : '';
        return `${timeStr} ${prefix}${e.text}`.trim();
      })
      .join('\n');
  };

  const handleSaveAsMeeting = async () => {
    const fullText = buildSaveTranscript();
    if (!fullText.trim()) return;
    const res = await fetch('/api/meetings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: `语音转写 ${new Date().toLocaleString('zh-CN')}`, date: new Date().toISOString(), transcript: fullText }),
    });
    if (res.ok) { const data = await res.json(); router.push(`/meetings/${data.id}`); }
  };

  const handleClear = () => { setTimeline([]); setInterimText(''); setError(''); setLogs([]); setAiLogs([]); };

  useEffect(() => {
    return () => { if (wsRef.current) wsRef.current.close(); stopRecording(); };
  }, []);

  return (
    <div className="flex flex-col h-full bg-zinc-50">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-200 bg-white">
        <button onClick={() => router.push('/')} className="text-sm text-gray-500 hover:text-gray-700">&larr; 返回</button>
        <h1 className="text-sm font-medium text-gray-900 flex-1">实时语音转写</h1>
        {isRecording && <span className="text-xs font-mono text-indigo-600">{formatDuration(duration)}</span>}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Connection */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h2 className="text-xs font-medium text-gray-500 uppercase mb-2">转写服务</h2>
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-green-500' : isConnecting ? 'bg-yellow-500' : 'bg-gray-300'}`} />
            <span className="text-sm text-gray-700">{isConnected ? '已连接' : isConnecting ? '连接中...' : '未连接'}</span>
          </div>
          {!isConnected && !isConnecting && (
            <button onClick={connect} className="mt-2 px-3 py-1.5 bg-indigo-600 text-white text-xs rounded-lg hover:bg-indigo-700">连接</button>
          )}
          {isConnected && (
            <button onClick={disconnect} className="mt-2 px-3 py-1.5 bg-gray-200 text-gray-700 text-xs rounded-lg hover:bg-gray-300">断开</button>
          )}
        </div>

        {/* Recording */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h2 className="text-xs font-medium text-gray-500 uppercase mb-3">录音</h2>
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-500">音量</span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className={`h-full transition-all duration-100 rounded-full ${isRecording ? audioLevel > 0.6 ? 'bg-red-500' : 'bg-green-500' : 'bg-gray-300'}`} style={{ width: `${audioLevel * 100}%` }} />
            </div>
          </div>
          <div className="flex gap-2">
            {isRecording ? (
              <button onClick={stopRecording} className="flex-1 px-4 py-3 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 flex items-center justify-center gap-2">
                <span className="w-3 h-3 bg-white rounded-sm" /> 停止录音
              </button>
            ) : (
              <button onClick={startRecording} disabled={!isConnected} className="flex-1 px-4 py-3 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <span className="w-3 h-3 bg-white rounded-full" /> 开始录音
              </button>
            )}
          </div>
        </div>

        {/* AI Participation */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-medium text-gray-500 uppercase">AI 主动参与</h2>
            <div className="flex items-center gap-2">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => toggleAiParticipation(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
              <span className="text-xs text-gray-500">{aiEnabled ? '开启' : '关闭'}</span>
            </div>
          </div>

          {aiEnabled && (
            <div className="space-y-3">
              <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
                <button onClick={() => changeAiMode('smart')} className={`flex-1 py-1 px-2 text-xs rounded-md transition-colors ${aiMode === 'smart' ? 'bg-white text-indigo-600 font-medium shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>智能判断</button>
                <button onClick={() => changeAiMode('keyword-only')} className={`flex-1 py-1 px-2 text-xs rounded-md transition-colors ${aiMode === 'keyword-only' ? 'bg-white text-indigo-600 font-medium shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>仅关键词</button>
              </div>
              <div className="flex gap-3 text-xs text-gray-500">
                <span>今日发言: {aiSpeakCount}/20</span>
                {aiMode === 'smart' && <span>轮询间隔: {aiInterval} 分钟</span>}
              </div>
              {aiSpeaking && (
                <div className="flex items-center gap-2 text-xs text-purple-600">
                  <span className="animate-pulse">●</span> 小智正在发言...
                </div>
              )}
              <div className="border-t border-gray-100 pt-2">
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {aiLogs.length === 0 && <span className="text-xs text-gray-400">暂无活动</span>}
                  {aiLogs.map((log, i) => (
                    <div key={i} className="text-xs font-mono">
                      <span className="text-gray-400">[{log.time}]</span>
                      <span className={
                        log.type === 'name-call' ? 'text-amber-600' :
                        log.type === 'keyword' ? 'text-orange-600' :
                        log.type === 'evaluate-yes' ? 'text-green-600' :
                        log.type === 'limit-reached' ? 'text-red-600' :
                        'text-gray-500'
                      }>{log.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Timeline Transcript */}
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-medium text-gray-500 uppercase">转写时间轴</h2>
            {(timeline.length > 0 || interimText) && (
              <button onClick={handleClear} className="text-xs text-gray-400 hover:text-gray-600">清空</button>
            )}
          </div>
          <div className="min-h-[100px] max-h-[40vh] overflow-y-auto bg-gray-50 rounded-lg p-3 text-sm space-y-1.5">
            {timeline.length === 0 && !interimText && <span className="text-gray-400">等待语音输入...</span>}
            {timeline.map((entry) => (
              <div key={entry.id} className={`flex gap-2 ${entry.type === 'ai' ? 'pl-2' : ''}`}>
                {entry.type === 'transcript' && entry.beginTime !== undefined && (
                  <span className="text-xs font-mono text-gray-400 shrink-0 w-10 text-right">{formatTime(entry.beginTime)}</span>
                )}
                {entry.type === 'ai' && (
                  <span className="text-xs font-mono text-purple-400 shrink-0 w-10 text-right">{formatTime(entry.timestamp)}</span>
                )}
                <span className={
                  entry.type === 'ai'
                    ? 'text-purple-700 bg-purple-100 px-2 py-0.5 rounded font-medium'
                    : 'text-gray-800'
                }>
                  {entry.type === 'ai' && <span className="text-purple-500 mr-1">AI:</span>}
                  {entry.text}
                </span>
              </div>
            ))}
            {interimText && (
              <div className="flex gap-2">
                {interimBeginTime !== null && (
                  <span className="text-xs font-mono text-gray-400 shrink-0 w-10 text-right">{formatTime(interimBeginTime)}</span>
                )}
                <span className="text-indigo-500 italic">{interimText}</span>
              </div>
            )}
            <div ref={timelineEndRef} />
          </div>
        </div>

        {/* Actions */}
        {(timeline.length > 0 || interimText) && (
          <div className="flex gap-2">
            <button onClick={handleSaveAsMeeting} className="flex-1 px-4 py-2.5 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700">保存为会议记录</button>
            <button onClick={() => navigator.clipboard.writeText(buildSaveTranscript())} className="px-4 py-2.5 bg-gray-200 text-gray-700 text-sm rounded-lg hover:bg-gray-300">复制</button>
          </div>
        )}

        {/* Debug Logs */}
        <div className="bg-black rounded-xl border border-gray-700 p-4">
          <h2 className="text-xs font-medium text-gray-400 uppercase mb-2">调试日志</h2>
          <div className="font-mono text-xs text-green-400 space-y-1 max-h-32 overflow-y-auto">
            {logs.length === 0 && <span className="text-gray-600">暂无</span>}
            {logs.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
}
