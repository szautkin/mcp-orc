import { Sparkles } from 'lucide-react';

export function Header() {
  return (
    <header className="bg-brand-indigo-dark text-white h-14 flex items-center px-6 shadow-md justify-between">
      <div className="flex items-center gap-3">
        <Sparkles className="h-6 w-6 text-brand-violet" />
        <div>
          <h1 className="text-lg font-semibold tracking-tight leading-tight">Star-AI</h1>
          <p className="text-[10px] text-gray-300 leading-none">MCP Deployment Orchestrator</p>
        </div>
      </div>
    </header>
  );
}
