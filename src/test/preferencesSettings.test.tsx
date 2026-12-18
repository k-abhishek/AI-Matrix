import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { UserSettingsPage } from '../pages/UserSettingsPage';
import { useUserStore } from '../store/userStore';
import { I18nProvider } from '../i18n/I18nProvider';

describe('PreferencesSettingsSection', () => {
  beforeEach(() => {
    useUserStore.getState().resetSettings();
    if (!HTMLElement.prototype.hasPointerCapture) {
      HTMLElement.prototype.hasPointerCapture = () => false;
    }
    if (!HTMLElement.prototype.releasePointerCapture) {
      HTMLElement.prototype.releasePointerCapture = () => {};
    }
    if (!HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = () => {};
    }
  });

  it('renders divided Language & Locale and Appearance sections and updates store', async () => {
    const user = userEvent.setup();

    render(
      <I18nProvider>
        <MemoryRouter initialEntries={['/settings/preferences']}>
          <UserSettingsPage />
        </MemoryRouter>
      </I18nProvider>
    );

    expect(screen.getByText('Language & Locale')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();

    const localeTrigger = screen.getByRole('combobox', { name: /Locale/i });
    expect(localeTrigger).toHaveTextContent('English (United States)');

    await user.click(localeTrigger);
    await user.click(screen.getByRole('option', { name: /Hindi/i }));

    expect(useUserStore.getState().settings.locale).toBe('hi-IN');

    const darkRadio = screen.getByRole('radio', { name: /Dark|डार्क/i });
    await user.click(darkRadio);

    expect(useUserStore.getState().settings.theme).toBe('dark');
    expect(darkRadio).toHaveAttribute('aria-checked', 'true');
  });
});
