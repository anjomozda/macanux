import { Emitter } from '../core/emitter.ts';
import { FsError } from './errors.ts';
import { basename, dirname, isInside, joinPath, segments } from './path.ts';

export type FileData = string | Uint8Array;
export type NodeKind = 'dir' | 'file';

/** The administrator of this machine is the cat. */
export const ROOT_USER = 'macan';
export const DEFAULT_USER = 'anjo';

const READ = 4;
const WRITE = 2;
const EXECUTE = 1;

/** Content produced on demand: `/proc/uptime`, `/dev/null`, everything in `/bin`. */
export interface Device {
  read(): string;
  write?(data: string): void;
}

interface NodeMeta {
  name: string;
  mode: number;
  owner: string;
  group: string;
  mtime: number;
  birth: number;
  /** Volatile trees are rebuilt at every boot and never reach storage. */
  volatile: boolean;
}

interface DirNode extends NodeMeta {
  kind: 'dir';
  children: Map<string, FsNode>;
}

interface FileNode extends NodeMeta {
  kind: 'file';
  data: FileData;
  device?: Device;
}

type FsNode = DirNode | FileNode;

export interface Stat {
  path: string;
  name: string;
  kind: NodeKind;
  mode: number;
  owner: string;
  group: string;
  size: number;
  mtime: number;
  birth: number;
  device: boolean;
}

/** What storage keeps for one file or directory. */
export interface FsRecord {
  path: string;
  kind: NodeKind;
  mode: number;
  owner: string;
  group: string;
  mtime: number;
  birth: number;
  data?: FileData;
}

export interface FsEvents {
  put: { path: string };
  remove: { path: string };
  read: { path: string };
}

export interface CreateOptions {
  mode?: number;
  owner?: string;
  mtime?: number;
  volatile?: boolean;
}

export interface FileSystemOptions {
  now?: () => number;
  /** Upper limit for stored bytes. */
  capacity?: number;
}

/** What all users of one disk share. */
interface Disk {
  root: DirNode;
  used: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const byteLength = (data: FileData): number =>
  typeof data === 'string' ? encoder.encode(data).length : data.length;

/**
 * An in-memory Unix-like filesystem.
 *
 * Every operation is synchronous. Persistence listens to the `put` and `remove` events and
 * writes in the background, so commands never wait for the browser's database.
 */
export class FileSystem {
  readonly events: Emitter<FsEvents>;
  readonly capacity: number;
  readonly #now: () => number;
  readonly #disk: Disk;
  #actor: string;

  constructor(options: FileSystemOptions = {}, view?: { of: FileSystem; user: string }) {
    this.#now = options.now ?? Date.now;
    this.capacity = options.capacity ?? 64 * 1024 * 1024;
    this.#actor = view?.user ?? DEFAULT_USER;
    this.events = view?.of.events ?? new Emitter();
    this.#disk = view
      ? view.of.#disk
      : {
          used: 0,
          root: {
            kind: 'dir',
            children: new Map(),
            ...this.#meta('', { mode: 0o755, owner: ROOT_USER }),
          },
        };
  }

  /** Bytes stored in files. Devices weigh nothing. */
  get used(): number {
    return this.#disk.used;
  }

  get actor(): string {
    return this.#actor;
  }

