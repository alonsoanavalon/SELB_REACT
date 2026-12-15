const CORSI_WITHOUT_EXAMPLES = '100';
// Moments still open are stored with this end date (Admin v1 default).
const OPEN_MOMENT_YEAR = 2100;

// Windows does not accept these characters in a file name.
const toSafeName = (name) =>
  String(name || '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const momentLabel = (moment) => {
  const begin = String(moment.begin).slice(0, 10);
  const until = String(moment.until).slice(0, 10);
  return Number(until.slice(0, 4)) >= OPEN_MOMENT_YEAR ? `desde ${begin}` : `${begin} a ${until}`;
};

// Test-Estudio-Momento.xlsx. Moments have no name, so their dates are used, as
// in the selector.
export function buildReportFilename({ instrumentId, instrument, study, moment }) {
  const test =
    String(instrumentId) === CORSI_WITHOUT_EXAMPLES ? 'Corsi (sin contar ejemplos)' : toSafeName(instrument && instrument.name);
  return `${[
    test || `Test ${instrumentId}`,
    toSafeName(study.name) || `Estudio ${study.id}`,
    momentLabel(moment),
  ].join('-')}.xlsx`;
}
