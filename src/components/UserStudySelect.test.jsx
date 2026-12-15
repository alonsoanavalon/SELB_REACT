import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import UserStudySelect from './UserStudySelect';

const studies = [
  { id: 1, name: 'Estudio 2025', year: '2025', active: '1' },
  { id: 2, name: 'Estudio 2026', year: '2026', active: '1' },
  { id: 3, name: 'Cerrado', year: '2020', active: '0' },
];
const user = { id: 7, name: 'Eva', surname: 'Uno', role: 'Evaluator', currentStudy: { id: 1, name: 'Estudio 2025', year: '2025' } };

beforeEach(() => {
  window.confirm = jest.fn(() => true);
});

test('shows the current study and offers only active ones', () => {
  render(<UserStudySelect user={user} studies={studies} onAssign={jest.fn()} />);
  expect(screen.getByLabelText('Estudio de Eva Uno')).toHaveValue('1');
  expect(screen.queryByText('Cerrado (2020)')).not.toBeInTheDocument();
});

test('assigns only after confirming', () => {
  const onAssign = jest.fn();
  render(<UserStudySelect user={user} studies={studies} onAssign={onAssign} />);
  const select = screen.getByLabelText('Estudio de Eva Uno');
  window.confirm.mockReturnValueOnce(false);
  fireEvent.change(select, { target: { value: '2' } });
  expect(onAssign).not.toHaveBeenCalled();
  fireEvent.change(select, { target: { value: '2' } });
  expect(window.confirm.mock.calls[1][0]).toMatch(/Eva Uno.*Estudio 2026 \(2026\)/);
  expect(onAssign).toHaveBeenCalledWith(user, 2);
});

test('a user without study shows it and other roles have no selector', () => {
  const { rerender } = render(<UserStudySelect user={{ ...user, currentStudy: null }} studies={studies} onAssign={jest.fn()} />);
  expect(screen.getByLabelText('Estudio de Eva Uno')).toHaveDisplayValue('Sin estudio');
  rerender(<UserStudySelect user={{ ...user, role: 'Parent' }} studies={studies} onAssign={jest.fn()} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
