import { google } from 'googleapis';

const STORES = {
  dolcecrema: { name: 'Dolcecrema', sheetId: process.env.SHEET_DOLCECREMA },
  camelia_sassuolo: { name: 'Camelia Sassuolo', sheetId: process.env.SHEET_CAMELIA_SASSUOLO },
  camelia_castelnuovo: { name: 'Camelia Castelnuovo', sheetId: process.env.SHEET_CAMELIA_CASTELNUOVO },
};

function getAuth() {
  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
}

function getSheets() {
  return google.sheets({ version: 'v4', auth: getAuth() });
}

export { STORES, getSheets };
