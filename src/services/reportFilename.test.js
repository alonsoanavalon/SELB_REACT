import { buildReportFilename } from './reportFilename';

const study = { id: 4, name: 'Estudio 2026' };
const moment = { id: 9, begin: '2026-03-01T00:00:00.000Z', until: '2026-06-30T00:00:00.000Z' };
const name = (overrides) =>
  buildReportFilename({ instrumentId: '6', instrument: { id: 6, name: 'Corsi' }, study, moment, ...overrides });

test('the file is named test, study and moment', () => {
  expect(name()).toBe('Corsi-Estudio 2026-2026-03-01 a 2026-06-30.xlsx');
});

test('a moment without a real end only says when it starts', () => {
  expect(name({ moment: { ...moment, until: '2100-01-01' } })).toBe('Corsi-Estudio 2026-desde 2026-03-01.xlsx');
});

test('Corsi without examples is told apart from Corsi', () => {
  expect(name({ instrumentId: '100', instrument: undefined })).toBe(
    'Corsi (sin contar ejemplos)-Estudio 2026-2026-03-01 a 2026-06-30.xlsx'
  );
});

test('characters a file name cannot have are removed', () => {
  expect(name({ instrument: { name: ' Span: dígitos / orden? ' }, study: { id: 4, name: 'A/B "piloto"' } })).toBe(
    'Span dígitos orden-A B piloto-2026-03-01 a 2026-06-30.xlsx'
  );
});

test('without a usable name the number identifies the test and the study', () => {
  expect(name({ instrumentId: '31', instrument: { name: '???' }, study: { id: 4, name: '' } })).toBe(
    'Test 31-Estudio 4-2026-03-01 a 2026-06-30.xlsx'
  );
});
