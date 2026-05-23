import { beforeEach, describe, expect, it } from 'vitest';
import { useLibraryStore } from './useLibraryStore';

describe('useLibraryStore', () => {
  beforeEach(() => {
    useLibraryStore.getState().reset();
  });

  it('starts with defaults', () => {
    const { animations, characters } = useLibraryStore.getState();
    expect(characters.length).toBeGreaterThan(0);
    expect(animations.length).toBeGreaterThan(0);
  });

  it('addCharacter appends to characters', () => {
    const before = useLibraryStore.getState().characters.length;
    useLibraryStore.getState().addCharacter({ id: 'x', name: 'x.vrm', url: 'blob:x' });
    expect(useLibraryStore.getState().characters.length).toBe(before + 1);
  });

  it('addAnimation appends to animations', () => {
    const before = useLibraryStore.getState().animations.length;
    useLibraryStore.getState().addAnimation({ id: 'y', name: 'y.fbx', url: 'blob:y' });
    expect(useLibraryStore.getState().animations.length).toBe(before + 1);
  });

  it('removeCharacter / removeAnimation remove by id', () => {
    useLibraryStore.getState().addCharacter({ id: 'z', name: 'z.vrm', url: 'blob:z' });
    useLibraryStore.getState().addAnimation({ id: 'z-fbx', name: 'z.fbx', url: 'blob:z-fbx' });
    useLibraryStore.getState().removeCharacter('z');
    useLibraryStore.getState().removeAnimation('z-fbx');
    expect(useLibraryStore.getState().characters.find((character) => character.id === 'z')).toBeUndefined();
    expect(useLibraryStore.getState().animations.find((animation) => animation.id === 'z-fbx')).toBeUndefined();
  });

  it('reorderAnimation moves item between positions', () => {
    useLibraryStore.getState().addAnimation({ id: 'second', name: 'second.fbx', url: 'blob:second' });
    const before = useLibraryStore.getState().animations.map((animation) => animation.id);
    useLibraryStore.getState().reorderAnimation(0, 1);
    const after = useLibraryStore.getState().animations.map((animation) => animation.id);
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
  });
});
