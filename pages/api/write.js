import { STORES, getSheets } from '../../lib/sheets';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { store, tab, column, values } = req.body;
  // store: store id
  // tab: sheet name (supplier)
  // column: column letter (e.g. "B" for first giacenza, "C" for first ordine)
  // values: array of values for each product row

  if (!store || !STORES[store]) return res.status(400).json({ error: 'Invalid store' });
  if (!tab || !column || !values) return res.status(400).json({ error: 'Missing tab, column, or values' });

  try {
    const sheets = getSheets();
    const spreadsheetId = STORES[store].sheetId;

    // Write values starting from row 5 (products start at row 5)
    const range = `'${tab}'!${column}5:${column}${4 + values.length}`;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: values.map(v => [v]) },
    });

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('Write error:', err.message);
    res.status(500).json({ error: 'Failed to write', detail: err.message });
  }
}
