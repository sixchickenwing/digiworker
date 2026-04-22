import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);

const nextApp = next({ dev });
const handle = nextApp.getRequestHandler();

const FUNASR_API_KEY = process.env.FUNASR_API_KEY || '';

nextApp.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ server, path: '/api/ws/transcribe' });

  wss.on('connection', (ws) => {
    console.log('[WS] Client connected');

    let funASR: WebSocket | null = null;
    let taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let taskStarted = false;
    let audioQueue: Buffer[] = [];

    // Connect to DashScope Paraformer Realtime ASR
    const connectFunASR = () => {
      if (!FUNASR_API_KEY || FUNASR_API_KEY.includes('your-')) {
        ws.send(JSON.stringify({
          type: 'error',
          message: 'FunASR API key not configured. Set FUNASR_API_KEY in .env.local',
        }));
        return;
      }

      const funASRUrl = 'wss://dashscope.aliyuncs.com/api-ws/v1/inference/';
      funASR = new WebSocket(funASRUrl, {
        headers: {
          'Authorization': `Bearer ${FUNASR_API_KEY}`,
        },
      });

      funASR.on('open', () => {
        console.log('[FunASR] Connected');

        funASR!.send(JSON.stringify({
          header: {
            action: 'run-task',
            task_id: taskId,
            streaming: 'duplex',
          },
          payload: {
            task_group: 'audio',
            task: 'asr',
            function: 'recognition',
            model: 'paraformer-realtime-v2',
            parameters: {
              format: 'opus',
              sample_rate: 16000,
              enable_intermediate_result: true,
              enable_punctuation: true,
              enable_inverse_text_normalization: true,
            },
            input: {},
            output: {},
          },
        }));
      });

      funASR.on('message', (data, isBinary) => {
        // Text frames contain JSON responses from DashScope
        const str = typeof data === 'string' ? data : data.toString();

        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(str);
        } catch {
          return;
        }

        console.log('[FunASR] Received:', JSON.stringify(msg).slice(0, 300));

        const header = msg.header as Record<string, string> | undefined;
        const payload = msg.payload as Record<string, unknown> | undefined;
        const output = payload?.output as Record<string, string> | undefined;

        if (header?.event === 'task-started') {
          console.log('[FunASR] Task started, ready for audio');
          taskStarted = true;
          // Send queued audio chunks
          for (const chunk of audioQueue) {
            funASR!.send(chunk, { binary: true });
          }
          audioQueue = [];
          return;
        }

        if (output?.text) {
          const isFinal = header?.event === 'sentence-end' || header?.event === 'result-done' || header?.event === 'task-finished';
          ws.send(JSON.stringify({
            type: 'result',
            text: output.text,
            isFinal,
          }));
        }

        if (header?.event === 'task-finished' || header?.event === 'result-done') {
          console.log('[FunASR] Task done');
        }

        if (header?.event === 'task-failed' || header?.event === 'result-failed') {
          const errorMessage = output?.error_message || 'Unknown error';
          console.error('[FunASR] Task failed:', errorMessage);
          ws.send(JSON.stringify({
            type: 'error',
            message: `FunASR error: ${errorMessage}`,
          }));
        }
      });

      funASR.on('error', (err) => {
        console.error('[FunASR] Error:', err.message);
        ws.send(JSON.stringify({
          type: 'error',
          message: `FunASR connection error: ${err.message}`,
        }));
      });

      funASR.on('close', () => {
        console.log('[FunASR] Disconnected');
        funASR = null;
      });
    };

    connectFunASR();

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = typeof data === 'string' ? JSON.parse(data) : JSON.parse(data.toString());
      } catch {
        return;
      }

      if (msg.type === 'audio' && funASR?.readyState === WebSocket.OPEN) {
        // Decode base64 audio and send as binary frame
        const audioBuffer = Buffer.from(msg.data as string, 'base64');

        if (!taskStarted) {
          // Queue audio until task-started
          audioQueue.push(audioBuffer);
        } else {
          funASR.send(audioBuffer, { binary: true });
        }
      }
    });

    ws.on('close', (code, reason) => {
      console.log(`[WS] Client disconnected, code: ${code}, reason: ${reason.toString() || '(none)'}`);
      if (funASR?.readyState === WebSocket.OPEN) {
        funASR.send(JSON.stringify({
          header: {
            action: 'finish-task',
            task_id: taskId,
            streaming: 'duplex',
          },
          payload: {
            input: {},
          },
        }));
        setTimeout(() => {
          if (funASR?.readyState === WebSocket.OPEN) {
            funASR.close();
          }
        }, 2000);
      }
    });
  });

  server.listen(port, () => {
    console.log(`> Server running on http://localhost:${port}`);
    console.log(`> WebSocket endpoint: ws://localhost:${port}/api/ws/transcribe`);
  });
});
