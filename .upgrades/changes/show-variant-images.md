---
type: minor
areas:
  - account
  - cart
  - checkout
  - orders
  - products
  - tooling
---

## Intent

Show the image of the chosen variant. When the customer chooses a color, the gallery goes to the image of that color. The cart, the order summary, the confirmation and the order in the account show the image of the variant which was bought.

## Invariants

- The gallery has the images of the product, followed by those of its variants. An image in several lists appears once.
- The gallery goes to an image when all variants with the chosen options share it as their featured image. So one option can be enough.
- Options without an image of their own leave the gallery where it is. The customer can always browse all images.
- A variant without a featured image has the one of its product in the cart and in orders.
- The gallery works with the keyboard and on a touch screen.

## Integration guidance

- Query `featuredAsset` and `assets` of the variants in `GetProductDetailQuery`, and `featuredAsset` of `productVariant` in the queries of the cart, the checkout and the orders.
- `ProductDetail` renders the gallery and `ProductInfo`, and owns the selected options. Move your changes to the two columns of the product page there. `ProductInfo` now gets `selectedOptions` and `onSelectedOptionsChange` instead of `searchParams`.
- Use `getVariantImage()` of `src/features/products/product-images.ts` where you show an order line.
- Add the messages `image`, `showImage`, `previousImage` and `nextImage` in your languages.

## Verification

- Open a product whose variants have images. Choose a color before a size, and open a link with the color in its query.
- Browse the images with the keyboard and on a phone.
- Check the image in the cart, the checkout, the confirmation and the order in the account.
