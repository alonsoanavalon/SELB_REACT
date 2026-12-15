import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { get } from 'idb-keyval';
import * as XLSX from 'xlsx';
import Excel from './Excel';

jest.mock('axios');
jest.mock('idb-keyval', () => ({ get: jest.fn() }));
jest.mock('react-alert', () => ({ useAlert: () => ({ show: jest.fn() }) }));
jest.mock('react-multi-select-component', () => ({
  MultiSelect: ({ options, onChange, labelledBy }) => (
    <button type="button" onClick={() => onChange(options)}>{`todos: ${labelledBy}`}</button>
  ),
}));
jest.mock('xlsx', () => ({
  utils: { book_new: jest.fn(), aoa_to_sheet: jest.fn(), book_append_sheet: jest.fn() },
  writeFile: jest.fn(),
}));

test('the downloaded report is named after the test, study and moment it was generated with', async () => {
  const store = {
    studies: [{ id: 1, name: 'Estudio' }],
    instruments: [{ id: 13, name: 'Torre de Londres' }],
    schools: [{ id: 5, name: 'Colegio' }],
    moments: [{ id: 9, study_id: 1, begin: '2026-01-01', until: '2026-12-31' }, { id: 10, study_id: 1, begin: '2027-01-01', until: '2027-12-31' }],
    courses: [],
  };
  get.mockImplementation(async (key) => store[key]);
  axios.post.mockResolvedValue({ data: [['a'], ['1']] });
  XLSX.utils.aoa_to_sheet.mockReturnValue({});

  render(<Excel />);
  fireEvent.change(await screen.findByLabelText('Estudio'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Momento'), { target: { value: '9' } });
  fireEvent.change(screen.getByLabelText('Instrumento'), { target: { value: '13' } });
  fireEvent.click(screen.getByText('todos: Colegios'));
  fireEvent.click(screen.getByText('Generar reporte'));
  await screen.findByText('Descargar XLSX');
  // Changing the moment afterwards does not rename the report already generated.
  fireEvent.change(screen.getByLabelText('Momento'), { target: { value: '10' } });
  fireEvent.click(screen.getByText('Descargar XLSX'));

  await waitFor(() => expect(XLSX.writeFile).toHaveBeenCalledTimes(1));
  expect(XLSX.writeFile.mock.calls[0][1]).toBe('Torre de Londres-Estudio-2026-01-01 a 2026-12-31.xlsx');
});
