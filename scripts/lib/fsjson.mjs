import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

function toFsPath(path) {
  return path instanceof URL ? fileURLToPath(path) : path;
}

export async function readJSON(path, fallback = undefined) {
  try {
    const text = await readFile(toFsPath(path), "utf-8");
    return JSON.parse(text);
  } catch (err) {
    if (err.code === "ENOENT" && fallback !== undefined) return fallback;
    throw err;
  }
}

export async function writeJSONAtomic(path, data) {
  const fsPath = toFsPath(path);
  await mkdir(dirname(fsPath), { recursive: true });
  const tmp = `${fsPath}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(tmp, JSON.stringify(data, null, 2), "utf-8");
  await rename(tmp, fsPath);
}
