import { deleteOne, openDatabase, readAll, readOne, replaceStores, writeOne, writeMany } from './database.js';
import { demoCharacters } from './demo-data.js';

const DEFAULT_SETTINGS_KEY = 'initial-demo-seed-v1';

export class LocalRepository {
  async initialize() {
    const seeded = await readOne('settings', DEFAULT_SETTINGS_KEY);
    const characters = await readAll('characters');
    if (!seeded && characters.length === 0) {
      await writeMany('characters', demoCharacters);
      await writeOne('settings', { key: DEFAULT_SETTINGS_KEY, value: true });
    }
  }

  getCharacters() { return readAll('characters'); }
  getFolders() { return readAll('folders'); }
  saveCharacter(character) { return writeOne('characters', character); }
  deleteCharacter(id) { return deleteOne('characters', id); }
  saveFolder(folder) { return writeOne('folders', folder); }
  deleteFolder(id) { return deleteOne('folders', id); }
  getSetting(key) { return readOne('settings', key); }
  saveSetting(key, value) { return writeOne('settings', { key, value }); }

  async deleteFolderAndUnassign(id) {
    const characters = await this.getCharacters();
    const updated = characters.filter(character => character.folderId === id).map(character => ({ ...character, folderId: '', updatedAt: Date.now() }));
    const remaining = characters.filter(character => character.folderId !== id);
    const folders = (await this.getFolders()).filter(folder => folder.id !== id);
    await replaceStores({ characters: [...remaining, ...updated], folders });
  }

  async removeDemoCharacters() {
    const characters = await this.getCharacters();
    const keep = characters.filter(character => !character.isDemo);
    const db = await openDatabase();
    const tx = db.transaction('characters', 'readwrite');
    const store = tx.objectStore('characters');
    store.clear();
    for (const character of keep) store.put(character);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    return characters.length - keep.length;
  }

  async replaceLibrary({ characters, folders }) {
    await replaceStores({ characters, folders });
    await writeOne('settings', { key: DEFAULT_SETTINGS_KEY, value: true });
  }
}
