import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithBridge } from '@/test/renderWithBridge';

import { App } from '../App';

describe('App', () => {
  it('renders the landing page with the items panel', async () => {
    renderWithBridge(<App />, { seed: [{ title: 'Seeded item' }] });

    expect(screen.getByRole('heading', { name: 'Hello, World' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Items' })).toBeInTheDocument();
    expect(await screen.findByRole('checkbox', { name: 'Seeded item' })).toBeInTheDocument();
  });
});
