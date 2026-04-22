import { NextRequest, NextResponse } from 'next/server';
import { chatCompletion } from '@/lib/minimax';

const SYSTEM_PROMPT = `你是培训小组的AI团队成员"小智"，正在旁听一场实时会议。
你刚刚决定主动发言，因为检测到当前讨论的话题需要你的参与。

规则：
- 用中文回复，语气像一个同事自然地加入对话
- 根据触发类型调整语气：
  - 被点名时：以回应式开头（"你叫我？"）
  - 被求助时：以建议式开头（"我觉得可以这样..."）
  - 场景触发时：以专业视角开头（"这个话题我来参与一下"）
  - 智能判断时：以自然加入式开头（"关于刚才说的..."）
- 回复控制在 3-5 句话以内，简洁有力
- 不要说"作为AI"之类的话，像一个真实同事那样说话`;

export async function POST(req: NextRequest) {
  if (!process.env.MINIMAX_API_KEY || process.env.MINIMAX_API_KEY.includes('your-')) {
    return NextResponse.json({ error: 'AI service not configured' }, { status: 503 });
  }

  try {
    const body = await req.json();
    const { transcript, triggerType } = body;

    if (!transcript) {
      return NextResponse.json({ error: 'Transcript is required' }, { status: 400 });
    }

    const typeContext = triggerType === 'name'
      ? '有人直接叫了你的名字'
      : triggerType === 'request'
        ? '有人明确请求建议或帮助'
        : triggerType === 'scene'
          ? '讨论进入了需要专业意见的场景'
          : '你判断当前话题值得参与';

    const response = await chatCompletion([
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `触发原因：${typeContext}\n最近的会议转写：\n${transcript}\n\n请主动发言：` },
    ]);

    // Strip model thinking tags
    let cleaned = response;
    const thinkEnd = response.indexOf('</think>');
    if (thinkEnd >= 0) {
      cleaned = response.slice(thinkEnd + '</think>'.length).trim();
    } else {
      const slashEnd = response.indexOf('<\/think>');
      if (slashEnd >= 0) {
        cleaned = response.slice(slashEnd + '<\/think>'.length).trim();
      }
    }

    return NextResponse.json({ response: cleaned || response });
  } catch (err) {
    console.error('[AI Speak] Error:', err);
    return NextResponse.json({ error: 'Speak generation failed' }, { status: 500 });
  }
}
