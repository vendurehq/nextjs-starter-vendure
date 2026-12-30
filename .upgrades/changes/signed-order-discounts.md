---
type: patch
areas:
  - account
  - tooling
---

## Intent

Show a promotion once with its original sign in the order detail view. A five-dollar discount previously appeared as --$5.00.

## Invariants

- Keep the signed amount with tax and the currency supplied by the order.
- Let the price formatter place the sign for the selected locale.
- Leave order totals and promotion calculations unchanged.

## Integration guidance

If you customize the account summary, remove any extra minus sign before the formatted discount. The cart and checkout already use the signed amount directly.

## Verification

- Open an order with a negative discount and compare the discount line with the cart.
- Check that the signed amount appears once and run the account regression test.
