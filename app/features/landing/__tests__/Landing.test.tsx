import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithBridge } from '@/test/renderWithBridge';

import { Landing } from '../Landing';

describe('Landing', () => {
  it('renders the app version and the runtime badge from the bridge', async () => {
    renderWithBridge(<Landing />);

    expect(screen.getByRole('heading', { name: 'Hello, World' })).toBeInTheDocument();
    expect(await screen.findByText(`Version ${__APP_VERSION__}`)).toBeInTheDocument();
    expect(screen.getByText('Browser preview')).toBeInTheDocument();
  });
});
