// Tiny synchronous key-value storage. Falls back to localStorage on web,
// or an in-memory store if native file access is unavailable.

import { Platform } from "react-native";

const memoryStore = new Map<string, string>();

function getExpoFs(): { File: any; Paths: { document: any } } | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("expo-file-system");
    if (fs && fs.File && fs.Paths && fs.Paths.document) {
      return fs;
    }
  } catch {}
  return null;
}

function fileFor(key: string): any {
  const fs = getExpoFs();
  if (!fs) return null;
  try {
    const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, "_");
    return new fs.File(fs.Paths.document, `${safeKey}.json`);
  } catch {
    return null;
  }
}

export function storageGet(key: string): string | null {
  if (Platform.OS === "web") {
    try {
      return localStorage.getItem(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  }
  try {
    const file = fileFor(key);
    if (file && file.exists) {
      return file.textSync();
    }
  } catch {}
  return memoryStore.get(key) ?? null;
}

export function storageSet(key: string, value: string): void {
  memoryStore.set(key, value);
  if (Platform.OS === "web") {
    try {
      localStorage.setItem(key, value);
    } catch {}
    return;
  }
  try {
    const file = fileFor(key);
    if (file) {
      file.writeSync(value);
    }
  } catch {}
}

export function storageRemove(key: string): void {
  memoryStore.delete(key);
  if (Platform.OS === "web") {
    try {
      localStorage.removeItem(key);
    } catch {}
    return;
  }
  try {
    const file = fileFor(key);
    if (file && file.exists) {
      if (typeof file.delete === "function") {
        file.delete();
      }
    }
  } catch {}
}
