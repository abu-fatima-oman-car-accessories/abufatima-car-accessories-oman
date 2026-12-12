const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../billing-inventory-core.js');

test('rounds OMR calculations to three decimal places', () => {
  assert.equal(core.round3(1.2346), 1.235);
  assert.equal(core.lineTotal(1.5, 2.345), 3.518);
});
test('calculates invoice total from line items, not a user-supplied total', () => {
  assert.equal(core.calculate([
    { quantity: 2, unitPrice: 1.250 },
    { quantity: 1, unitPrice: 3.500 }
  ]), 6.000);
});
test('rejects zero and negative quantities', () => {
  assert.throws(() => core.lineTotal(0, 2), /greater than zero/);
  assert.throws(() => core.lineTotal(-1, 2), /greater than zero/);
});
test('rejects mismatched line totals', () => {
  assert.throws(() => core.validate([
    { productId: 'p1', quantity: 2, unitPrice: 1, lineTotal: 1 }
  ], [{ id: 'p1', name: 'Lamp', qty: 10 }]), /does not match/);
});
test('aggregates repeated product lines before checking available stock', () => {
  const products = [{ id: 'p1', name: 'Lamp', qty: 3 }];
  assert.throws(() => core.validate([
    { productId: 'p1', quantity: 2, unitPrice: 1 },
    { productId: 'p1', quantity: 2, unitPrice: 1 }
  ], products), /Insufficient stock/);
  assert.equal(core.validate([
    { productId: 'p1', quantity: 1, unitPrice: 1 },
    { productId: 'p1', quantity: 2, unitPrice: 1 }
  ], products).required.p1, 3);
});
test('rejects empty and excessive invoices', () => {
  assert.throws(() => core.calculate([]), /between 1 and 100/);
  assert.throws(() => core.calculate(Array.from({length:101},()=>({quantity:1,unitPrice:1}))), /between 1 and 100/);
});
