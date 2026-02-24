import { STORES, getSheets } from '../../lib/sheets';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { store, tab, weekCol, date, giacenze, ordini } = req.body;
  // store: store id
  // tab: sheet name (supplier)
  // weekCol: which week pair (0=first, 1=second, etc.)
  // date: date string to put in header
  // giacenze: array of values
  // ordini: array of values

  if (!store || !STORES[store]) return res.status(400).json({ error: 'Invalid store' });
  if (!tab || weekCol === undefined) return res.status(400).json({ error: 'Missing params' });

  try {
    const sheets = getSheets();
    const spreadsheetId = STORES[store].sheetId;

    const giacCol = String.fromCharCode(66 + weekCol * 2); // B, D, F, H, J
    const ordCol = String.fromCharCode(67 + weekCol * 2);  // C, E, G, I, K

    const requests = [];

    // Write date in row 3 (merged header)
    if (date) {
      requests.push({
        range: `'${tab}'!${giacCol}3`,
        values: [[`DATA: ${date}`]],
      });
    }

    // Write giacenze starting row 5
    if (giacenze && giacenze.length > 0) {
      requests.push({
        range: `'${tab}'!${giacCol}5:${giacCol}${4 + giacenze.length}`,
        values: giacenze.map(v => [v === '' || v === null || v === undefined ? '' : v]),
      });
    }

    // Write ordini starting row 5
    if (ordini && ordini.length > 0) {
      requests.push({
        range: `'${tab}'!${ordCol}5:${ordCol}${4 + ordini.length}`,
        values: ordini.map(v => [v === '' || v === null || v === undefined ? '' : v]),
      });
    }

    if (requests.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: requests,
        },
      });
    }

    res.status(200).json({ success: true });
  } catch (err) {
    console.error('Save error:', err.message);
    res.status(500).json({ error: 'Failed to save', detail: err.message });
  }
}
