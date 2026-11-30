import type { CacheGroup } from "../../../types/disk";

/** 一个分组「实际能删多少」：有 deadweight 的只算死重，否则整组 */
export function reclaimableOf(g: CacheGroup): number {
  return g.deadweight ? g.deadweight.bytes : g.totalBytes;
}

export function joinPath(root: string, name: string): string {
  return `${root.replace(/\/+$/, "")}/${name}`;
}