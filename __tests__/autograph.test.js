import { autoFromText, autoLabel, scannedAutograph, withoutAutoGrade } from '../src/recognition/autograph';
import { buildCard, gradeLabel, parseGrade } from '../src/sync/cardModel';

describe('reading an autograph', () => {
  it('tells the three kinds apart', () => {
    expect(autoFromText('2020 Prizm Made-up Rookie')).toEqual({ autograph: 'none' });
    expect(autoFromText('2020 Prizm Made-up Rookie Auto')).toEqual({ autograph: 'auto' });
    expect(autoFromText('AUTOGRAPHED')).toEqual({ autograph: 'auto' });
    expect(autoFromText('GEM MT 10 AUTO 10')).toEqual({ autograph: 'graded', autoGrade: '10' });
    expect(autoFromText('PSA 9 Auto Grade 9.5')).toEqual({ autograph: 'graded', autoGrade: '9.5' });
    expect(autoFromText('Signed PSA 9/10')).toEqual({ autograph: 'graded', autoGrade: '10' });
  });
  it('isn’t fooled by "Auto 1st" or "5 of 25"', () => {
    expect(autoFromText('Bowman Auto 1st')).toEqual({ autograph: 'auto' });
    expect(autoFromText('Auto 5 of 25')).toEqual({ autograph: 'auto' });
  });
  it('labels it the way the desktop does', () => {
    expect(autoLabel({ autograph: 'none' })).toBe('');
    expect(autoLabel({ autograph: 'auto' })).toBe('Auto');
    expect(autoLabel({ autograph: 'graded', autoGrade: '10' })).toBe('Auto 10');
    expect(autoLabel({ autograph: 'graded' })).toBe('Auto graded');
  });
  it('takes the signature grade out before reading the card grade', () => {
    expect(withoutAutoGrade('GEM MT 10 AUTO 9')).not.toContain('9');
    expect(withoutAutoGrade('PSA 9/10 Auto')).toContain('PSA 9');
  });
});

describe('the card grade on a dual-graded label', () => {
  it('keeps the card grade, not the signature grade', () => {
    expect(parseGrade('PSA GEM MT 10 AUTO 9')).toEqual({ gradeCompany: 'PSA', gradeValue: '10' });
    expect(parseGrade('PSA 8 Auto Grade 10')).toEqual({ gradeCompany: 'PSA', gradeValue: '8' });
    expect(parseGrade('PSA 9/10 Signed')).toEqual({ gradeCompany: 'PSA', gradeValue: '9' });
    expect(parseGrade('PSA AUTHENTIC AUTO 10')).toEqual({ gradeCompany: 'PSA', gradeValue: 'Authentic' });
  });
});

describe('a scanned card’s autograph', () => {
  it('uses PSA’s own signature grade first', () => {
    expect(scannedAutograph({ autographGrade: '10', grade: { label: 'GEM MT 10' } }, [])).toEqual({ autograph: 'graded', autoGrade: '10' });
  });
  it('reads PSA’s variety, the grade wording and the label text', () => {
    expect(scannedAutograph({ name: 'Made-up Rookie', variety: 'Autograph' }, [])).toEqual({ autograph: 'auto' });
    expect(scannedAutograph({ grade: { label: 'GEM MT 10', value: 'AUTO 9' } }, [])).toEqual({ autograph: 'graded', autoGrade: '9' });
    expect(scannedAutograph({}, ['2021 BOWMAN CHROME', 'MADE-UP PROSPECT AUTO', 'GEM MT 10'])).toEqual({ autograph: 'auto' });
    expect(scannedAutograph({ name: 'Made-up Rookie' }, ['GEM MT 10'])).toEqual({ autograph: 'none' });
  });
  it('ignores a signature grade that isn’t a real one', () => {
    expect(scannedAutograph({ autographGrade: '11' }, [])).toEqual({ autograph: 'none' });
  });
});

describe('saving the autograph on a card', () => {
  const form = { name: 'Made-up Rookie', gradeValue: 'PSA GEM MT 10', certNumber: '12345678' };
  it('saves the choice in the desktop app’s shape', () => {
    expect(buildCard({ ...form, autograph: 'graded', autoGrade: '10' })).toMatchObject({ gradeCompany: 'PSA', gradeValue: '10', autograph: 'graded', autoGrade: '10' });
    expect(buildCard({ ...form, autograph: 'auto' })).toMatchObject({ autograph: 'auto' });
    expect(buildCard({ ...form, autograph: 'auto' })).not.toHaveProperty('autoGrade');
    expect(buildCard(form)).toMatchObject({ autograph: 'none' });
    expect(buildCard({ ...form, autograph: 'graded', autoGrade: 'nope' })).not.toHaveProperty('autoGrade');
  });
  it('shows it with the grade in My Cards', () => {
    expect(gradeLabel({ gradeCompany: 'PSA', gradeValue: '10', autograph: 'graded', autoGrade: '10' })).toBe('PSA 10 · Auto 10');
    expect(gradeLabel({ gradeCompany: 'Raw', autograph: 'auto' })).toBe('Raw · Auto');
    expect(gradeLabel({ gradeCompany: 'PSA', gradeValue: '9' })).toBe('PSA 9');
  });
});

import { parseLabel } from '../src/recognition/labelParser';
describe('reading a dual-graded label line', () => {
  it('takes the card grade, not the signature grade', () => {
    expect(parseLabel(['2021 BOWMAN CHROME', 'MADE-UP PROSPECT', 'GEM MT 10 AUTO 9', '12345678']).grade).toMatchObject({ value: '10' });
    expect(parseLabel(['2021 BOWMAN CHROME', 'MADE-UP PROSPECT', 'MINT 9 AUTO 10']).grade).toMatchObject({ value: '9' });
  });
});