  /** The same disk in the hands of another user. */
  as(user: string): FileSystem {
    return new FileSystem({ now: this.#now, capacity: this.capacity }, { of: this, user });
  }

  /** Runs `work` as the administrator. Used for system files, never for user input. */
  asRoot<T>(work: () => T): T {
    const previous = this.#actor;
    this.#actor = ROOT_USER;
    try {
      return work();
    } finally {
      this.#actor = previous;
    }
  }

  // --- reading ---------------------------------------------------------------------------

  exists(path: string): boolean {
    return this.#find(path) !== undefined;
  }

  isDir(path: string): boolean {
    return this.#find(path)?.kind === 'dir';
  }

  isFile(path: string): boolean {
    return this.#find(path)?.kind === 'file';
  }

  stat(path: string): Stat {
    return this.#stat(path, this.#get(path));
  }

  readdir(path: string): Stat[] {
    const node = this.#getDir(path);
    this.#require(node, READ, path);
    return [...node.children.values()]
      .map((child) => this.#stat(joinPath(path, child.name), child))
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }

  readBytes(path: string): Uint8Array {
    const data = this.#read(path);
    return typeof data === 'string' ? encoder.encode(data) : data;
  }

  readText(path: string): string {
    const data = this.#read(path);
    return typeof data === 'string' ? data : decoder.decode(data);
  }

  /** Depth-first walk that skips directories the current user may not list. */
  *walk(path: string): Generator<Stat> {
    const stat = this.stat(path);
    yield stat;
    if (stat.kind !== 'dir') return;
    let children: Stat[];
    try {
      children = this.readdir(path);
    } catch (error) {
      if (error instanceof FsError) return;
      throw error;
    }
    for (const child of children) yield* this.walk(child.path);
  }

  /** Total bytes below a path. */
  sizeOf(path: string): number {
    let total = 0;
    for (const stat of this.walk(path)) if (!stat.device) total += stat.size;
    return total;
  }

  // --- writing ---------------------------------------------------------------------------

  writeFile(
    path: string,
    data: FileData,
    options: CreateOptions & { append?: boolean } = {},
  ): void {
    const existing = this.#find(path);
    if (existing) {
      if (existing.kind === 'dir') throw new FsError('EISDIR', path);
      this.#require(existing, WRITE, path);
      if (existing.device) {
        if (!existing.device.write) throw new FsError('EPERM', path);
        existing.device.write(typeof data === 'string' ? data : decoder.decode(data));
        return;
      }
      this.#setData(existing, options.append ? concat(existing.data, data) : data, path);
      existing.mtime = options.mtime ?? this.#now();
      this.#changed(path, existing);
      return;
    }

    const parent = this.#getParent(path);
    const node: FileNode = {
      kind: 'file',
      data: '',
      ...this.#meta(basename(path), { mode: 0o644, ...options }, parent),
    };
    this.#setData(node, data, path);
    parent.children.set(node.name, node);
    this.#touchDir(parent, dirname(path));
    this.#changed(path, node);
  }

  mkdir(path: string, options: CreateOptions & { parents?: boolean } = {}): void {
    const existing = this.#find(path);
    if (existing) {
      if (options.parents && existing.kind === 'dir') return;
      throw new FsError('EEXIST', path);
    }
    if (options.parents && dirname(path) !== path && !this.#find(dirname(path))) {
      this.mkdir(dirname(path), options);
    }
    const parent = this.#getParent(path);
    const node: DirNode = {
      kind: 'dir',
      children: new Map(),
      ...this.#meta(basename(path), { mode: 0o755, ...options }, parent),
    };
    parent.children.set(node.name, node);
    this.#touchDir(parent, dirname(path));
    this.#changed(path, node);
  }

  /** Adds a file whose content is computed when it is read. */
  mountDevice(path: string, device: Device, options: CreateOptions = {}): void {
    this.asRoot(() => {
      const parent = this.#getParent(path);
      parent.children.set(basename(path), {
        kind: 'file',
        data: '',
        device,
        ...this.#meta(basename(path), { mode: 0o444, volatile: true, ...options }, parent),
      });
    });
  }

  touch(path: string): void {
    const node = this.#find(path);
    if (!node) {
      this.writeFile(path, '');
      return;
    }
    this.#require(node, WRITE, path);
    node.mtime = this.#now();
    this.#changed(path, node);
  }

  chmod(path: string, mode: number): void {
    const node = this.#get(path);
    if (this.#actor !== ROOT_USER && node.owner !== this.#actor) throw new FsError('EPERM', path);
    node.mode = mode & 0o777;
    this.#changed(path, node);
  }

  remove(path: string, options: { recursive?: boolean } = {}): void {
    const node = this.#get(path);
    if (node === this.#disk.root) throw new FsError('EPERM', path);
    const parent = this.#getParent(path);
    if (node.kind === 'dir') {
      if (node.children.size > 0 && !options.recursive) throw new FsError('ENOTEMPTY', path);
      this.#requireRemovable(node, path);
    }
    this.#disk.used -= weigh(node);
    parent.children.delete(node.name);
    this.#touchDir(parent, dirname(path));
    if (!node.volatile) this.events.emit('remove', { path });
  }

  /** Moves a file or directory. `to` is the final path, never "into this directory". */
  move(from: string, to: string): void {
    if (from === to) return;
    const node = this.#get(from);
    if (node === this.#disk.root || (node.kind === 'dir' && isInside(from, to))) {
      throw new FsError('EINVAL', to);
    }
    const source = this.#getParent(from);
    this.#clearTarget(node, to);
    const target = this.#getParent(to);
    source.children.delete(node.name);
    if (!node.volatile) this.events.emit('remove', { path: from });
    node.name = basename(to);
    setVolatile(node, target.volatile);
    target.children.set(node.name, node);
    this.#touchDir(source, dirname(from));
    this.#touchDir(target, dirname(to));
    this.#announceTree(to, node);
  }

  copy(from: string, to: string): void {
    const node = this.#get(from);
    if (node.kind === 'dir' && isInside(from, to)) throw new FsError('EINVAL', to);
    this.#clearTarget(node, to);
    const target = this.#getParent(to);
    const clone = this.#clone(node, basename(to), target.volatile, from);
    const weight = weigh(clone);
    if (this.#disk.used + weight > this.capacity) throw new FsError('ENOSPC', to);
    this.#disk.used += weight;
    target.children.set(clone.name, clone);
    this.#touchDir(target, dirname(to));
    this.#announceTree(to, clone);
  }

  // --- storage ---------------------------------------------------------------------------

  /** A storable record, or undefined when the path is gone or volatile. */
  record(path: string): FsRecord | undefined {
    const node = this.#find(path);
    if (!node || node.volatile) return undefined;
    const { kind, mode, owner, group, mtime, birth } = node;
    const record: FsRecord = { path, kind, mode, owner, group, mtime, birth };
    if (node.kind === 'file') record.data = node.data;
    return record;
  }

  /** Every storable record, parents before children. */
  records(): FsRecord[] {
    return this.asRoot(() =>
      [...this.walk('/')].flatMap((stat) => {
        const record = this.record(stat.path);
        return record && stat.path !== '/' ? [record] : [];
      }),
    );
  }

  /** Loads records without emitting events. Unknown parents are created on the way. */
  restore(records: Iterable<FsRecord>): void {
    const ordered = [...records].sort((a, b) => a.path.length - b.path.length);
    for (const record of ordered) {
      const parent = this.#ensureParent(record.path);
      const meta: NodeMeta = {
        name: basename(record.path),
        mode: record.mode,
        owner: record.owner,
        group: record.group,
        mtime: record.mtime,
        birth: record.birth,
        volatile: false,
      };
      const previous = parent.children.get(meta.name);
      if (record.kind === 'dir') {
        const children = previous?.kind === 'dir' ? previous.children : new Map<string, FsNode>();
        parent.children.set(meta.name, { ...meta, kind: 'dir', children });
      } else {
        if (previous) this.#disk.used -= weigh(previous);
        const data = record.data ?? '';
        this.#disk.used += byteLength(data);
        parent.children.set(meta.name, { ...meta, kind: 'file', data });
      }
    }
  }

  // --- internals -------------------------------------------------------------------------

  #meta(name: string, options: CreateOptions, parent?: DirNode): NodeMeta {
    const owner = options.owner ?? this.#actor;
    const time = options.mtime ?? this.#now();
    return {
      name,
      mode: options.mode ?? 0o644,
      owner,
      group: owner,
      mtime: time,
      birth: time,
      volatile: options.volatile ?? parent?.volatile ?? false,
    };
  }

  #allowed(node: FsNode, bit: number): boolean {
    if (this.#actor === ROOT_USER) return true;
    const mode = node.owner === this.#actor ? node.mode >> 6 : node.mode;
    return (mode & bit) !== 0;
  }

  #require(node: FsNode, bit: number, path: string): void {
    if (!this.#allowed(node, bit)) throw new FsError('EACCES', path);
  }

  /** Like {@link #get} but returns undefined for a missing path. Permission errors still throw. */
  #find(path: string): FsNode | undefined {
    try {
      return this.#get(path);
    } catch (error) {
      if (error instanceof FsError && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) {
        return undefined;
      }
      throw error;
    }
  }

  #get(path: string): FsNode {
    let node: FsNode = this.#disk.root;
    for (const part of segments(path)) {
      if (node.kind !== 'dir') throw new FsError('ENOTDIR', path);
      this.#require(node, EXECUTE, path);
      const next = node.children.get(part);
      if (!next) throw new FsError('ENOENT', path);
      node = next;
    }
    return node;
  }

  #getDir(path: string): DirNode {
    const node = this.#get(path);
    if (node.kind !== 'dir') throw new FsError('ENOTDIR', path);
    return node;
  }

  /** The directory a new entry goes into. The current user must be able to write to it. */
  #getParent(path: string): DirNode {
    const parent = this.#find(dirname(path));
    if (!parent) throw new FsError('ENOENT', path);
    if (parent.kind !== 'dir') throw new FsError('ENOTDIR', path);
    this.#require(parent, WRITE, path);
    return parent;
  }

  #ensureParent(path: string): DirNode {
    let node = this.#disk.root;
    for (const part of segments(dirname(path))) {
      let next = node.children.get(part);
      if (next?.kind !== 'dir') {
        next = {
          kind: 'dir',
          children: new Map(),
          ...this.#meta(part, { mode: 0o755, owner: node.owner }, node),
        };
        node.children.set(part, next);
      }
      node = next;
    }
    return node;
  }

