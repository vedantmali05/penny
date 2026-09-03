import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { PersonRepository } from '../../db/PersonRepository';
import type { Person } from '../../types';

interface CreateNewPersonProps {
  onCreated: (person: Person) => void;
}

export const CreateNewPerson: React.FC<CreateNewPersonProps> = ({ onCreated }) => {
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    const newPerson = await PersonRepository.createPerson(name.trim());
    setName('');
    setIsSubmitting(false);
    onCreated(newPerson);
  };

  return (
    <form onSubmit={handleAdd} className="flex gap-2">
      <Input
        type="text"
        placeholder="New contact name..."
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 text-xs"
      />
      <Button
        type="submit"
        size="sm"
        disabled={isSubmitting || !name.trim()}
        className="gap-1 shrink-0"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span>Add</span>
      </Button>
    </form>
  );
};
