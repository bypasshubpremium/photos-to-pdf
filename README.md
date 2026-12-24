# Photos to PDF

For when someone wants one PDF and you have a handful of photos of receipts, forms or pages.

Live: https://bypasshubpremium.github.io/photos-to-pdf/

Add the photos, or drop them on the page. Each one becomes a page. Put them in order with Up and Down, choose A4 paper or a page with the same shape as each photo, and press Save PDF.

## How it works

- On A4, each photo is centred with a margin and keeps its proportions. Wide photos get a sideways page.
- With "Same shape as each photo", there is no margin and the longer side of each page is as long as A4.
- Photos that carry a rotation flag come out the right way up.
- Each photo is saved as a JPEG at quality 0.9, at most 3508 pixels on its longer side (A4 at 300 dots per inch). Transparent areas become white.
- The photos' metadata (camera, date, location) is not carried into the PDF.
- The photos stay in the browser. The page's content policy blocks connections.

## Running it

    python -m http.server

Then open http://localhost:8000/. It has to be served: opening `index.html` as a file does not work.

## Tests

    npm test

No build and no dependencies. The tests check the page layout and the structure of the PDF file in Node, and read the page's source; they do not click through the page.

## What it does not do

- No text recognition: the PDF holds pictures, so you cannot search or select words in it.
- No cropping, rotating or straightening. Do that before adding a photo.
- It only takes pictures, not existing PDFs, and always names the file `photos.pdf`.
- It opens what your browser can open. HEIC from an iPhone usually does not open outside Safari.
- Very large batches are limited by the browser's memory.
- Tried in Chrome on Windows only, not in Firefox, Safari, on a real phone or with a screen reader.
