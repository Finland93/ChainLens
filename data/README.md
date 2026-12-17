# Reviewed data

- `manual-flags.json`: flags added after reviewing a report. Keys are `chain:address`, with EVM addresses in lower case.
- `appeals.json`: wallets that must not be published, as `{ "wallet": "chain:address", "reason": "..." }`.

```json
{ "base:0xabc...": [{ "type": "CONFIRMED_RUG", "token": "0x...", "tx": "0x...", "at": 1790000000000, "detail": "NAME: what the transaction shows" }] }
```
