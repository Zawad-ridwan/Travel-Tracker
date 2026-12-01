import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LANGUAGES, PHRASE_KEYS } from '@/data/phrasebook';
import { COUNTRY_FACTS } from '@/data/countryFacts';
import { CountryFactsTool } from './CountryFactsTool';
import { PhrasebookTool } from './PhrasebookTool';

function wrap(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe('country facts', () => {
  it('shows emergency numbers that can be tapped to call', () => {
    wrap(<CountryFactsTool section="emergency" />);
    // Visitors start with Bangladesh
    expect(screen.getByRole('link', { name: /999/ })).toHaveAttribute('href', 'tel:999');

    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'JP' } });
    expect(screen.getByRole('link', { name: /police.*110/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /119/ })).toHaveLength(2);
  });

  it('shows plug types and power', () => {
    wrap(<CountryFactsTool section="plugs" />);
    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'GB' } });
    expect(screen.getByText('⚡ 230 V, 50 Hz')).toBeInTheDocument();
    expect(screen.getByText('3 rectangular pins')).toBeInTheDocument();
  });

  it('has complete data for every country', () => {
    for (const [code, facts] of Object.entries(COUNTRY_FACTS)) {
      const e = facts.emergency;
      expect(facts.plugs.length, code).toBeGreaterThan(0);
      expect(Boolean(e.general || e.police), code).toBe(true);
      expect(facts.tipping.length, code).toBeGreaterThan(5);
    }
  });
});

describe('phrasebook', () => {
  it('has every phrase in every language', () => {
    for (const language of LANGUAGES) {
      for (const key of PHRASE_KEYS) {
        expect(language.phrases[key].text, `${language.name}: ${key}`).not.toBe('');
      }
    }
  });

  it('switches language', () => {
    wrap(<PhrasebookTool />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'ja' } });
    expect(screen.getByText('ありがとうございます')).toBeInTheDocument();
    expect(screen.getByText('Arigatō gozaimasu')).toBeInTheDocument();
  });
});
