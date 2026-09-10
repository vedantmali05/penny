import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import type { Person } from '../types';
import { SyncQueue } from '../sync/SyncQueue';
import { getAuthUserId } from '../lib/supabase';

const PALETTE = ['emerald', 'amber', 'sky', 'indigo', 'rose', 'violet', 'teal', 'orange'];

export class PersonRepository {
  static async createPerson(name: string, userId: string = getAuthUserId()): Promise<Person> {
    const now = Date.now();
    const avatarSeed = uuidv4();
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const colorTheme = PALETTE[Math.abs(hash) % PALETTE.length];

    const newPerson: Person = {
      id: uuidv4(),
      userId,
      name,
      avatarSeed,
      colorTheme,
      clientUpdatedAt: now,
      isDeleted: false,
    };

    await db.transaction('rw', db.people, db.syncQueue, async () => {
      await db.people.add(newPerson);
      await SyncQueue.enqueue('people', newPerson.id, 'INSERT', newPerson);
    });

    return newPerson;
  }

  static async getPeople(): Promise<Person[]> {
    return await db.people
      .filter((p) => !p.isDeleted)
      .toArray();
  }

  static async softDelete(personId: string): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.people, db.syncQueue, async () => {
      await db.people.update(personId, {
        isDeleted: true,
        clientUpdatedAt: now,
      });
      await SyncQueue.enqueue('people', personId, 'UPDATE', {
        id: personId,
        isDeleted: true,
        clientUpdatedAt: now,
      });
    });
  }
}
