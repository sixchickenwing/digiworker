import { detectTriggers, hasTrigger, TriggerType, type TriggerMatch } from './keyword-trigger';

export type TriggerMode = 'smart' | 'keyword-only';

export interface ActivityLog {
  time: string;
  message: string;
  type: 'keyword' | 'evaluate-yes' | 'evaluate-no' | 'name-call' | 'limit-reached';
}

export interface TriggerState {
  enabled: boolean;
  mode: TriggerMode;
  speakCount: number;
  intervalMinutes: number;
  todaySpoke: number;
}

const MAX_DAILY_SPEAKS = 20;
const BASE_INTERVAL = 3; // minutes
const BACKOFF_INTERVALS = [3, 6, 12]; // minutes

type Callback = (matches: TriggerMatch[]) => void;
type LogCallback = (log: ActivityLog) => void;

export class AITriggerService {
  private enabled = false;
  private mode: TriggerMode = 'smart';
  private transcriptBuffer = '';
  private evaluateTimer: ReturnType<typeof setInterval> | null = null;
  private consecutiveNo = 0;
  private todaySpoke = 0;
  private onTrigger?: Callback;
  private onLog?: LogCallback;
  private todayDate: string;

  constructor() {
    this.todayDate = new Date().toDateString();
  }

  init(options: { onTrigger: Callback; onLog: LogCallback }) {
    this.onTrigger = options.onTrigger;
    this.onLog = options.onLog;
  }

  start(mode: TriggerMode = 'smart') {
    if (this.enabled) return;
    this.enabled = true;
    this.mode = mode;
    this.todaySpoke = 0;
    this.consecutiveNo = 0;

    this.addLog({ time: new Date().toLocaleTimeString('zh-CN'), message: 'AI 主动参与已开启', type: 'evaluate-no' });
    this.startEvaluateTimer();
  }

  stop() {
    this.enabled = false;
    if (this.evaluateTimer) {
      clearInterval(this.evaluateTimer);
      this.evaluateTimer = null;
    }
    this.transcriptBuffer = '';
    this.addLog({ time: new Date().toLocaleTimeString('zh-CN'), message: 'AI 主动参与已关闭', type: 'evaluate-no' });
  }

  setMode(mode: TriggerMode) {
    this.mode = mode;
  }

  addTranscript(text: string) {
    if (!this.enabled) return;
    this.transcriptBuffer += text;

    // Check for keyword/name triggers immediately
    const matches = detectTriggers(text);
    if (matches.length > 0) {
      this.handleKeywordTrigger(matches);
    }
  }

  getDailySpeakCount(): number {
    return this.todaySpoke;
  }

  getCurrentInterval(): number {
    if (!this.enabled) return 0;
    const idx = Math.min(this.consecutiveNo, BACKOFF_INTERVALS.length - 1);
    return BACKOFF_INTERVALS[idx];
  }

  getState(): TriggerState {
    return {
      enabled: this.enabled,
      mode: this.mode,
      speakCount: this.todaySpoke,
      intervalMinutes: this.getCurrentInterval(),
      todaySpoke: this.todaySpoke,
    };
  }

  // Reset for a new recording session
  resetForNewSession() {
    this.todaySpoke = 0;
    this.consecutiveNo = 0;
  }

  // ---- Private methods ----

  private startEvaluateTimer() {
    if (this.evaluateTimer) clearInterval(this.evaluateTimer);

    const intervalMs = this.getCurrentInterval() * 60 * 1000;
    this.evaluateTimer = setInterval(() => {
      this.runEvaluate();
    }, intervalMs);
  }

  private async runEvaluate() {
    if (!this.enabled || this.mode !== 'smart') return;
    if (this.todaySpoke >= MAX_DAILY_SPEAKS) {
      this.addLog({
        time: new Date().toLocaleTimeString('zh-CN'),
        message: `今日发言已达上限 (${MAX_DAILY_SPEAKS})`,
        type: 'limit-reached',
      });
      return;
    }

    const text = this.transcriptBuffer.trim();
    if (!text) {
      this.consecutiveNo = 0; // reset backoff for silence
      this.startEvaluateTimer(); // restart with new interval
      return;
    }

    try {
      const res = await fetch('/api/ai/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text }),
      });
      const data = await res.json();

      if (data.needSpeak) {
        this.consecutiveNo = 0;
        this.todaySpoke++;
        this.addLog({
          time: new Date().toLocaleTimeString('zh-CN'),
          message: '智能判断 → 需要发言',
          type: 'evaluate-yes',
        });
        // Trigger the component to call /api/ai/chat
        if (this.onTrigger) {
          this.onTrigger([{ type: TriggerType.REQUEST, keyword: '智能判断' }]);
        }
      } else {
        this.consecutiveNo++;
        this.addLog({
          time: new Date().toLocaleTimeString('zh-CN'),
          message: '智能判断 → 无需回复',
          type: 'evaluate-no',
        });
      }

      // Restart timer with potentially new interval
      this.startEvaluateTimer();
    } catch {
      this.addLog({
        time: new Date().toLocaleTimeString('zh-CN'),
        message: '智能判断失败，下次重试',
        type: 'evaluate-no',
      });
      this.startEvaluateTimer();
    }

    // Clear buffer for next round
    this.transcriptBuffer = '';
  }

  private handleKeywordTrigger(matches: TriggerMatch[]) {
    if (this.todaySpoke >= MAX_DAILY_SPEAKS) {
      this.addLog({
        time: new Date().toLocaleTimeString('zh-CN'),
        message: `今日发言已达上限 (${MAX_DAILY_SPEAKS})`,
        type: 'limit-reached',
      });
      return;
    }

    const isNameCall = matches.some(m => m.type === 'name');
    this.consecutiveNo = 0;
    this.todaySpoke++;

    const kw = matches.map(m => m.keyword).join(', ');
    this.addLog({
      time: new Date().toLocaleTimeString('zh-CN'),
      message: isNameCall
        ? `小智被呼唤 → 立即回复`
        : `关键词触发 → "${kw}"`,
      type: isNameCall ? 'name-call' : 'keyword',
    });

    if (this.onTrigger) {
      this.onTrigger(matches);
    }
  }

  private addLog(log: ActivityLog) {
    if (this.onLog) {
      this.onLog(log);
    }
  }
}

// Singleton instance
let instance: AITriggerService | null = null;

export function getAITriggerService(): AITriggerService {
  if (!instance) {
    instance = new AITriggerService();
  }
  return instance;
}
