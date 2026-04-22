export interface Member {
  id: string;
  name: string;
  avatar?: string;
  role: string;
  createdAt: string;
}

export interface Discussion {
  id: string;
  title: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  discussionId: string;
  memberId?: string;
  member?: Member;
  content: string;
  isFromAI: boolean;
  isSuggestion: boolean;
  parentMessageId?: string;
  createdAt: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  audioFile?: string;
  transcript: string;
  summary: string;
  memberId?: string;
  member?: Member;
  discussionId?: string;
  createdAt: string;
}

export interface KnowledgeEntry {
  id: string;
  type: string;
  sourceId: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
