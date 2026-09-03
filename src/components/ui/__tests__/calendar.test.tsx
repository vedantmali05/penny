import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Calendar } from '../calendar';
import { DatePicker } from '../date-picker';

describe('Calendar and DatePicker components', () => {
  it('renders Calendar component cleanly', () => {
    const testDate = new Date(2026, 7, 30); // August 30, 2026
    const { container } = render(
      <Calendar mode="single" selected={testDate} defaultMonth={testDate} />
    );

    expect(container).toBeTruthy();
    expect(screen.getByText('August 2026')).toBeInTheDocument();
    expect(screen.getAllByText('30').length).toBeGreaterThan(0);
  });

  it('renders DatePicker component cleanly and handles props', () => {
    const handleDateChange = vi.fn();
    const testTimestamp = new Date(2026, 7, 30).getTime();

    render(
      <DatePicker timestamp={testTimestamp} onChange={handleDateChange} />
    );

    expect(screen.getByDisplayValue(/August 30, 2026|Aug 30, 2026/i)).toBeInTheDocument();
  });
});
