import { DEFAULT_PROFILE_ID } from '@plotka/plotter';
import {
  composeDoc,
  doodleDraft,
  knownProfile,
  sameArtwork,
  useStore,
  type ViewOptions,
} from '../store';

type State = ReturnType<typeof useStore.getState>;
import {
  parseProject,
  ProjectError,
  projectNameFromFile,
  serializeProject,
  type ProjectData,
} from './project';

type Source = { name: string; path?: string; bytes: Uint8Array };

/** While true, store changes don't mark the project edited (opening, loading). */
let quiet = false;

async function quietly(fn: () => Promise<void> | void) {
  quiet = true;
  try {
    await fn();
  } finally {
    quiet = false;
  }
}

/** The current project, as saved to disk. */
export function currentProject(): ProjectData {
  const s = useStore.getState();
  return {
    source: s.source
      ? {
          name: s.source.name,
          bytes: s.source.bytes,
          ...(s.source.path ? { path: s.source.path } : {}),
        }
      : null,
    layerMode: s.layerMode,
    layerOverrides: s.layerOverrides,
    page: s.page,
    optimize: s.optimize,
    profileId: s.profileId,
    pipeline: s.pipeline,
    doodles: s.doodles,
    mazes: s.mazes,
    layerCopies: s.layerCopies,
    doodle: doodleDraft(s.doodle).length
      ? { strokes: doodleDraft(s.doodle), settings: s.doodle.settings, size: s.doodle.size }
      : null,
    plotSkip: s.plotSkip,
    view: { penWidth: s.view.penWidth, nib: s.view.nib },
    texts: s.texts,
    image: s.image.bytes
      ? { name: s.image.name, bytes: s.image.bytes, settings: s.image.settings }
      : null,
    model: s.model.bytes
      ? {
          name: s.model.name,
          bytes: s.model.bytes,
          settings: s.model.settings,
          camera: s.model.camera,
        }
      : null,
  };
}

const baseName = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');

// --- PROJ-2: undo / redo of settings ---

/** The settings undo covers. The strokes on the doodle pad have their own undo there. */
type Snapshot = Pick<
  State,
  | 'layerMode'
  | 'layerOverrides'
  | 'page'
  | 'optimize'
  | 'pipeline'
  | 'plotSkip'
  | 'profileId'
  | 'texts'
  | 'doodles'
  | 'mazes'
  | 'layerCopies'
> &
  Pick<ViewOptions, 'penWidth' | 'nib'>;

const MAX_HISTORY = 200;
/** Repeated changes to the same setting closer together than this form one undo step. */
const COALESCE_MS = 400;
let past: Snapshot[] = [];
let future: Snapshot[] = [];
let lastRecord = -Infinity;
let lastKey = '';

const snapshot = (s: State): Snapshot => ({
  layerMode: s.layerMode,
  layerOverrides: s.layerOverrides,
  page: s.page,
  optimize: s.optimize,
  pipeline: s.pipeline,
  plotSkip: s.plotSkip,
  profileId: s.profileId,
  penWidth: s.view.penWidth,
  nib: s.view.nib,
  texts: s.texts,
  doodles: s.doodles,
  mazes: s.mazes,
  layerCopies: s.layerCopies,
});

/** Which settings changed, as a key (empty if none). */
function changedKey(s: State, p: State): string {
  const keys: string[] = [];
  if (s.layerMode !== p.layerMode) keys.push('layerMode');
  if (s.layerOverrides !== p.layerOverrides) keys.push('layers');
  if (s.page !== p.page) keys.push('page');
  if (s.optimize !== p.optimize) keys.push('optimize');
  if (s.pipeline !== p.pipeline) keys.push('pipeline');
  if (s.plotSkip !== p.plotSkip) keys.push('plotSkip');
  // Adding or deleting text is a step of its own, never merged with typing in it.
  if (s.texts !== p.texts) keys.push(s.texts.length !== p.texts.length ? 'textList' : 'texts');
  if (s.doodles !== p.doodles) keys.push('doodles');
  if (s.mazes !== p.mazes) keys.push('mazes');
  if (s.layerCopies !== p.layerCopies) keys.push('layerCopies');
  if (s.profileId !== p.profileId) keys.push('profile');
  if (s.view.penWidth !== p.view.penWidth) keys.push('penWidth');
  if (s.view.nib !== p.view.nib) keys.push('nib');
  return keys.join(',');
}

