import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HomePage from './page';

describe('Calendo home', () => {
  it('provides a single page heading, a focusable main target, and the organization timezone', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'A shared space for your next meeting.',
      }),
    ).toBeVisible();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1');
    expect(
      screen.getByText('All schedules use Vietnam time (UTC+7).'),
    ).toBeVisible();
  });
});
