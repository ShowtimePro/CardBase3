// The browser version (`npm run web`) shows made-up cards until it's connected to
// the user's project, then their real collection. The made-up cards live in memory
// only and are never saved or synced, so they can't reach a real collection.
// None of this runs in the phone app.
import { Platform } from 'react-native';

export const PREVIEW = Platform.OS === 'web';
/**
 * Where the real collection is saved. Browsers use their own name: an earlier preview saved
 * edited made-up cards under the phone's, and those must never be taken for real ones.
 */
export const collectionKey = (web) => (web ? 'cardbase.collection.browser.v1' : 'cardbase.collection.v1');

const card = (n, c) => ({ id: `sample-${n}`, category: 'sports', gradeCompany: 'Raw', autograph: 'none', quantity: 1, addedAt: `2026-12-${30 - n}T12:00:00.000Z`, ...c });
const priced = (marketValue, previousValue, marketCount, purchasePrice) => ({ marketValue, previousValue, marketCount, purchasePrice, marketUpdatedAt: '2026-12-31T12:00:00.000Z' });

// Made-up card art, drawn here so the preview shows pictures without using anyone's.
const art = (sky, ground, mark, kind = 'player') => ({ imageUrl: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350"><defs><linearGradient id="g" x2="0.4" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${ground}"/></linearGradient></defs><rect width="250" height="350" rx="10" fill="#f4f1ea"/><rect x="12" y="12" width="226" height="326" rx="6" fill="url(#g)"/><path d="M12 250L238 90V150L12 320Z" fill="${mark}" opacity=".35"/><path d="M12 210L238 50V70L12 236Z" fill="#fff" opacity=".22"/>${kind === 'player'
  ? `<path d="M52 300c6-70 34-94 73-94s67 24 73 94z" fill="${mark}"/><circle cx="125" cy="150" r="42" fill="#1d2330"/><path d="M80 142c4-36 24-50 46-50s42 14 44 50l26 6H80z" fill="${mark}"/>`
  : `<path d="M125 92l22 40 46-8-26 40 34 34-48 2-6 50-22-36-22 36-6-50-48-2 34-34-26-40 46 8z" fill="${mark}"/><circle cx="125" cy="168" r="20" fill="#fff" opacity=".85"/>`}<rect x="12" y="300" width="226" height="38" fill="#10141f" opacity=".82"/><rect x="28" y="314" width="112" height="9" rx="4" fill="#fff"/><rect x="190" y="314" width="32" height="9" rx="4" fill="${mark}"/></svg>`)}` });
const check = (raw, psa8, psa9, psa10) => ({ gradeCheck: { raw, psa8, psa9, psa10 } });

const SAMPLES = [
  card(0, { name: 'Sample Rookie', year: '2020', set: 'Example Chrome', cardNumber: '12', gradeCompany: 'PSA', gradeValue: '10', certNumber: '00000001', binder: 'Slabs', psaPop: { cert: '00000001', total: 1234, higher: 0 }, purchaseDate: '2025-03-02', ...priced(420, 395, 14, 180), ...art('#1f6fd6', '#0b2350', '#ffb62e') }),
  card(1, { name: 'Sample Quarterback', year: '2021', set: 'Example Prizm Silver', cardNumber: '301', gradeCompany: 'PSA', gradeValue: '9', autograph: 'graded', autoGrade: '10', certNumber: '00000002', binder: 'Slabs', purchaseDate: '2026-01-15', ...priced(1250.5, 1310, 6, 900), ...art('#c9d3df', '#5f6f86', '#d33a3a') }),
  card(2, { name: 'Sample Dragon', year: '1999', set: 'Example Base Set', cardNumber: '4/102', category: 'pokemon', purchaseDate: '2024-06-11', ...priced(85.25, 78, 22, 60), ...check(85.25, 190, 410, 1450), ...art('#ffcf6b', '#d9541e', '#7a1d12', 'creature') }),
  card(3, { name: 'Sample Shortstop With a Very Long Name to Check Wrapping', year: '2019', set: 'Example Update Series Anniversary Edition', cardNumber: 'US175', quantity: 4, purchaseDate: '2024-09-01', ...priced(12.4, 10.9, 30, 5), ...check(12.4, 14, 22, 60) }),
  card(4, { name: 'Sample Pitcher', year: '2022', set: 'Example Heritage', cardNumber: '88', autograph: 'auto' }),
  card(5, { name: 'Sample Centre', year: '2018', set: 'Example Select', cardNumber: '77', gradeCompany: 'BGS', gradeValue: '9.5', binder: 'Slabs', purchaseDate: '2025-11-20', ...priced(210, 240, 9, 225), ...art('#5b2a86', '#1b0f3b', '#3fd0c9') }),
  card(6, { name: 'Sample Sea Serpent', year: '2023', set: 'Example Ocean', cardNumber: '203', category: 'pokemon', purchaseDate: '2026-04-04', ...priced(164, 149.5, 41, 110), ...check(164, 120, 170, 360), ...art('#8fe3f2', '#16588f', '#0e2f63', 'creature') }),
  card(7, { name: 'Sample Rookie', year: '2020', set: 'Example Update', cardNumber: '250', purchaseDate: '2025-03-02', ...priced(38, 38, 18, 40), ...check(38, 45, 70, 240), ...art('#e85d3a', '#6e1423', '#ffd9a0') }),
];

