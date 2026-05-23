import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLibraryStore } from '../store/useLibraryStore';
import { LabLibrary } from './LabLibrary';

describe('LabLibrary', () => {
  beforeEach(() => {
    useLibraryStore.getState().reset();
  });

  it('renders character tab by default', () => {
    render(<LabLibrary />);
    expect(screen.getByText('corynorootbone.vrm')).toBeInTheDocument();
    expect(screen.getByText('Drop VRM/GLB files or click to import')).toBeInTheDocument();
  });
});
