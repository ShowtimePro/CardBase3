import { editPatch, gradeText } from '../src/sync/cardModel';
import { addCard, emptyLocal, rowsToPush, updateCard } from '../src/sync/syncCore';

const card = {
  id: 'c1', name: 'Made-up Rookie', year: '2020', set: 'Test Set', cardNumber: '12', category: 'sports',
  gradeCompany: 'PSA', gradeValue: '9', certNumber: '12345678', quantity: 1, autograph: 'none',
  marketValue: 90, previousValue: 85, marketSource: 'sold', history: [{ date: '2026-12-01', value: 85 }], addedAt: '2026-01-01',
};
const formOf = (c, extra = {}) => ({
  name: c.name, set: c.set, year: c.year, cardNumber: c.cardNumber, gradeValue: gradeText(c), certNumber: c.certNumber, notes: '', quantity: String(c.quantity), autograph: c.autograph, autoGrade: '', ...extra,
});

describe('editing a card on the phone', () => {
  it('changes nothing when nothing was changed', () => {
    expect(editPatch(card, formOf(card))).toEqual({});
  });
  it('a quantity or notes change keeps the value', () => {
    expect(editPatch(card, formOf(card, { quantity: '3', notes: 'In the PC binder' }))).toEqual({ quantity: 3, notes: 'In the PC binder' });
  });
  it('a new grade clears the old value and history', () => {
    expect(editPatch(card, formOf(card, { gradeValue: 'PSA 10' }))).toEqual({
      gradeValue: '10', marketValue: undefined, previousValue: undefined, marketSource: undefined, history: [],
    });
  });
  it('keeps the grader when only a number is typed, and can make a card raw', () => {
    const bgs = { ...card, gradeCompany: 'BGS', gradeValue: '9' };
    const p = editPatch(bgs, formOf(card, { gradeValue: '9.5' }));
    expect(p).toMatchObject({ gradeValue: '9.5' });
    expect(p).not.toHaveProperty('gradeCompany'); // still BGS
    expect(editPatch(card, formOf(card, { gradeValue: '' }))).toMatchObject({ gradeCompany: 'Raw', gradeValue: undefined });
  });
  it('sets and clears an autograph', () => {
    expect(editPatch(card, formOf(card, { autograph: 'graded', autoGrade: '10' }))).toMatchObject({ autograph: 'graded', autoGrade: '10', marketValue: undefined });
    const signed = { ...card, autograph: 'graded', autoGrade: '10' };
    expect(editPatch(signed, formOf(signed, { autograph: 'none' }))).toMatchObject({ autograph: 'none', autoGrade: undefined });
  });
  it('a quantity is a whole number of at least 1', () => {
    expect(editPatch(card, formOf(card, { quantity: '0' }))).toEqual({});
    expect(editPatch(card, formOf(card, { quantity: '2.6' }))).toEqual({ quantity: 3 });
  });
  it('the edit is sent to the PC with the rest, without the cleared fields', () => {
    let local = addCard(emptyLocal(), card, new Date('2026-12-01T00:00:00Z'));
    local = updateCard(local, 'c1', editPatch(card, formOf(card, { gradeValue: 'PSA 10' })), new Date('2026-12-31T00:00:00Z'));
    const [row] = rowsToPush(local);
    const sent = JSON.parse(JSON.stringify(row.data));
    expect(sent).toMatchObject({ gradeValue: '10', name: 'Made-up Rookie' });
    expect(sent).not.toHaveProperty('marketValue');
    expect(row.modified_at).toBe('2026-12-31T00:00:00.000Z');
  });
});

describe('review fixes', () => {
  it('an older card with no autograph saved keeps its value when only notes change', () => {
    const old = { ...card };
    delete old.autograph;
    const form = formOf(old, { autograph: 'none', notes: 'New note' });
    expect(editPatch(old, form)).toEqual({ notes: 'New note' });
  });
  it('an older card whose name says Auto opens as Auto and isn’t changed by saving', () => {
    const signed = { ...card, name: 'Made-up Rookie Auto' };
    delete signed.autograph;
    expect(editPatch(signed, formOf(signed, { autograph: 'auto', quantity: '2' }))).toEqual({ quantity: 2 });
  });
  it('a grader with no number yet is kept when the grade isn’t touched', () => {
    const slab = { ...card, gradeCompany: 'BGS', gradeValue: undefined };
    expect(editPatch(slab, formOf(slab, { notes: 'x' }))).toEqual({ notes: 'x' });
  });
});

describe('picture links', () => {
  it('changing which card it is clears its picture link; a note doesn’t', () => {
    const linked = { ...card, imageUrl: 'https://x.example/a.jpg' };
    expect(editPatch(linked, formOf(linked, { gradeValue: 'PSA 10' }))).toHaveProperty('imageUrl', undefined);
    expect(editPatch(linked, formOf(linked, { notes: 'x' }))).toEqual({ notes: 'x' });
  });
});

describe('copies set on the PC', () => {
  const many = { id: 'm1', name: 'Made-up Common', gradeCompany: 'Raw', quantity: 1500 };
  it('keeps a count over 999 when something else is edited', () => {
    expect(editPatch(many, { name: 'Made-up Common (base)', year: '', set: '', cardNumber: '', gradeValue: '', certNumber: '', quantity: '1500', notes: '' }))
      .not.toHaveProperty('quantity');
  });
  it('still limits a count typed on the phone', () => {
    expect(editPatch(many, { name: 'Made-up Common', year: '', set: '', cardNumber: '', gradeValue: '', certNumber: '', quantity: '5000', notes: '' }).quantity).toBe(999);
  });
});
