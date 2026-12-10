import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import StudySelector from './StudySelector';

const studies = [
  { id: 1, name: 'Estudio 2025', year: '2025' },
  { id: 2, name: 'Estudio 2026', year: '2026' },
];

describe('StudySelector', () => {
  test('lists the active studies and returns the chosen one', () => {
    const onSelect = jest.fn();
    render(<StudySelector studies={studies} blocking onSelect={onSelect} />);
    expect(screen.getByText('Selecciona el estudio de esta tablet')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Estudio'), { target: { value: '2' } });
    fireEvent.click(screen.getByText('Guardar estudio'));
    expect(onSelect).toHaveBeenCalledWith(studies[1]);
  });

  test('cannot save without choosing and a blocking selector has no cancel', () => {
    const onSelect = jest.fn();
    render(<StudySelector studies={studies} blocking onSelect={onSelect} />);
    expect(screen.getByText('Guardar estudio')).toBeDisabled();
    expect(screen.queryByText('Cancelar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Guardar estudio'));
    expect(onSelect).not.toHaveBeenCalled();
  });

  test('a non blocking selector starts on the current study and can be cancelled', () => {
    const onCancel = jest.fn();
    render(<StudySelector studies={studies} current={{ studyId: 1 }} onSelect={jest.fn()} onCancel={onCancel} />);
    expect(screen.getByLabelText('Estudio').value).toBe('1');
    fireEvent.click(screen.getByText('Cancelar'));
    expect(onCancel).toHaveBeenCalled();
  });

  test('explains when there are no active studies', () => {
    render(<StudySelector studies={[]} blocking onSelect={jest.fn()} />);
    expect(screen.getByText(/No hay estudios activos/)).toBeInTheDocument();
  });
});
