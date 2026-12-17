import test from 'node:test';
import assert from 'node:assert/strict';
import { keccak256, selector, createAddress, decodeString, word } from '../core/evm.js';
import { selectorsOf, stripMetadata, fingerprint } from '../core/contract.js';
import { parseAddress, CHAINS, isDead } from '../core/chains.js';

test('keccak and selectors match known values', () => {
  assert.equal(keccak256(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(selector('transfer(address,uint256)'), 'a9059cbb');
  assert.equal(keccak256('a'.repeat(136)).length, 64);
});
test('CREATE address derivation finds the real PEPE contract', () => assert.equal(createAddress('0xfbfEaF0DA0F2fdE5c66dF570133aE35f3eB58c9A', 0), '0x6982508145454ce325ddbe47a25d4ec3d2311933'));
test('addresses are recognised inside links and pool ids are not mistaken for tokens', () => {
  assert.equal(parseAddress(' https://etherscan.io/token/0x6982508145454Ce325dDbE47a25d4ec3d2311933?a=1 '), '0x6982508145454Ce325dDbE47a25d4ec3d2311933');
  assert.equal(parseAddress('https://solscan.io/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'), 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
  assert.equal(parseAddress('0x' + 'ab'.repeat(32)), null);
  assert.equal(parseAddress('<script>'), null);
});
test('selectors are read on opcode boundaries only', () => {
  assert.deepEqual([...selectorsOf('0x6340c10f19' + '7f' + '63deadbeef'.padEnd(64, '0') + '00')], ['40c10f19']);
});
test('fingerprint ignores compiler metadata', () => {
  const body = '6001600255'; const meta = (x) => 'a264' + x.repeat(49) + '0033';
  assert.equal(stripMetadata('0x' + body + meta('aa')), body);
  assert.equal(fingerprint(body + meta('aa')), fingerprint(body + meta('bb')));
});
test('strings decode from both ABI encodings', () => {
  assert.equal(decodeString('0x' + word(32) + word(4) + '50455045'.padEnd(64, '0')), 'PEPE');
  assert.equal(decodeString('0x' + '4d4b52'.padEnd(64, '0')), 'MKR');
  assert.equal(decodeString('0x'), '');
});
test('every chain has what the engine needs', () => {
  for (const [k, c] of Object.entries(CHAINS)) {
    assert.ok(c.rpc.length >= 2, `${k} needs a fallback RPC`); assert.ok(c.gecko && c.goplus && c.explorer.tx && c.examples.length, k);
    if (c.family === 'evm') assert.ok(Number.isInteger(c.id), k);
  }
  assert.ok(isDead('0x000000000000000000000000000000000000dEaD'));
});