/** A saved collection holding the made-up cards, with nothing waiting to send. */
export const previewCollection = (empty) => ({ ...empty, cards: Object.fromEntries(SAMPLES.map((c) => [c.id, c])) });

const daily = Array.from({ length: 200 }, (_, i) => ({
  date: new Date(Date.now() - (199 - i) * 86_400_000).toISOString().slice(0, 10),
  value: Math.round((1500 + i * 3.7 + Math.sin(i / 9) * 90 + Math.sin(i / 2.7) * 25) * 100) / 100, cost: 1535,
}));
/** Made-up watchlist, alerts, sales and grading, as the PC would send them. */
export const previewExtras = (empty) => ({
  ...empty,
  sections: {
    history: daily,
    watchlist: [
      { id: 'w1', query: '2021 Example Chrome Sample Guard #7', category: 'sports', gradeCompany: 'PSA', gradeValue: '10', value: 142, previousValue: 160, trend: [188, 180, 184, 171, 165, 160, 142] },
      { id: 'w2', query: 'Sample Fox 1999 Example Base #12', category: 'pokemon', gradeCompany: 'Raw', value: 64, previousValue: 61, trend: [50, 52, 55, 54, 58, 61, 64] },
      { id: 'w3', query: '2018 Example Update Sample Outfielder', category: 'sports', gradeCompany: 'BGS', gradeValue: '9.5' },
    ],
    alerts: [
      { id: 'a1', kind: 'watch', targetId: 'w1', label: 'Sample Guard PSA 10', direction: 'below', price: 150, createdAt: '2026-11-01', triggeredAt: '2026-12-29T12:00:00Z', triggeredValue: 142 },
      { id: 'a2', kind: 'watch', targetId: 'w2', label: 'Sample Fox Raw', direction: 'below', price: 60, createdAt: '2026-11-02' },
      { id: 'a3', kind: 'card', targetId: 'sample-0', label: 'Sample Rookie PSA 10', direction: 'above', price: 500, createdAt: '2026-11-03' },
    ],
    sales: [
      { id: 's1', cardId: 'gone-1', name: 'Sample Catcher', detail: '2020 · Example Chrome · PSA 9', quantity: 1, price: 95, fees: 17.6, cost: 40, date: '2026-12-20', platform: 'eBay' },
      { id: 's2', cardId: 'gone-2', name: 'Sample Turtle', detail: '1999 · Example Base · Raw', quantity: 2, price: 30, fees: 8, cost: 35, date: '2026-10-04', platform: 'TCGplayer' },
      { id: 's3', name: 'Sample Coach', detail: '2017 · Example Select · Raw', quantity: 1, price: 12, fees: 0, date: '2025-08-15', platform: 'Card show' },
    ],
    grading: [
      { id: 'g1', company: 'PSA', service: 'Value', status: 'sent', sentAt: '2026-11-20', items: [{ label: '2020 Example Update Sample Rookie #250' }, { label: '2023 Example Ocean Sample Sea Serpent #203' }] },
      { id: 'g2', company: 'SGC', status: 'returned', sentAt: '2026-07-01', returnedAt: '2026-08-02', items: [{ label: '2019 Example Chrome Sample Pitcher', result: '9.5' }] },
    ],
  },
});
