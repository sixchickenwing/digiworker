interface SuggestionCardProps {
  content: string;
  onAccept?: () => void;
  onDismiss?: () => void;
}

export default function SuggestionCard({
  content,
  onAccept,
  onDismiss,
}: SuggestionCardProps) {
  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3">
      <div className="flex items-center gap-1 mb-2">
        <span className="text-sm">AI 主动建议</span>
      </div>
      <p className="text-sm text-gray-700 whitespace-pre-wrap">{content}</p>
      <div className="flex gap-2 mt-3">
        <button
          onClick={onAccept}
          className="text-xs px-3 py-1 bg-yellow-200 text-yellow-800 rounded-md hover:bg-yellow-300"
        >
          采纳
        </button>
        <button
          onClick={onDismiss}
          className="text-xs px-3 py-1 text-gray-500 hover:bg-yellow-100 rounded-md"
        >
          忽略
        </button>
      </div>
    </div>
  );
}
