import { afterEach, describe, expect, it } from 'vitest';

import {
  getOverlayLayerCount,
  getOwnedPortalRoots,
  getRegisteredPortalRootCount,
  hasOpenOverlayOwnedBy,
  hasOverlayAbove,
  isBodyChildOwnedByDialog,
  isTopmostOverlayLayer,
  isWithinOverlayScope,
  registerOverlayLayer,
  registerOwnedPortalRoot,
} from './overlay-layer.js';

const cleanupCallbacks: Array<() => void> = [];
const createdElements: HTMLElement[] = [];

function createElement(parent: HTMLElement = document.body): HTMLDivElement {
  const element = document.createElement('div');

  parent.appendChild(element);
  createdElements.push(element);

  return element;
}

function registerLayer(
  element: HTMLElement,
  kind: 'dialog' | 'popover' | 'command-menu' | 'dropdown-menu',
  owner: HTMLElement | null = null,
) {
  const registration = registerOverlayLayer({
    element,
    kind,
    owner,
  });

  cleanupCallbacks.push(registration.unregister);

  return registration;
}

function registerPortal(owner: HTMLElement, root: HTMLElement) {
  const unregister = registerOwnedPortalRoot(owner, root);

  cleanupCallbacks.push(unregister);

  return unregister;
}

afterEach(() => {
  for (const cleanup of cleanupCallbacks.splice(0).reverse()) {
    cleanup();
  }

  for (const element of createdElements.splice(0)) {
    element.remove();
  }

  document.body.replaceChildren();
});

