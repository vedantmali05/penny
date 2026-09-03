import React, { useState, useEffect } from 'react';
import { ChevronsUpDown, Check, UserPlus } from 'lucide-react';
import { Button } from '../ui/button';
import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover';
import { Command, CommandList, CommandEmpty, CommandGroup, CommandItem } from '../ui/command';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { CreateNewPerson } from './CreateNewPerson';
import type { Person } from '../../types';
import { cn } from '../../lib/utils';

interface PeopleComboboxProps {
  people: Person[];
  selectedPersonId?: string | null;
  onSelectPerson: (person: Person) => void;
  onPersonCreated: (person: Person) => void;
  hideLabel?: boolean;
  className?: string;
  triggerClassName?: string;
}

export const PeopleCombobox: React.FC<PeopleComboboxProps> = ({
  people,
  selectedPersonId,
  onSelectPerson,
  onPersonCreated,
  hideLabel = false,
  className,
  triggerClassName,
}) => {
  const [open, setOpen] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedPerson = people.find((p) => p.id === selectedPersonId);

  useEffect(() => {
    if (selectedPerson) {
      setSearchQuery(selectedPerson.name);
    } else {
      setSearchQuery('');
    }
  }, [selectedPersonId, selectedPerson]);

  const filteredPeople = people.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={cn(hideLabel ? '' : 'space-y-1.5', className)}>
      {!hideLabel && (
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
          Counterparty Contact
        </label>
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          className={cn(
            'relative flex items-center w-full h-11 border border-border/80 bg-secondary/70 hover:bg-secondary/90 text-foreground px-3.5 py-2 rounded-2xl text-sm shadow-2xs transition-all focus-within:ring-2 focus-within:ring-ring/20 focus-within:border-ring cursor-pointer',
            triggerClassName
          )}
        >
          {selectedPerson && searchQuery === selectedPerson.name && (
            <Avatar className="w-5 h-5 shrink-0 mr-2">
              <AvatarFallback className="text-[10px] font-semibold bg-muted text-muted-foreground border border-border/60">
                {selectedPerson.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          )}

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (!open) setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Select or type to search contacts..."
            className="w-full bg-transparent border-none outline-none font-semibold text-sm text-foreground placeholder:text-muted-foreground placeholder:font-normal p-0"
          />

          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0 ml-2" />
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <Command>
            <CommandList>
              {filteredPeople.length === 0 ? (
                <CommandEmpty className="py-4 text-xs text-muted-foreground">
                  No contact found.
                </CommandEmpty>
              ) : (
                <CommandGroup heading="Existing Contacts">
                  {filteredPeople.map((p) => {
                    const isSelected = p.id === selectedPersonId;
                    return (
                      <CommandItem
                        key={p.id}
                        onSelect={() => {
                          onSelectPerson(p);
                          setSearchQuery(p.name);
                          setOpen(false);
                        }}
                        className="flex items-center justify-between cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Avatar className="w-6 h-6">
                            <AvatarFallback className="text-[10px]">
                              {p.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span>{p.name}</span>
                        </div>
                        {isSelected && <Check className="h-4 w-4 text-primary" />}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              )}
            </CommandList>

            <div className="p-2 border-t border-border/60">
              {isCreatingNew ? (
                <CreateNewPerson
                  onCreated={(p) => {
                    onPersonCreated(p);
                    setSearchQuery(p.name);
                    setIsCreatingNew(false);
                    setOpen(false);
                  }}
                />
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCreatingNew(true)}
                  className="w-full justify-start gap-2 text-xs"
                >
                  <UserPlus className="h-3.5 w-3.5 text-primary" />
                  <span>+ Create New Contact</span>
                </Button>
              )}
            </div>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};

