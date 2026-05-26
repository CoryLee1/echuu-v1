import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BlendshapeLibrary } from './BlendshapeLibrary';

describe('BlendshapeLibrary', () => {
  it('renders blendshape assets with strength and keyframe controls', () => {
    const onSelectName = vi.fn();
    const onValueChange = vi.fn();
    const onAddKeyframe = vi.fn();

    render(
      <BlendshapeLibrary
        options={['aa', 'ih', 'happy']}
        selectedName="aa"
        value={0.8}
        onSelectName={onSelectName}
        onValueChange={onValueChange}
        onAddKeyframe={onAddKeyframe}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'happy' }));
    expect(onSelectName).toHaveBeenCalledWith('happy');

    fireEvent.click(screen.getByRole('button', { name: 'K' }));
    expect(onAddKeyframe).toHaveBeenCalled();

    expect(screen.getAllByText('aa').length).toBeGreaterThan(0);
    expect(screen.getByText('ih')).toBeInTheDocument();
    expect(screen.getByText('happy')).toBeInTheDocument();
  });
});
