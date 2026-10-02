import React, { useState } from 'react';
import { Sun, Moon, Check } from 'lucide-react';
import { Penny } from '../components/mascot/Penny';
import { THEMES, applyTheme, getStoredTheme } from '../lib/theme';
import type { ThemeId } from '../lib/theme';

export const ThemePreviewPage: React.FC = () => {
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>(getStoredTheme());

  const handleSelect = (id: ThemeId) => {
    setSelectedTheme(id);
    applyTheme(id);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Choose your theme</h1>
        <p className="text-sm text-muted-foreground">
          Pick the palette that feels right. Applied across the whole app.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {THEMES.map((theme) => (
          <ThemeCard
            key={theme.id}
            theme={theme}
            isSelected={selectedTheme === theme.id}
            onSelect={() => handleSelect(theme.id)}
          />
        ))}
      </div>
    </div>
  );
};

/* ─── Self-contained theme card ─── */
interface ThemeCardProps {
  theme: (typeof THEMES)[number];
  isSelected: boolean;
  onSelect: () => void;
}

const ThemeCard: React.FC<ThemeCardProps> = ({ theme, isSelected, onSelect }) => {
  const [isDark, setIsDark] = useState(false);

  // Inline CSS vars scoped to this card only
  const lightVars: React.CSSProperties = {
    '--card':                theme.bgLight,
    '--card-foreground':     'oklch(0.18 0.01 0)',
    '--primary':             theme.primaryLight,
    '--primary-foreground':  'oklch(0.99 0 0)',
    '--border':              'oklch(0.87 0.01 0)',
    '--muted-foreground':    'oklch(0.52 0.01 0)',
    '--muted':               'oklch(0.94 0.01 0)',
    '--background':          theme.bgLight,
    '--mascot-primary':      theme.primaryLight,
    '--mascot-cheek':        'oklch(0.80 0.09 15)',
    '--mascot-eye':          'oklch(0.18 0.01 0)',
  } as React.CSSProperties;

  const darkVars: React.CSSProperties = {
    '--card':                theme.bgDark,
    '--card-foreground':     'oklch(0.97 0 0)',
    '--primary':             theme.primaryDark,
    '--primary-foreground':  'oklch(0.12 0.01 0)',
    '--border':              'oklch(1 0 0 / 12%)',
    '--muted-foreground':    'oklch(0.65 0.01 0)',
    '--muted':               'oklch(1 0 0 / 8%)',
    '--background':          theme.bgDark,
    '--mascot-primary':      theme.primaryDark,
    '--mascot-cheek':        'oklch(0.72 0.09 15)',
    '--mascot-eye':          'oklch(0.97 0 0)',
  } as React.CSSProperties;

  const vars = isDark ? darkVars : lightVars;

  return (
    <div
      className="relative rounded-2xl border-2 transition-all duration-200 overflow-hidden cursor-pointer select-none"
      onClick={onSelect}
      style={{
        ...vars,
        borderColor: isSelected ? 'var(--primary)' : 'var(--border)',
        boxShadow: isSelected ? '0 0 0 3px color-mix(in oklch, var(--primary) 30%, transparent)' : undefined,
      }}
    >
      {/* Card body */}
      <div
        className="p-4 space-y-3"
        style={{ background: 'var(--card)', color: 'var(--card-foreground)' }}
      >
        {/* Header row */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: 'var(--card-foreground)' }}>
            {theme.name}
          </span>
          {/* Dark/light toggle */}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setIsDark((d) => !d); }}
            className="p-1.5 rounded-lg transition-colors"
            style={{ background: 'var(--muted)', color: 'var(--muted-foreground)' }}
          >
            {isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </button>
        </div>

        {/* Penny mascot */}
        <div className="flex justify-center py-1">
          <Penny action="hi" size={72} />
        </div>

        {/* Primary button */}
        <button
          type="button"
          className="w-full text-xs font-semibold py-1.5 rounded-lg transition-colors"
          style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}
          onClick={(e) => e.stopPropagation()}
        >
          Save Expense
        </button>

        {/* Input field */}
        <input
          type="text"
          placeholder="100 Coffee"
          readOnly
          className="w-full text-xs px-2.5 py-1.5 rounded-lg border outline-none"
          style={{
            background: 'var(--muted)',
            borderColor: 'var(--border)',
            color: 'var(--card-foreground)',
          }}
          onClick={(e) => e.stopPropagation()}
        />

        {/* Sample transaction row */}
        <div
          className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg"
          style={{ background: 'var(--muted)', color: 'var(--muted-foreground)' }}
        >
          <span style={{ color: 'var(--card-foreground)', fontWeight: 600 }}>Metro Card</span>
          <span style={{ color: 'var(--primary)', fontWeight: 700 }}>−₹210</span>
        </div>

        {/* Theme description */}
        <p className="text-[11px] text-center" style={{ color: 'var(--muted-foreground)' }}>
          {theme.description}
        </p>
      </div>

      {/* Selected checkmark badge */}
      {isSelected && (
        <div
          className="absolute top-2.5 left-2.5 size-5 rounded-full flex items-center justify-center"
          style={{ background: 'var(--primary)' }}
        >
          <Check className="size-3 text-white stroke-[3]" />
        </div>
      )}
    </div>
  );
};
