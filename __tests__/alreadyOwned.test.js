import { alreadyOwned } from '../src/sync/cardModel';

const owned = [
  { id: 'a', name: 'Made-up Rookie', year: '2020', set: 'Prizm', cardNumber: '12', gradeCompany: 'PSA', gradeValue: '10', certNumber: '12345678', quantity: 1 },
  { id: 'b', name: 'Made-up Veteran', year: '2019', set: 'Topps', cardNumber: '7', gradeCompany: 'Raw', quantity: 2 },
  { id: 'c', name: 'Made-up Veteran', year: '2019', set: 'Topps', cardNumber: '7', gradeCompany: 'Raw', quantity: 1, autograph: 'auto' },
];
const form = (extra) => ({ name: '', set: '', year: '', cardNumber: '', gradeValue: '', certNumber: '', ...extra });

describe('already in the collection?', () => {
  it('the same cert is the same slab', () => {
    expect(alreadyOwned(owned, form({ name: 'Anything', certNumber: '12345678', gradeValue: 'PSA 10' }))).toMatchObject({ slab: { id: 'a' }, copies: 0 });
  });
  it('counts copies of the same card, grade and autograph (any letter case)', () => {
    expect(alreadyOwned(owned, form({ name: 'made-up veteran', year: '2019', set: 'TOPPS', cardNumber: '7' }))).toEqual({ slab: null, copies: 2 });
    expect(alreadyOwned(owned, form({ name: 'Made-up Veteran', year: '2019', set: 'Topps', cardNumber: '7', autograph: 'auto' }))).toEqual({ slab: null, copies: 1 });
  });
  it('a different grade, a new cert or an empty name is not already owned', () => {
    expect(alreadyOwned(owned, form({ name: 'Made-up Rookie', year: '2020', set: 'Prizm', cardNumber: '12', gradeValue: 'PSA 9', certNumber: '99999999' }))).toEqual({ slab: null, copies: 0 });
    expect(alreadyOwned(owned, form({}))).toEqual({ slab: null, copies: 0 });
  });
});

describe('Pokémon printings', () => {
  it('a card saved with a printing isn’t counted as a copy (the form has no printing to compare)', () => {
    const cards = [{ id: 'r', name: 'Made-up Mon', set: 'Base', cardNumber: '4', gradeCompany: 'Raw', quantity: 1, pokemonVariant: 'reverseHolofoil' }];
    expect(alreadyOwned(cards, form({ name: 'Made-up Mon', set: 'Base', cardNumber: '4' }))).toEqual({ slab: null, copies: 0 });
  });
});
