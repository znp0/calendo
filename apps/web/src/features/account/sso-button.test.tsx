import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { startSso } from '@/features/account/sso-api';
import { SsoButton } from '@/features/account/sso-button';
import { getSsoNotice } from '@/features/account/sso-notice';

vi.mock('@/features/account/sso-api', () => ({ startSso: vi.fn() }));

describe('SSO controls', () => {
  it('prevents duplicate starts while redirecting to the provider', async () => {
    vi.mocked(startSso).mockImplementationOnce(() => new Promise(() => {}));
    render(<SsoButton />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with SSO' }));
    expect(
      await screen.findByRole('button', { name: 'Opening SSO…' }),
    ).toBeDisabled();
    expect(startSso).toHaveBeenCalledWith(false);
  });

  it('shows an actionable failure and lets users retry connecting an account', async () => {
    vi.mocked(startSso).mockRejectedValueOnce(
      new Error('private-provider-error'),
    );
    render(<SsoButton linking />);
    fireEvent.click(screen.getByRole('button', { name: 'Connect SSO' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'SSO is unavailable. Try again later.',
    );
    expect(screen.getByRole('button', { name: 'Connect SSO' })).toBeEnabled();
    expect(startSso).toHaveBeenCalledWith(true);
  });

  it('accepts only predefined callback notices', () => {
    expect(getSsoNotice('<script>provider detail</script>')).toBeUndefined();
    expect(getSsoNotice(['sso-connected'])).toBeUndefined();
    expect(getSsoNotice('sso-unconnected')).toContain(
      'Sign in with your Calendo password',
    );
  });
});