  #read(path: string): FileData {
    const node = this.#get(path);
    if (node.kind === 'dir') throw new FsError('EISDIR', path);
    this.#require(node, READ, path);
    this.events.emit('read', { path });
    return node.device ? node.device.read() : node.data;
  }

  #setData(node: FileNode, data: FileData, path: string): void {
    const growth = byteLength(data) - byteLength(node.data);
    if (this.#disk.used + growth > this.capacity) throw new FsError('ENOSPC', path);
    this.#disk.used += growth;
    node.data = data;
  }

  #stat(path: string, node: FsNode): Stat {
    const { kind, mode, owner, group, mtime, birth } = node;
    const device = node.kind === 'file' && node.device !== undefined;
    const size = node.kind === 'dir' ? 4096 : device ? 0 : byteLength(node.data);
    return { path, name: node.name || '/', kind, mode, owner, group, size, mtime, birth, device };
  }

  #touchDir(dir: DirNode, path: string): void {
    dir.mtime = this.#now();
    if (path !== '/') this.#changed(path, dir);
  }

  #changed(path: string, node: FsNode): void {
    if (!node.volatile) this.events.emit('put', { path });
  }

  #announceTree(path: string, node: FsNode): void {
    this.#changed(path, node);
    if (node.kind !== 'dir') return;
    for (const child of node.children.values()) {
      this.#announceTree(joinPath(path, child.name), child);
    }
  }

  /** A directory may only disappear when everything inside it may. */
  #requireRemovable(dir: DirNode, path: string): void {
    if (dir.children.size === 0) return;
    this.#require(dir, WRITE | EXECUTE, path);
    for (const child of dir.children.values()) {
      if (child.kind === 'dir') this.#requireRemovable(child, joinPath(path, child.name));
    }
  }

  #clearTarget(node: FsNode, to: string): void {
    const existing = this.#find(to);
    if (!existing || existing === node) return;
    if (existing.kind === 'dir' && node.kind !== 'dir') throw new FsError('EISDIR', to);
    if (existing.kind !== 'dir' && node.kind === 'dir') throw new FsError('ENOTDIR', to);
    this.#require(existing, WRITE, to);
    this.remove(to);
  }

  #clone(node: FsNode, name: string, volatile: boolean, path: string): FsNode {
    this.#require(node, READ, path);
    const meta = { ...this.#meta(name, { mode: node.mode, volatile }) };
    if (node.kind === 'file') {
      return { ...meta, kind: 'file', data: node.device ? node.device.read() : node.data };
    }
    const children = new Map<string, FsNode>();
    for (const child of node.children.values()) {
      children.set(
        child.name,
        this.#clone(child, child.name, volatile, joinPath(path, child.name)),
      );
    }
    return { ...meta, kind: 'dir', children };
  }
}

function weigh(node: FsNode): number {
  if (node.kind === 'file') return byteLength(node.data);
  let total = 0;
  for (const child of node.children.values()) total += weigh(child);
  return total;
}

function setVolatile(node: FsNode, volatile: boolean): void {
  node.volatile = volatile;
  if (node.kind === 'dir') for (const child of node.children.values()) setVolatile(child, volatile);
}

function concat(a: FileData, b: FileData): FileData {
  if (typeof a === 'string' && typeof b === 'string') return a + b;
  const left = typeof a === 'string' ? encoder.encode(a) : a;
  const right = typeof b === 'string' ? encoder.encode(b) : b;
  const out = new Uint8Array(left.length + right.length);
  out.set(left);
  out.set(right, left.length);
  return out;
}

/** 0o755 on a directory -> "drwxr-xr-x". */
export function formatMode(kind: NodeKind, mode: number): string {
  const bits = 'rwxrwxrwx';
  let out = kind === 'dir' ? 'd' : '-';
  for (let i = 0; i < 9; i++) out += mode & (1 << (8 - i)) ? bits[i] : '-';
  return out;
}
