// The browser version (`npm run web`) is only for looking at the screens on a
// computer. It starts with made-up cards and never syncs, so those cards can't
// reach a real collection. Nothing here runs in the phone app.
import { Platform } from 'react-native';

export const PREVIEW = Platform.OS === 'web';
export const PREVIEW_NO_SYNC = 'This is the browser preview, with made-up cards. It doesn’t sync. Use the phone app to pair with your PC.';

const card = (n, c) => ({ id: `sample-${n}`, category: 'sports', gradeCompany: 'Raw', autograph: 'none', quantity: 1, addedAt: `2026-12-${30 - n}T12:00:00.000Z`, ...c });
const priced = (marketValue, previousValue, marketCount, purchasePrice) => ({ marketValue, previousValue, marketCount, purchasePrice, marketUpdatedAt: '2026-12-31T12:00:00.000Z' });

const SAMPLES = [
  card(0, { name: 'Sample Rookie', year: '2020', set: 'Example Chrome', cardNumber: '12', gradeCompany: 'PSA', gradeValue: '10', certNumber: '00000001', psaPop: { cert: '00000001', total: 1234, higher: 0 }, ...priced(420, 395, 14, 180) }),
  card(1, { name: 'Sample Quarterback', year: '2021', set: 'Example Prizm Silver', cardNumber: '301', gradeCompany: 'PSA', gradeValue: '9', autograph: 'graded', autoGrade: '10', certNumber: '00000002', ...priced(1250.5, 1310, 6, 900) }),
  card(2, { name: 'Sample Dragon', year: '1999', set: 'Example Base Set', cardNumber: '4/102', category: 'pokemon', ...priced(85.25, 85.25, 22, 60) }),
  card(3, { name: 'Sample Shortstop With a Very Long Name to Check Wrapping', year: '2019', set: 'Example Update Series Anniversary Edition', cardNumber: 'US175', quantity: 4, ...priced(12.4, 10.9, 30, 5) }),
  card(4, { name: 'Sample Pitcher', year: '2022', set: 'Example Heritage', cardNumber: '88', autograph: 'auto' }),
  card(5, { name: 'Sample Centre', year: '2018', set: 'Example Select', cardNumber: '77', gradeCompany: 'BGS', gradeValue: '9.5', ...priced(210, 240, 9, 225) }),
];

/** A saved collection holding the made-up cards, with nothing waiting to send. */
export const previewCollection = (empty) => ({ ...empty, cards: Object.fromEntries(SAMPLES.map((c) => [c.id, c])) });
