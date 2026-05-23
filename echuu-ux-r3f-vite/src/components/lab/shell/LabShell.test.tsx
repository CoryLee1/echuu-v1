import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LabShell } from './LabShell';

describe('LabShell', () => {
  it('renders all 5 slots', () => {
    render(
      <LabShell
        topbar={<div>TOPBAR</div>}
        library={<div>LIB</div>}
        viewport={<div>VP</div>}
        inspector={<div>INSP</div>}
        timeline={<div>TL</div>}
      />,
    );

    expect(screen.getByText('TOPBAR')).toBeInTheDocument();
    expect(screen.getByText('LIB')).toBeInTheDocument();
    expect(screen.getByText('VP')).toBeInTheDocument();
    expect(screen.getByText('INSP')).toBeInTheDocument();
    expect(screen.getByText('TL')).toBeInTheDocument();
  });
});
