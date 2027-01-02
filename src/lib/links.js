import { Linking } from 'react-native';
import { showMessage } from '../dialogs';
import { autoLabel } from '../recognition/autograph';

const EBAY_CATEGORY = { sports: '261328', pokemon: '183454' };
/** eBay's sold, completed listings for a card, newest first (opens in the browser). */
export function soldUrl(card) {
  const grade = card.gradeCompany && card.gradeCompany !== 'Raw' ? `${card.gradeCompany} ${card.gradeValue || ''}`.trim() : '';
  const words = card.searchOverride?.trim()
    || [card.year, card.set, card.name, card.cardNumber ? `#${String(card.cardNumber).replace(/^#/, '')}` : '', grade, autoLabel(card)].filter(Boolean).join(' ');
  const q = [['_nkw', words], ['LH_Sold', '1'], ['LH_Complete', '1'], ['_sop', '13']];
  if (EBAY_CATEGORY[card.category]) q.push(['_sacat', EBAY_CATEGORY[card.category]]);
  return `https://www.ebay.com/sch/i.html?${q.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

export const openLink = (url) => Linking.openURL(url).catch(() => showMessage('CardBase', 'Couldn’t open that page.'));
