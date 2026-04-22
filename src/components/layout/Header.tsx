export default function Header() {
  return (
    <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className="text-xl">AI</span>
        <h1 className="text-lg font-semibold text-gray-900">AI Team Member</h1>
      </div>
      <p className="text-sm text-gray-500 hidden sm:block">培训小组智能协作平台</p>
    </header>
  );
}
