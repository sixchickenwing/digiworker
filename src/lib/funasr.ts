const FUNASR_API_KEY = process.env.FUNASR_API_KEY || '';
const FUNASR_WS_URL = process.env.FUNASR_WS_URL || 'wss://dashscope.aliyuncs.com/api-ws/v1/inference/';

export interface FunASRResult {
  text: string;
  isFinal: boolean;
}

export async function createFunASRConnection(
  onResult: (result: FunASRResult) => void,
  onError: (error: string) => void
): Promise<{ ws: WebSocket; sendAudio: (base64: string) => void; close: () => void }> {
  if (!FUNASR_API_KEY || FUNASR_API_KEY.includes('your-')) {
    throw new Error('FunASR API key not configured');
  }

  const ws = new WebSocket(FUNASR_WS_URL);

  ws.onopen = () => {
    // Send run-task command
    ws.send(JSON.stringify({
      header: {
        action: 'run-task',
        task_id: crypto.randomUUID(),
      },
      payload: {
        task_group: 'audio',
        task: 'asr',
        function: 'recognition',
        model: 'paraformer-realtime-8k-v2',
        parameters: {
          format: 'pcm',
          sample_rate: 16000,
          enable_intermediate_result: true,
          enable_punctuation: true,
          enable_inverse_text_normalization: true,
        },
      },
      context: {
        authorization: {
          token: FUNASR_API_KEY,
        },
      },
    }));
  };

  ws.onmessage = (event) => {
    const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;

    if (data.header?.action === 'task-done' || data.header?.action === 'result-generated-task-done') {
      // Transcription complete
      onResult({ text: '', isFinal: true });
      return;
    }

    if (data.payload?.output?.text) {
      const text = data.payload.output.text;
      const isFinal = data.header?.action === 'task-done';
      onResult({ text, isFinal });
    }
  };

  ws.onerror = () => {
    onError('FunASR connection error');
  };

  ws.onclose = (event) => {
    if (event.code !== 1000) {
      onError(`FunASR disconnected: ${event.code} ${event.reason}`);
    }
  };

  return {
    ws,
    sendAudio: (base64: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          header: {
            action: 'continue-task',
            task_id: crypto.randomUUID(),
          },
          payload: {
            input: {
              data: base64,
            },
          },
        }));
      }
    },
    close: () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          header: {
            action: 'finish-task',
            task_id: crypto.randomUUID(),
          },
        }));
        ws.close();
      }
    },
  };
}
