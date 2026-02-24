import { STORES, getSheets } from '../../lib/sheets';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { store } = req.query;
  if (!store || !STORES[store]) return res.status(400).json({ error: 'Invalid store' });

  try {
    const sheets = getSheets();
    const spreadsheetId = STORES[store].sheetId;
    const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties.title' });
    const tabs = meta.data.sheets.map(s => s.properties.title).filter(n => n !== 'RIEPILOGO');

    res.status(200).json({ store: STORES[store].name, tabs });
  } catch (err) {
    console.error('Tabs error:', err.message);
    res.status(500).json({ error: 'Failed to get tabs', detail: err.message });
  }
}
