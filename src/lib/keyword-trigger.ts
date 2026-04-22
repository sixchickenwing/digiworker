export enum TriggerType {
  /** 被直接点名，如 "小智" */
  NAME = 'name',
  /** 求援类：明确表示需要帮助 */
  REQUEST = 'request',
  /** 场景类：进入特定工作模式 */
  SCENE = 'scene',
}

export interface TriggerMatch {
  type: TriggerType;
  keyword: string;
}

const KEYWORDS: Record<TriggerType, string[]> = {
  [TriggerType.NAME]: [
    '小智', 'xiao智', 'ai助手',
  ],
  [TriggerType.REQUEST]: [
    '有什么建议', '你觉得呢', '怎么看', '怎么办', '帮我想想',
    '有什么想法', '给点建议', '你怎么看', '帮帮我',
    'advice', 'suggestion', 'what do you think', 'how about',
    '有什么看法', '给点意见', '帮忙想想',
  ],
  [TriggerType.SCENE]: [
    '方案评审', '预算讨论', '进度汇报', '里程碑', '头脑风暴',
    '报告命名', '起名', '名称', '可行性', '优先级', '时间线',
    '分工', '交付物', '资源分配', '风险评估',
    'plan review', 'budget', 'milestone', 'brainstorm',
    'report naming', 'deadline', 'timeline', 'risk assessment',
  ],
};

const TYPE_RESPONSE_TEMPLATES: Record<TriggerType, string> = {
  [TriggerType.NAME]: '你叫我？有什么能帮忙的',
  [TriggerType.REQUEST]: '我来给点参考建议',
  [TriggerType.SCENE]: '这个话题我来参与一下',
};

export function detectTriggers(content: string): TriggerMatch[] {
  const lower = content.toLowerCase();
  const matches: TriggerMatch[] = [];
  const seen = new Set<string>();

  for (const [type, keywords] of Object.entries(KEYWORDS)) {
    for (const kw of keywords) {
      if (lower.includes(kw.toLowerCase()) && !seen.has(kw)) {
        seen.add(kw);
        matches.push({ type: type as TriggerType, keyword: kw });
      }
    }
  }

  return matches;
}

export function hasTrigger(content: string): boolean {
  return detectTriggers(content).length > 0;
}

export function getTriggerTypeDescription(type: TriggerType): string {
  return TYPE_RESPONSE_TEMPLATES[type] || '';
}
