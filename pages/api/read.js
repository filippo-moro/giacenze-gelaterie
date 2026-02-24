import { STORES, getSheets } from '../../lib/sheets';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { store, tab } = req.query;
  if (!store || !STORES[store]) return res.status(400).json({ error: 'Invalid store' });

  try {
    const sheets = getSheets();
    const spreadsheetId = STORES[store].sheetId;

    // Get spreadsheet metadata to find all sheet names
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties.title' });
    const sheetNames = meta.data.sheets.map(s => s.properties.title).filter(n => n !== 'RIEPILOGO');

    // If specific tab requested, only fetch that one
    const tabsToFetch = tab ? sheetNames.filter(n => n === tab) : sheetNames;

    const result = {};
    for (const sheetName of tabsToFetch) {
      const range = `'${sheetName}'!A1:Z100`;
      const response = await sheets.spreadsheets.values.get({ spreadsheetId, range });
      const rows = response.data.values || [];
      result[sheetName] = rows;
    }

    res.status(200).json({ store: STORES[store].name, sheets: result });
  } catch (err) {
    console.error('Read error:', err.message);
    res.status(500).json({ error: 'Failed to read sheet', detail: err.message });
  }
}
