import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { BridgeError } from '@/bridge';
import { renderWithBridge } from '@/test/renderWithBridge';

import { ItemsPanel } from '../ItemsPanel';

const EMPTY_MESSAGE = 'No items yet. Add your first one above.';

describe('ItemsPanel', () => {
  it('shows the empty state when there are no items', async () => {
    renderWithBridge(<ItemsPanel />);

    expect(await screen.findByText(EMPTY_MESSAGE)).toBeInTheDocument();
  });

  it('adds an item from the form and clears the input', async () => {
    const user = userEvent.setup();
    renderWithBridge(<ItemsPanel />);
    await screen.findByText(EMPTY_MESSAGE);

    await user.type(screen.getByLabelText('New item'), '  Write the docs  ');
    await user.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByRole('checkbox', { name: 'Write the docs' })).not.toBeChecked();
    expect(screen.getByLabelText('New item')).toHaveValue('');
  });

  it('keeps the add button disabled for a blank title', async () => {
    const user = userEvent.setup();
    renderWithBridge(<ItemsPanel />);
    await screen.findByText(EMPTY_MESSAGE);

    await user.type(screen.getByLabelText('New item'), '   ');

    expect(screen.getByRole('button', { name: 'Add item' })).toBeDisabled();
  });

  it('toggles an item as done', async () => {
    const user = userEvent.setup();
    renderWithBridge(<ItemsPanel />, { seed: [{ title: 'Ship it' }] });

    await user.click(await screen.findByRole('checkbox', { name: 'Ship it' }));

    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: 'Ship it' })).toBeChecked();
    });
  });

  it('edits an item inline and saves the new title', async () => {
    const user = userEvent.setup();
    renderWithBridge(<ItemsPanel />, { seed: [{ title: 'Old title', notes: 'old notes' }] });

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const titleField = screen.getByLabelText('Title');
    await user.clear(titleField);
    await user.type(titleField, 'New title');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('checkbox', { name: 'New title' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Old title' })).not.toBeInTheDocument();
  });

  it('deletes an item and returns to the empty state', async () => {
    const user = userEvent.setup();
    renderWithBridge(<ItemsPanel />, { seed: [{ title: 'Temporary' }] });

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(await screen.findByText(EMPTY_MESSAGE)).toBeInTheDocument();
  });

  it('shows a bridge error in an alert region', async () => {
    const user = userEvent.setup();
    const { bridge } = renderWithBridge(<ItemsPanel />);
    await screen.findByText(EMPTY_MESSAGE);
    vi.spyOn(bridge.items, 'create').mockRejectedValueOnce(
      new BridgeError('storage', 'disk is full'),
    );

    await user.type(screen.getByLabelText('New item'), 'Will fail');
    await user.click(screen.getByRole('button', { name: 'Add item' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('disk is full');
  });
});
