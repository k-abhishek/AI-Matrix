import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Brain, SlidersHorizontal } from 'lucide-react';
import { FloatingTabs, type FloatingTabItem } from '../components/ui/FloatingTabs';

const SETTINGS_TABS: FloatingTabItem<'preferences' | 'memory'>[] = [
  {
    id: 'preferences',
    label: 'Preferences',
    path: '/settings/preferences',
    icon: SlidersHorizontal,
  },
  {
    id: 'memory',
    label: 'Memory',
    path: '/settings/memory',
    icon: Brain,
  },
];

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
};

describe('FloatingTabs', () => {
  it('renders route-driven items and navigates between routes', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/settings/memory']}>
        <Routes>
          <Route
            path="/settings/*"
            element={
              <>
                <LocationDisplay />
                <FloatingTabs
                  items={SETTINGS_TABS}
                  defaultId="memory"
                  ariaLabel="Settings navigation"
                />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    const preferencesTab = screen.getByRole('tab', { name: /Preferences/i });
    const memoryTab = screen.getByRole('tab', { name: /Memory/i });

    expect(memoryTab).toHaveAttribute('aria-selected', 'true');
    expect(preferencesTab).toHaveAttribute('aria-selected', 'false');

    await user.click(preferencesTab);

    expect(screen.getByTestId('current-path')).toHaveTextContent('/settings/preferences');
    expect(preferencesTab).toHaveAttribute('aria-selected', 'true');
    expect(memoryTab).toHaveAttribute('aria-selected', 'false');

    await user.click(memoryTab);

    expect(screen.getByTestId('current-path')).toHaveTextContent('/settings/memory');
    expect(memoryTab).toHaveAttribute('aria-selected', 'true');
  });
});

describe('FloatingTabs', () => {
  it('supports custom items, controlled activeId, badges, disabled tabs, and onChange callbacks', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <MemoryRouter>
        <FloatingTabs
          ariaLabel="Workspace sections"
          orientation="horizontal"
          activeId="general"
          onChange={handleChange}
          items={[
            { id: 'general', label: 'General' },
            { id: 'members', label: 'Members', badge: <span>4</span> },
            { id: 'billing', label: 'Billing', disabled: true },
          ]}
        />
      </MemoryRouter>
    );

    const tablist = screen.getByRole('tablist');
    expect(tablist).toHaveAttribute('aria-orientation', 'horizontal');

    const generalTab = screen.getByRole('tab', { name: /General/i });
    const membersTab = screen.getByRole('tab', { name: /Members/i });
    const billingTab = screen.getByRole('tab', { name: /Billing/i });

    expect(generalTab).toHaveAttribute('aria-selected', 'true');
    expect(membersTab).toHaveTextContent('4');
    expect(billingTab).toBeDisabled();

    await user.click(membersTab);
    expect(handleChange).toHaveBeenCalledWith('members', expect.objectContaining({ id: 'members', label: 'Members' }));

    await user.click(billingTab);
    expect(handleChange).toHaveBeenCalledTimes(1);
  });
});
