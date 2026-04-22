export const KEY_TOPICS = [
  '报告命名', '方案评审', '预算讨论', '进度汇报',
  '风险评估', '资源分配', '里程碑', '交付物',
  'report naming', 'plan evaluation', 'budget review',
  '如何改进', '有什么建议', '你觉得呢', '怎么看',
  '可行性', '优先级', '时间线', '分工',
  '头脑风暴', '创意', '起名', '名称',
];

export function detectTopic(content: string): string[] {
  const lower = content.toLowerCase();
  return KEY_TOPICS.filter((topic) =>
    lower.includes(topic.toLowerCase())
  );
}
