import React from 'react';

export type AppView = 'home' | 'report' | 'saved';

interface TopBarProps {
  activeView: AppView;
  isSignedIn: boolean;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onPrimaryAction: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  isSignedIn,
  onNavigate,
  onPrimaryAction,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home', 'top');
          }}
          className="font-display text-xl font-bold tracking-tight text-[#0B1220] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B1220]"
        >
          BillLeak
        </a>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
          <a
            href="#audit-tool"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'audit-tool');
            }}
            className={`whitespace-nowrap shrink-0 hover:text-[#0B1220] hover:underline underline-offset-4 transition-colors ${
              activeView === 'home' ? 'text-[#0B1220]' : ''
            }`}
          >
            Audit Tool
          </a>
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'how-it-works');
            }}
            className="whitespace-nowrap shrink-0 hover:text-[#0B1220] hover:underline underline-offset-4 transition-colors"
          >
            How It Works
          </a>
          <a
            href="#pricing"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home', 'pricing');
            }}
            className="whitespace-nowrap shrink-0 hover:text-[#0B1220] hover:underline underline-offset-4 transition-colors"
          >
            Pricing
          </a>
          <a
            href="#saved-reports"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('saved');
            }}
            className={`whitespace-nowrap shrink-0 hover:text-[#0B1220] hover:underline underline-offset-4 transition-colors ${
              activeView === 'saved' ? 'text-[#0B1220] underline' : ''
            }`}
          >
            Saved Reports
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B1220] rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1220]"
          >
            {isSignedIn ? 'Buy Credits' : 'Sign In'}
          </button>
        </div>
      </div>
    </header>
  );
};