function syncFlags() {
  const canUndo = past.length > 0;
  const canRedo = future.length > 0;
  const s = useStore.getState();
  if (s.canUndo !== canUndo || s.canRedo !== canRedo) useStore.setState({ canUndo, canRedo });
}

function record(before: Snapshot, key: string) {
  const now = Date.now();
  const sameBurst = key === lastKey && now - lastRecord < COALESCE_MS && past.length > 0;
  if (!sameBurst) {
    past.push(before);
    if (past.length > MAX_HISTORY) past.shift();
  }
  lastRecord = now;
  lastKey = key;
  future = [];
  syncFlags();
}

/**
 * A gesture (like a drag in the preview) is one undo step however many changes it makes.
 * Call `endGesture` when it's over.
 */
let gesture: { before: Snapshot; recorded: boolean } | null = null;
export function beginGesture() {
  gesture = { before: snapshot(useStore.getState()), recorded: false };
}
export function endGesture() {
  gesture = null;
  lastRecord = -Infinity;
}

export function resetHistory() {
  past = [];
  future = [];
  lastRecord = -Infinity;
  lastKey = '';
  syncFlags();
}

async function restore(target: Snapshot) {
  await quietly(async () => {
    const s = useStore.getState();
    if (target.layerMode !== s.layerMode && s.source) {
      // Layer mode decides how the file is split into layers: import it again that way.
      useStore.setState({ layerMode: target.layerMode });
      await s.openFile(s.source);
    } else useStore.setState({ layerMode: target.layerMode });
    useStore.setState((cur) => ({
      layerOverrides: target.layerOverrides,
      page: target.page,
      optimize: target.optimize,
      pipeline: target.pipeline,
      plotSkip: target.plotSkip,
      profileId: target.profileId,
      view: { ...cur.view, penWidth: target.penWidth, nib: target.nib },
      texts: target.texts,
      doodles: target.doodles,
      mazes: target.mazes,
      layerCopies: target.layerCopies,
      doc: composeDoc({ ...cur, ...target }),
      dirty: true,
    }));
    // The selected layer may be one this took away.
    useStore.setState((cur) =>
      cur.doc?.layers.some((l) => l.id === cur.selectedLayerId)
        ? {}
        : { selectedLayerId: cur.doc?.layers[0]?.id ?? null },
    );
  });
  lastRecord = -Infinity;
  syncFlags();
}

export async function undo() {
  const target = past.pop();
  if (!target) return;
  future.push(snapshot(useStore.getState()));
  await restore(target);
}

export async function redo() {
  const target = future.pop();
  if (!target) return;
  past.push(snapshot(useStore.getState()));
  await restore(target);
}

/** Opens artwork (an SVG) as a new, untitled project. */
export async function openArtwork(source: Source, { forget }: { forget: boolean }) {
  if (forget) await window.api.invoke('project:forget');
  await quietly(async () => {
    // New artwork is a new project: no text, doodles or mazes from the last one.
    useStore.setState((s) => ({
      texts: [],
      doodles: [],
      mazes: [],
      maze: { ...s.maze, open: false, editing: null, custom: null },
      doodle: { ...s.doodle, editing: null, draft: [], strokes: [], past: [], future: [] },
    }));
    await useStore.getState().openFile(source);
  });
  if (!useStore.getState().error) {
    useStore.setState({ projectName: baseName(source.name) || 'Untitled', dirty: false });
    resetHistory();
  }
}

