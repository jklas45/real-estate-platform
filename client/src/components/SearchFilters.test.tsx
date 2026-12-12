import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { createRef, useMemo, useState } from 'react';
import { SearchFilters } from './SearchFilters';
import { EMPTY_FILTERS, type FilterDraft, validateFilters } from '../lib/filters';

function Harness({ initial = EMPTY_FILTERS }: { initial?: FilterDraft }) {
  const [value, setValue] = useState(initial);
  const errors = useMemo(() => validateFilters(value), [value]);
  return (
    <>
      <SearchFilters
        value={value}
        errors={errors}
        onChange={(p) => setValue((v) => ({ ...v, ...p }))}
        onClear={() => setValue(EMPTY_FILTERS)}
      />
      <button type="button">After form</button>
    </>
  );
}

describe('SearchFilters', () => {
  it('has no axe violations, with and without errors', async () => {
    const { container, unmount } = render(<Harness />);
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    const withErrors = render(<Harness initial={{ ...EMPTY_FILTERS, minPrice: 'abc', maxPrice: '-1' }} />);
    expect(await axe(withErrors.container)).toHaveNoViolations();
  });

  it('is a search landmark named by its heading', () => {
    render(<Harness />);
    expect(screen.getByRole('search', { name: 'Search properties' })).toBeInTheDocument();
  });

  it('binds every control to an explicit <label for>', () => {
    render(<Harness />);
    for (const name of ['Keyword', 'Minimum price (USD)', 'Maximum price (USD)', 'Property type']) {
      const control = screen.getByLabelText(name);
      const label = document.querySelector(`label[for="${control.id}"]`);
      expect(label).not.toBeNull();
      expect(label).toHaveTextContent(name);
    }
  });

  it('ties hints to fields with aria-describedby', () => {
    render(<Harness />);
    expect(screen.getByLabelText('Keyword')).toHaveAccessibleDescription('City, street, ZIP code or title');
    expect(screen.getByLabelText('Minimum price (USD)')).toHaveAccessibleDescription(
      /Prices are whole dollars/,
    );
  });

  it('shows a described, programmatic error for invalid input', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const min = screen.getByLabelText('Minimum price (USD)');
    expect(min).not.toHaveAttribute('aria-invalid');
    await user.type(min, '12k');
    expect(min).toHaveAttribute('aria-invalid', 'true');
    expect(min).toHaveAccessibleDescription(/Minimum price must be a whole number/);
    await user.clear(min);
    expect(min).not.toHaveAttribute('aria-invalid');
  });

  it('flags a maximum below the minimum', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Minimum price (USD)'), '900000');
    await user.type(screen.getByLabelText('Maximum price (USD)'), '100000');
    const max = screen.getByLabelText('Maximum price (USD)');
    expect(max).toHaveAttribute('aria-invalid', 'true');
    expect(max).toHaveAccessibleDescription(/greater than or equal to the minimum/);
  });

  it('offers every property type in the select', () => {
    render(<Harness />);
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['All types', 'Single-family home', 'Condo', 'Townhouse']);
  });

  it('is fully keyboard operable in a logical order with no keyboard trap', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(screen.getByLabelText('Keyword')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Minimum price (USD)')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Maximum price (USD)')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Property type')).toHaveFocus();
    await user.selectOptions(screen.getByLabelText('Property type'), 'condo');
    expect(screen.getByLabelText('Property type')).toHaveValue('condo');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('Property type')).toHaveValue('all');
    await user.tab();
    expect(screen.getByRole('button', { name: 'After form' })).toHaveFocus();
  });

  it('never navigates away if the form is submitted', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    // With several fields and no submit button, browsers don't submit on Enter at all;
    // if anything does submit the form, the handler must still prevent a page reload.
    await user.type(screen.getByLabelText('Keyword'), 'Pasadena{Enter}');
    expect(screen.getByLabelText('Keyword')).toHaveValue('Pasadena');
    const notPrevented = fireEvent.submit(screen.getByRole('search'));
    expect(notPrevented).toBe(false);
  });

  it('forwards its ref to the first field so focus can return there', () => {
    const ref = createRef<HTMLInputElement>();
    render(<SearchFilters ref={ref} value={EMPTY_FILTERS} errors={{}} onChange={() => {}} onClear={() => {}} />);
    expect(ref.current).toBe(screen.getByLabelText('Keyword'));
  });
});
