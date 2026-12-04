const DB_NAME = 'aa-fichas-local';
const DB_VERSION = 2;

let databasePromise;

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Falha ao acessar o armazenamento local.'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('A operação não foi concluída.'));
    transaction.onabort = () => reject(transaction.error || new Error('A operação foi cancelada.'));
  });
}

export function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Este navegador não oferece suporte ao armazenamento local necessário.'));
  }
  if (databasePromise) return databasePromise;

  const pending = new Promise((resolve, reject) => {
    let settled = false;
    const fail = error => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
      const db = request.result;
      let characterStore;
      if (!db.objectStoreNames.contains('characters')) {
        characterStore = db.createObjectStore('characters', { keyPath: 'id' });
      } else {
        characterStore = request.transaction.objectStore('characters');
      }
      if (!characterStore.indexNames.contains('updatedAt')) characterStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      if (!characterStore.indexNames.contains('folderId')) characterStore.createIndex('folderId', 'folderId', { unique: false });
      if (!characterStore.indexNames.contains('archived')) characterStore.createIndex('archived', 'archived', { unique: false });
      if (!db.objectStoreNames.contains('folders')) db.createObjectStore('folders', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
    };

    request.onsuccess = () => {
      const db = request.result;
      if (settled) {
        db.close();
        return;
      }
      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };
      settled = true;
      resolve(db);
    };
    request.onerror = () => fail(request.error || new Error('Não foi possível abrir o banco de dados local.'));
    request.onblocked = () => fail(new Error('Feche outras abas do A&A Fichas para atualizar o armazenamento.'));
  });

  databasePromise = pending.catch(error => {
    // Uma falha temporária (por exemplo, outra aba bloqueando a atualização)
    // não deve impedir novas tentativas durante toda a sessão.
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

export async function readAll(storeName) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const result = await requestResult(tx.objectStore(storeName).getAll());
  await transactionDone(tx);
  return result;
}

export async function readOne(storeName, key) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const result = await requestResult(tx.objectStore(storeName).get(key));
  await transactionDone(tx);
  return result;
}

export async function writeOne(storeName, value) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
}

export async function deleteOne(storeName, key) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
}

export async function clearStore(storeName) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).clear();
  await transactionDone(tx);
}

export async function replaceStores(replacements) {
  const db = await openDatabase();
  const names = Object.keys(replacements);
  const tx = db.transaction(names, 'readwrite');
  for (const name of names) {
    const store = tx.objectStore(name);
    store.clear();
    for (const item of replacements[name]) store.put(item);
  }
  await transactionDone(tx);
}

export async function writeMany(storeName, values) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const value of values) store.put(value);
  await transactionDone(tx);
}