describe('overlay-layer registry', () => {
  it('registers an overlay and reports it as the topmost active layer', () => {
    const dialog = createElement();

    const registration = registerLayer(dialog, 'dialog');

    expect(getOverlayLayerCount()).toBe(1);
    expect(isTopmostOverlayLayer(registration.token)).toBe(true);
    expect(hasOverlayAbove(registration.token)).toBe(false);
  });

  it('gives the most recently activated independent overlay precedence', () => {
    const firstElement = createElement();
    const secondElement = createElement();

    const first = registerLayer(firstElement, 'popover');
    const second = registerLayer(secondElement, 'popover');

    expect(isTopmostOverlayLayer(first.token)).toBe(false);
    expect(isTopmostOverlayLayer(second.token)).toBe(true);

    expect(hasOverlayAbove(first.token)).toBe(true);
    expect(hasOverlayAbove(second.token)).toBe(false);
  });

  it('gives a descendant overlay precedence over its explicit owner', () => {
    const dialog = createElement();
    const popover = createElement();
    const commandMenu = createElement();

    const dialogLayer = registerLayer(dialog, 'dialog');
    const popoverLayer = registerLayer(popover, 'popover', dialog);
    const commandLayer = registerLayer(commandMenu, 'command-menu', popover);

    expect(isTopmostOverlayLayer(dialogLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(popoverLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(commandLayer.token)).toBe(true);

    expect(hasOverlayAbove(dialogLayer.token)).toBe(true);
    expect(hasOverlayAbove(popoverLayer.token)).toBe(true);
    expect(hasOverlayAbove(commandLayer.token)).toBe(false);
  });

  it('recognizes ownership through actual DOM containment', () => {
    const parent = createElement();
    const child = createElement(parent);

    const parentLayer = registerLayer(parent, 'dialog');
    const childLayer = registerLayer(child, 'popover');

    expect(isTopmostOverlayLayer(parentLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(childLayer.token)).toBe(true);
  });

  it('resolves a multi-level explicit owner chain', () => {
    const dialog = createElement();
    const popover = createElement();
    const commandMenu = createElement();
    const dropdownMenu = createElement();

    const dialogLayer = registerLayer(dialog, 'dialog');
    const popoverLayer = registerLayer(popover, 'popover', dialog);
    const commandLayer = registerLayer(commandMenu, 'command-menu', popover);
    const dropdownLayer = registerLayer(
      dropdownMenu,
      'dropdown-menu',
      commandMenu,
    );

    expect(isTopmostOverlayLayer(dialogLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(popoverLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(commandLayer.token)).toBe(false);
    expect(isTopmostOverlayLayer(dropdownLayer.token)).toBe(true);
  });

  it('does not treat an unregistered or disconnected overlay as topmost', () => {
    const dialog = createElement();

    const registration = registerLayer(dialog, 'dialog');

    expect(isTopmostOverlayLayer(registration.token)).toBe(true);

    dialog.remove();

    expect(isTopmostOverlayLayer(registration.token)).toBe(false);
    expect(getOverlayLayerCount()).toBe(0);
  });

  it('removes an overlay registration idempotently', () => {
    const dialog = createElement();

    const registration = registerLayer(dialog, 'dialog');

    expect(getOverlayLayerCount()).toBe(1);

    registration.unregister();
    registration.unregister();

    expect(getOverlayLayerCount()).toBe(0);
    expect(isTopmostOverlayLayer(registration.token)).toBe(false);
  });

  it('registers a Dialog-owned portal root', () => {
    const dialog = createElement();
    const portalRoot = createElement();

    registerPortal(dialog, portalRoot);

    expect(getOwnedPortalRoots(dialog)).toEqual([portalRoot]);
    expect(isWithinOverlayScope(dialog, portalRoot)).toBe(true);
    expect(
      isWithinOverlayScope(dialog, portalRoot.firstChild ?? portalRoot),
    ).toBe(true);
    expect(getRegisteredPortalRootCount()).toBe(1);
  });

  it('recognizes a body child containing an owned portal root', () => {
    const dialog = createElement();
    const bodyContainer = createElement();
    const portalRoot = createElement(bodyContainer);

    registerPortal(dialog, portalRoot);

    expect(isBodyChildOwnedByDialog(dialog, bodyContainer)).toBe(true);
    expect(isBodyChildOwnedByDialog(dialog, portalRoot)).toBe(true);
  });

  it('does not consider an unrelated body child owned by a Dialog', () => {
    const dialog = createElement();
    const unrelated = createElement();

    expect(isBodyChildOwnedByDialog(dialog, unrelated)).toBe(false);
  });

  it('retains a portal registration until every registration handle is released', () => {
    const dialog = createElement();
    const portalRoot = createElement();

    const unregisterFirst = registerPortal(dialog, portalRoot);
    const unregisterSecond = registerPortal(dialog, portalRoot);

    expect(getRegisteredPortalRootCount()).toBe(1);
    expect(getOwnedPortalRoots(dialog)).toEqual([portalRoot]);

    unregisterFirst();

    expect(getRegisteredPortalRootCount()).toBe(1);
    expect(getOwnedPortalRoots(dialog)).toEqual([portalRoot]);

    unregisterSecond();

    expect(getRegisteredPortalRootCount()).toBe(0);
    expect(getOwnedPortalRoots(dialog)).toEqual([]);
  });

  it('makes portal cleanup handles idempotent', () => {
    const dialog = createElement();
    const portalRoot = createElement();

    const unregister = registerPortal(dialog, portalRoot);

    expect(getRegisteredPortalRootCount()).toBe(1);

    unregister();
    unregister();

    expect(getRegisteredPortalRootCount()).toBe(0);
  });

  it('ignores disconnected portal roots when resolving ownership', () => {
    const dialog = createElement();
    const portalRoot = createElement();

    registerPortal(dialog, portalRoot);

    expect(getOwnedPortalRoots(dialog)).toEqual([portalRoot]);

    portalRoot.remove();

    expect(getOwnedPortalRoots(dialog)).toEqual([]);
    expect(getRegisteredPortalRootCount()).toBe(0);
  });

  it('tracks multiple independently owned portal roots', () => {
    const firstDialog = createElement();
    const secondDialog = createElement();
    const firstPortal = createElement();
    const secondPortal = createElement();

    registerPortal(firstDialog, firstPortal);
    registerPortal(secondDialog, secondPortal);

    expect(getOwnedPortalRoots(firstDialog)).toEqual([firstPortal]);
    expect(getOwnedPortalRoots(secondDialog)).toEqual([secondPortal]);

    expect(hasOpenOverlayOwnedBy(firstDialog)).toBe(false);
    expect(getRegisteredPortalRootCount()).toBe(2);
  });

  it('reports open overlays owned by the supplied Dialog', () => {
    const dialog = createElement();
    const childOverlay = createElement();

    registerLayer(dialog, 'dialog');
    registerLayer(childOverlay, 'popover', dialog);

    expect(hasOpenOverlayOwnedBy(dialog)).toBe(true);

    const unrelatedDialog = createElement();

    expect(hasOpenOverlayOwnedBy(unrelatedDialog)).toBe(false);
  });
});
