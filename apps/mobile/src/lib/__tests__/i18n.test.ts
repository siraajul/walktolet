/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';

import { BN } from '@/lib/bn';
import { applyLanguage, plural, t, taka } from '@/lib/i18n';
import { formatRentShort, LISTINGS, toFeatureCollection } from '@/lib/listings';
import { placeName } from '@/lib/places';

const SOURCE = join(__dirname, '../..');

/** Place names reach `t` as values, so the source never spells them out. */
const NAMES = ['Dhaka', 'Lalbagh'];

/** The server's sentences reach `t` through readableError. These never reach the app. */
const NOT_FOR_THE_APP = ['That account is not an admin.', 'That search did not make sense.', 'Nothing here.'];

function serverSentences(): string[] {
  const folder = join(SOURCE, '../../api/src');
  const source = readdirSync(folder).map((file) => readFileSync(join(folder, file), 'utf8')).join('\n');
  const said = [
    ...source.matchAll(/Problem\(\d+, '([^']+)'/g),
    ...source.matchAll(/'((?:Enter|Use|Another account|Something) [^']+\.)'/g),
  ].map(([, sentence]) => sentence);
  return said.filter((sentence) => !NOT_FOR_THE_APP.includes(sentence));
}

/** Every sentence handed to t(), msg() or plural() anywhere in the app. */
function sentences(): Set<string> {
  const found = new Set<string>();
  const collect = (node: ts.Expression | undefined) => {
    if (!node) return;
    if (ts.isStringLiteralLike(node)) found.add(node.text);
    if (ts.isConditionalExpression(node)) {
      collect(node.whenTrue);
      collect(node.whenFalse);
    }
  };
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__') walk(path);
      } else if (/\.tsx?$/.test(entry.name)) {
        const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
        const visit = (node: ts.Node) => {
          if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
            if (/^(t|msg)$/.test(node.expression.text)) collect(node.arguments[0]);
            if (node.expression.text === 'plural') node.arguments.slice(1).forEach(collect);
          }
          ts.forEachChild(node, visit);
        };
        visit(file);
      }
    }
  };
  walk(SOURCE);
  return found;
}

afterEach(() => applyLanguage('en'));

describe('the Bangla dictionary', () => {
  const used = new Set([...sentences(), ...serverSentences()]);

  it('has every sentence in the app', () => {
    expect([...used].filter((sentence) => !(sentence in BN))).toEqual([]);
  });

  it('has nothing the app no longer says', () => {
    expect(Object.keys(BN).filter((key) => !used.has(key) && !NAMES.includes(key))).toEqual([]);
  });

  it('keeps every blank that has to be filled in', () => {
    const blanks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.entries(BN).filter(([en, bn]) => blanks(en) !== blanks(bn))).toEqual([]);
  });
});

describe('in Bangla', () => {
  beforeEach(() => applyLanguage('bn'));

  it('writes numbers in Bangla, grouped in lakhs', () => {
    expect(taka(125000)).toBe('৳১,২৫,০০০');
    expect(plural(3, '{n} flat', '{n} flats')).toBe('৩টি ফ্ল্যাট');
    expect(formatRentShort(42000)).toBe('৪২ হাজার');
  });

  it('leaves text values alone, so an email survives', () => {
    expect(t('Call {name}', { name: 'rahim2@example.com' })).toContain('rahim2@example.com');
  });

  it('translates the neighbourhood and keeps the rest', () => {
    expect(placeName('Dhanmondi 27')).toBe('ধানমন্ডি ২৭');
    expect(placeName('Uttara Sector 7')).toBe('উত্তরা সেক্টর ৭');
    expect(placeName('BUET')).toBe('বুয়েট');
    expect(placeName('Kallyanpur')).toBe('Kallyanpur');
  });

  it('keeps labels the map engine draws in Latin, which its font has', () => {
    expect(toFeatureCollection(LISTINGS).features[0].properties.label).toBe('৳42k');
  });
});