/** Opens a .plot.json project. */
export async function openProject(
  bytes: Uint8Array,
  fileName: string,
  { forget }: { forget: boolean },
) {
  let d: ProjectData;
  try {
    d = parseProject(new TextDecoder().decode(bytes));
  } catch (e) {
    useStore.setState({ error: e instanceof ProjectError ? e.message : String(e) });
    return;
  }
  if (forget) await window.api.invoke('project:forget');
  await quietly(async () => {
    const s = useStore.getState();
    useStore.setState({
      layerMode: d.layerMode,
      page: d.page,
      optimize: d.optimize,
      profileId: knownProfile(d.profileId, s.customProfiles) ? d.profileId : DEFAULT_PROFILE_ID,
      pipeline: d.pipeline,
      doodle: {
        ...s.doodle,
        open: false,
        editing: null,
        draft: [],
        past: [],
        future: [],
        ...(d.doodle ?? { strokes: [] }),
      },
      doodles: d.doodles,
      mazes: d.mazes,
      maze: { ...s.maze, open: false, editing: null, custom: null },
      layerCopies: [],
      view: { ...s.view, penWidth: d.view.penWidth, nib: d.view.nib },
      image: d.image
        ? { open: false, ...d.image }
        : { ...s.image, open: false, name: '', bytes: null },
      model: d.model
        ? { open: false, ...d.model }
        : { ...s.model, open: false, name: '', bytes: null, camera: null },
      texts: d.texts,
      error: null,
    });
    if (d.source) await useStore.getState().openFile(d.source);
    else {
      // Only doodles, mazes and text (or nothing).
      const doc = composeDoc({ ...useStore.getState(), source: null });
      useStore.setState({ source: null, doc, selectedLayerId: doc?.layers[0]?.id ?? null });
    }
    // openFile resets these, so they go last.
    useStore.setState((s) => ({
      layerOverrides: d.layerOverrides,
      plotSkip: d.plotSkip,
      layerCopies: d.layerCopies,
      doc: composeDoc({ ...s, layerCopies: d.layerCopies }),
    }));
  });
  useStore.setState({ projectName: projectNameFromFile(fileName), dirty: false });
  resetHistory();
}

/** ⌘S / ⇧⌘S. Returns false if cancelled or failed. */
export async function saveProject(saveAs = false): Promise<boolean> {
  const { projectName } = useStore.getState();
  try {
    const r = await window.api.invoke(
      'project:save',
      serializeProject(currentProject()),
      saveAs,
      projectName,
    );
    if (!r) return false;
    useStore.setState({ projectName: r.name, dirty: false, error: null });
    return true;
  } catch (e) {
    useStore.setState({ error: `Couldn't save: ${e instanceof Error ? e.message : String(e)}` });
    return false;
  }
}

/**
 * Marks the project edited when anything saved in it changes, and keeps the window title in
 * sync. Call once at startup.
 */
export function trackProject(): () => void {
  const unsub = useStore.subscribe((s, p) => {
    if (!quiet) {
      // Undo history. New artwork (a doodle, a dropped file) starts over; the layer changes
      // that come with any import (e.g. after a layer mode change) aren't steps of their own.
      if (!sameArtwork(s.source, p.source)) resetHistory();
      // Text, doodle and maze edits change the drawing too (their layers), but they're the
      // user's own steps.
      else if (
        s.doc === p.doc ||
        s.texts !== p.texts ||
        s.doodles !== p.doodles ||
        s.mazes !== p.mazes ||
        s.layerCopies !== p.layerCopies
      ) {
        const key = changedKey(s, p);
        if (key && gesture) {
          if (!gesture.recorded) record(gesture.before, 'gesture');
          gesture.recorded = true;
        } else if (key) record(snapshot(p), key);
      }
    }
    if (!quiet && !s.dirty) {
      const changed =
        s.source !== p.source ||
        s.layerMode !== p.layerMode ||
        s.layerOverrides !== p.layerOverrides ||
        s.page !== p.page ||
        s.optimize !== p.optimize ||
        s.profileId !== p.profileId ||
        s.pipeline !== p.pipeline ||
        s.doodles !== p.doodles ||
        s.mazes !== p.mazes ||
        s.layerCopies !== p.layerCopies ||
        doodleDraft(s.doodle) !== doodleDraft(p.doodle) ||
        // While a layer is on the pad, these are its; they're saved when it's updated.
        (!s.doodle.editing &&
          !p.doodle.editing &&
          (s.doodle.settings !== p.doodle.settings || s.doodle.size !== p.doodle.size)) ||
        s.plotSkip !== p.plotSkip ||
        s.texts !== p.texts ||
        s.view.penWidth !== p.view.penWidth ||
        s.view.nib !== p.view.nib ||
        s.image.bytes !== p.image.bytes ||
        s.image.settings !== p.image.settings ||
        s.model.bytes !== p.model.bytes ||
        s.model.settings !== p.model.settings ||
        s.model.camera !== p.model.camera;
      if (changed) useStore.setState({ dirty: true });
    }
    if (s.projectName !== p.projectName || s.dirty !== p.dirty)
      void window.api.invoke('project:state', s.projectName, s.dirty);
  });
  const { projectName, dirty } = useStore.getState();
  void window.api.invoke('project:state', projectName, dirty);
  return unsub;
}
