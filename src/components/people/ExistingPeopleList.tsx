import React from 'react';
import { Check } from 'lucide-react';
import type { Person } from '../../types';

interface ExistingPeopleListProps {
  people: Person[];
  selectedPersonId?: string | null;
  onSelect: (person: Person) => void;
}

export const ExistingPeopleList: React.FC<ExistingPeopleListProps> = ({
  people,
  selectedPersonId,
  onSelect,
}) => {
  if (people.length === 0) {
    return (
      <p className="text-xs text-muted-foreground italic text-center py-2">
        No contacts added yet.
      </p>
    );
  }

  return (
    <div className="space-y-1.5 max-h-48 overflow-y-auto">
      {people.map((p) => {
        const isSelected = selectedPersonId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p)}
            className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-all ${
              isSelected
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card text-foreground border-border/60 hover:bg-muted'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center font-bold text-xs">
                {p.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-semibold">{p.name}</span>
            </div>
            {isSelected && <Check className="w-4 h-4 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
};
