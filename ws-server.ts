import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const PORT = parseInt(process.env.WS_PORT || '3001', 10);
const FUNASR_API_KEY = process.env.FUNASR_API_KEY || '';

const server = createServer();
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');

  let funASR: WebSocket | null = null;
  let taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let taskStarted = false;
  let audioQueue: Buffer[] = [];

  const connectFunASR = () => {
    if (!FUNASR_API_KEY || FUNASR_API_KEY.includes('your-')) {
      ws.send(JSON.stringify({
        type: 'error',
        message: 'FunASR API key not configured',
      }));
      return;
    }

    const funASRUrl = 'wss://dashscope.aliyuncs.com/api-ws/v1/inference/';
    funASR = new WebSocket(funASRUrl, {
      headers: { 'Authorization': `Bearer ${FUNASR_API_KEY}` },
    });

    funASR.on('open', () => {
      console.log('[FunASR] Connected');
      funASR!.send(JSON.stringify({
        header: { action: 'run-task', task_id: taskId, streaming: 'duplex' },
        payload: {
          task_group: 'audio', task: 'asr', function: 'recognition',
          model: 'paraformer-realtime-v2',
          parameters: {
            format: 'pcm', sample_rate: 16000,
            enable_intermediate_result: true,
            enable_punctuation: true,
            enable_inverse_text_normalization: true,
          },
          input: {}, output: {},
        },
      }));
    });

    funASR.on('message', (data, isBinary) => {
      const str = typeof data === 'string' ? data : data.toString();
      let msg: Record<string, unknown>;
      try { msg = JSON.parse(str); } catch { return; }

      console.log('[FunASR]', JSON.stringify(msg).slice(0, 300));

      const header = msg.header as Record<string, string> | undefined;
      const payload = msg.payload as Record<string, unknown> | undefined;
      const output = payload?.output as Record<string, unknown> | undefined;
      const sentence = output?.sentence as Record<string, unknown> | undefined;

      if (header?.event === 'task-started') {
        console.log('[FunASR] Task started, ready for audio');
        taskStarted = true;
        for (const chunk of audioQueue) {
          funASR!.send(chunk, { binary: true });
        }
        audioQueue = [];
        return;
      }

      // Extract text from result-generated messages
      if (header?.event === 'result-generated' && sentence) {
        const text = (sentence.text as string) || '';
        const isFinal = sentence.sentence_end === true;
        if (text) {
          ws.send(JSON.stringify({
            type: 'result',
            text,
            isFinal,
            beginTime: sentence.begin_time as number | null,
            endTime: sentence.end_time as number | null,
          }));
        }
      }

      if (header?.event === 'task-failed' || header?.event === 'result-failed') {
        const errorMessage = header?.error_message || output?.error_message || header?.error_code || 'Unknown error';
        console.error('[FunASR] Failed:', errorMessage);
        ws.send(JSON.stringify({ type: 'error', message: `FunASR: ${errorMessage}` }));
      }
    });

    funASR.on('error', (err) => {
      console.error('[FunASR] Error:', err.message);
      ws.send(JSON.stringify({ type: 'error', message: `FunASR error: ${err.message}` }));
    });

    funASR.on('close', () => {
      console.log('[FunASR] Disconnected');
      funASR = null;
    });
  };

  connectFunASR();

  ws.on('message', (data) => {
    let msg: Record<string, unknown>;
    try { msg = typeof data === 'string' ? JSON.parse(data) : JSON.parse(data.toString()); } catch { return; }

    if (msg.type === 'audio' && funASR?.readyState === WebSocket.OPEN) {
      const audioBuffer = Buffer.from(msg.data as string, 'base64');
      if (!taskStarted) {
        audioQueue.push(audioBuffer);
      } else {
        funASR.send(audioBuffer, { binary: true });
      }
    }
  });

  ws.on('close', (code, reason) => {
    console.log(`[WS] Client disconnected, code: ${code}`);
    if (funASR?.readyState === WebSocket.OPEN) {
      funASR.send(JSON.stringify({
        header: { action: 'finish-task', task_id: taskId, streaming: 'duplex' },
        payload: { input: {} },
      }));
      setTimeout(() => { if (funASR?.readyState === WebSocket.OPEN) funASR.close(); }, 2000);
    }
  });
});

server.listen(PORT, () => {
  console.log(`WebSocket server running on ws://localhost:${PORT}`);
});
