import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StateBarCouncilSelect } from '@/components/state-bar-council-select';
import { stateBarCouncils } from '@/data/state-bar-councils';

afterEach(cleanup);

it('offers every council in the current Bar Council of India directory', () => {
  render(<StateBarCouncilSelect value="" onValueChange={vi.fn()} />);

  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });

  const listbox = screen.getByRole('listbox');
  expect(within(listbox).getAllByRole('option')).toHaveLength(24);
  for (const council of stateBarCouncils) {
    expect(within(listbox).getByRole('option', { name: council })).toBeTruthy();
  }
});

it('keeps a previously saved council visible while editing an older profile', () => {
  render(
    <StateBarCouncilSelect
      value="Legacy Bar Council Name"
      onValueChange={vi.fn()}
    />,
  );

  expect(screen.getByRole('combobox').textContent).toContain('Previously saved: Legacy Bar Council Name');
});
