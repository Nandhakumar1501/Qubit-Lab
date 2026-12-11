import React from 'react';

export type ScreenId = 'lab' | 'compare' | 'challenges' | 'saved';

export interface HeaderProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  availableScreens?: ScreenId[];
  onOpenAppearance: () => void;
  onShare?: () => void;
  appearanceButtonRef?: React.RefObject<HTMLButtonElement>;
}

const NAV_ITEMS: Array<{ id: ScreenId; label: string }> = [
  { id: 'lab', label: 'Lab' },
  { id: 'compare', label: 'Compare' },
  { id: 'challenges', label: 'Challenges' },
  { id: 'saved', label: 'Saved' },
];

export const Header: React.FC<HeaderProps> = ({
  activeScreen,
  onSelectScreen,
  availableScreens = ['lab', 'compare', 'challenges', 'saved'],
  onOpenAppearance,
  onShare,
  appearanceButtonRef,
}) => {
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand-group">
          <svg
            className="brand-mark"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            {/* Outer quantum state sphere */}
            <circle
              cx="16"
              cy="16"
              r="12.5"
              fill="currentColor"
              fillOpacity="0.1"
              stroke="currentColor"
              strokeWidth="1.9"
            />
            {/* Tilted equatorial superposition ring */}
            <ellipse
              cx="16"
              cy="16"
              rx="12.2"
              ry="4.4"
              transform="rotate(-14 16 16)"
              stroke="currentColor"
              strokeOpacity="0.65"
              strokeWidth="1.4"
            />
            {/* Meridional arc */}
            <ellipse
              cx="16"
              cy="16"
              rx="4.6"
              ry="12.2"
              stroke="currentColor"
              strokeOpacity="0.32"
              strokeWidth="1.15"
              strokeDasharray="2.5 2.5"
            />
            {/* North & South basis pole markers */}
            <circle cx="16" cy="3.8" r="1.5" fill="currentColor" />
            <circle cx="16" cy="28.2" r="1.3" fill="currentColor" fillOpacity="0.6" />
            {/* State vector arrow & tip node */}
            <circle cx="16" cy="16" r="1.6" fill="currentColor" />
            <line
              x1="16"
              y1="16"
              x2="23.4"
              y2="9.4"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="24" cy="8.8" r="2.6" fill="currentColor" />
          </svg>
          <span>Qubit Lab</span>
        </div>

        <nav className="primary-nav" aria-label="Main workspace views">
          <div role="tablist" aria-label="Workspace sections" style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
            {NAV_ITEMS.filter((item) => availableScreens.includes(item.id)).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`nav-tab-${item.id}`}
                aria-selected={activeScreen === item.id}
                className="nav-tab"
                onClick={() => onSelectScreen(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <div className="header-actions">
          {onShare && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onShare}
              aria-label="Share current experiment link"
            >
              Share
            </button>
          )}
          <button
            ref={appearanceButtonRef}
            type="button"
            className="btn btn-sm"
            onClick={onOpenAppearance}
            aria-haspopup="dialog"
            aria-label="Appearance and help settings"
          >
            Appearance
          </button>
        </div>
      </div>
    </header>
  );
};
