import { createContext, useContext, type RefObject } from 'react';

export type OverlayLayerKind =
  'dialog' | 'popover' | 'command-menu' | 'dropdown-menu';

export interface OverlayLayerRegistration {
  element: HTMLElement;
  kind: OverlayLayerKind;
  owner: HTMLElement | null;
}

export interface RegisteredOverlayLayer {
  token: symbol;
  unregister: () => void;
}

interface OverlayLayerEntry extends OverlayLayerRegistration {
  token: symbol;
  order: number;
}

interface PortalRootEntry {
  owner: HTMLElement;
  root: HTMLElement;
}

export interface DialogOverlayScope {
  dialogRef: RefObject<HTMLDivElement | null>;
  registerPortalRoot: (root: HTMLElement) => () => void;
  contains: (target: Node) => boolean;
  getPortalRoots: () => HTMLElement[];
}

export const DialogOverlayScopeContext =
  createContext<DialogOverlayScope | null>(null);

const overlayLayers: OverlayLayerEntry[] = [];
const portalRoots: PortalRootEntry[] = [];

let activationOrder = 0;

/**
 * Returns the nearest registered overlay layer whose element contains
 * the supplied node.
 *
 * This is used to recognize DOM-contained overlay relationships even
 * when an explicit owner has not been supplied.
 */
function getContainingOverlayLayer(
  element: HTMLElement,
): OverlayLayerEntry | undefined {
  return getActiveLayers()
    .filter(
      (candidate) =>
        candidate.element !== element && candidate.element.contains(element),
    )
    .sort((a, b) => {
      // The closest containing overlay is the most deeply nested owner.
      if (a.element.contains(b.element)) {
        return 1;
      }

      if (b.element.contains(a.element)) {
        return -1;
      }

      return b.order - a.order;
    })[0];
}

/**
 * Resolves whether one overlay is an ancestor of another through
 * explicit ownership or DOM containment.
 */

function isOverlayAncestor(
  ancestor: OverlayLayerEntry,
  descendant: OverlayLayerEntry,
): boolean {
  if (ancestor.token === descendant.token) {
    return false;
  }

  // First, resolve ownership through actual DOM containment.
  const containingLayer = getContainingOverlayLayer(descendant.element);

  if (containingLayer?.token === ancestor.token) {
    return true;
  }

  // Then resolve ownership through the explicit owner chain.
  let currentOwner = descendant.owner;
  const visited = new Set<HTMLElement>();

  while (currentOwner && !visited.has(currentOwner)) {
    visited.add(currentOwner);

    if (currentOwner === ancestor.element) {
      return true;
    }

    const parentLayer = getActiveLayers().find(
      (candidate) => candidate.element === currentOwner,
    );

    if (!parentLayer) {
      break;
    }

    if (parentLayer.token === ancestor.token) {
      return true;
    }

    currentOwner = parentLayer.owner;
  }

  return false;
}

/**
 * Returns active layers in deterministic precedence order.
 *
 * A descendant always takes precedence over its ancestor.
 * Independent overlays are ordered by activation time.
 */
function compareOverlayPrecedence(
  a: OverlayLayerEntry,
  b: OverlayLayerEntry,
): number {
  if (isOverlayAncestor(a, b)) {
    return -1;
  }

  if (isOverlayAncestor(b, a)) {
    return 1;
  }

  return a.order - b.order;
}

function getActiveLayers(): OverlayLayerEntry[] {
  return overlayLayers.filter((entry) => entry.element.isConnected);
}

export function useDialogOverlayScope(): DialogOverlayScope | null {
  return useContext(DialogOverlayScopeContext);
}

export function registerOverlayLayer(
  registration: OverlayLayerRegistration,
): RegisteredOverlayLayer {
  const token = Symbol(`overlay:${registration.kind}`);

  const entry: OverlayLayerEntry = {
    ...registration,
    token,
    order: ++activationOrder,
  };

  overlayLayers.push(entry);

  let registered = true;

  return {
    token,

    unregister() {
      if (!registered) {
        return;
      }

      registered = false;

      const index = overlayLayers.findIndex(
        (candidate) => candidate.token === token,
      );

      if (index !== -1) {
        overlayLayers.splice(index, 1);
      }
    },
  };
}

