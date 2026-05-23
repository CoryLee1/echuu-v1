import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AssetTile } from './AssetTile';

describe('AssetTile', () => {
  it('renders name', () => {
    render(<AssetTile id="x" name="cory.vrm" kind="character" />);
    expect(screen.getByText('cory.vrm')).toBeInTheDocument();
  });

  it('calls onSelect on click', () => {
    const onSelect = vi.fn();
    render(<AssetTile id="x" name="cory.vrm" kind="character" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onSelect).toHaveBeenCalled();
  });
});