/**
 * Returns true only when the supplied layer is the highest-precedence
 * active overlay.
 *
 * Nested overlays take precedence over their parent, while independent
 * overlays use activation order.
 */
export function isTopmostOverlayLayer(token: symbol): boolean {
  const activeLayers = getActiveLayers();

  const current = activeLayers.find((entry) => entry.token === token);

  if (!current) {
    return false;
  }

  const topmost = [...activeLayers].sort(compareOverlayPrecedence)[
    activeLayers.length - 1
  ];

  return topmost?.token === current.token;
}

/**
 * Registers a portal root as belonging to a Dialog.
 *
 * The returned cleanup function is idempotent.
 */
export function registerOwnedPortalRoot(
  owner: HTMLElement,
  root: HTMLElement,
): () => void {
  const existing = portalRoots.find(
    (entry) => entry.owner === owner && entry.root === root,
  );

  if (existing) {
    // A repeated registration receives an independent cleanup handle.
    // Do not remove the shared registration until its final owner releases it.
    let released = false;

    const registration = portalRootReferences.get(existing);

    if (registration) {
      registration.count += 1;
    }

    return () => {
      if (released) {
        return;
      }

      released = true;

      if (registration) {
        registration.count -= 1;

        if (registration.count <= 0) {
          removePortalRootEntry(existing);
        }
      }
    };
  }

  const entry: PortalRootEntry = { owner, root };

  portalRoots.push(entry);

  portalRootReferences.set(entry, { count: 1 });

  let registered = true;

  return () => {
    if (!registered) {
      return;
    }

    registered = false;

    const reference = portalRootReferences.get(entry);

    if (reference) {
      reference.count -= 1;

      if (reference.count <= 0) {
        removePortalRootEntry(entry);
      }
    }
  };
}

interface PortalRootReference {
  count: number;
}

const portalRootReferences = new Map<PortalRootEntry, PortalRootReference>();

function removePortalRootEntry(entry: PortalRootEntry): void {
  const index = portalRoots.indexOf(entry);

  if (index !== -1) {
    portalRoots.splice(index, 1);
  }

  portalRootReferences.delete(entry);
}

export function getOwnedPortalRoots(owner: HTMLElement): HTMLElement[] {
  return portalRoots
    .filter((entry) => entry.owner === owner && entry.root.isConnected)
    .map((entry) => entry.root);
}

export function isWithinOverlayScope(
  owner: HTMLElement,
  target: Node,
): boolean {
  if (owner.contains(target)) {
    return true;
  }

  return getOwnedPortalRoots(owner).some((root) => root.contains(target));
}

/**
 * Checks whether a direct body child contains a portal root owned
 * by the supplied Dialog.
 *
 * This allows Dialog background isolation to exempt owned portals.
 */
export function isBodyChildOwnedByDialog(
  owner: HTMLElement,
  bodyChild: HTMLElement,
): boolean {
  return getOwnedPortalRoots(owner).some(
    (root) => root === bodyChild || bodyChild.contains(root),
  );
}

/**
 * A layer has an overlay above it when another active layer has
 * higher precedence.
 *
 * Descendant overlays take precedence over ancestors. Independent
 * overlays use activation order.
 */
export function hasOverlayAbove(token: symbol): boolean {
  const activeLayers = getActiveLayers();

  const current = activeLayers.find((entry) => entry.token === token);

  if (!current) {
    return false;
  }

  return activeLayers.some(
    (candidate) =>
      candidate.token !== token &&
      compareOverlayPrecedence(current, candidate) < 0,
  );
}

export function hasOpenOverlayOwnedBy(owner: HTMLElement): boolean {
  return getActiveLayers().some((entry) => entry.owner === owner);
}

export function getOverlayLayerCount(): number {
  return getActiveLayers().length;
}

export function getRegisteredPortalRootCount(): number {
  return portalRoots.filter((entry) => entry.root.isConnected).length;
}
