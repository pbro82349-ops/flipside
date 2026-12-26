# Flipside

Is your credit card paying you, or are you paying it?

Card apps show your rewards. Flipside turns the card over and adds up the fees and interest too, then tells you what to fix first. It's made for people with their first card or two.

## What it does

- **Both sides of the card:** press Flip the card. It turns over and a receipt comes out of the back, with what you pay your cards in a year.
- **The year on one receipt:** what your cards pay you, what you pay them, and the difference.
- **What to fix first:** interest, wasted fees and using the wrong card. The bigger the cost, the bigger the number.
- **Pay it off sooner:** one strip of paper for each month you're in debt. Drag the slider to pay more, and the last months drop off.
- **Which card to use:** the best card for one purchase comes out of the wallet. It never picks a card that carries a balance.
- **Show the math:** press any underlined number to see the arithmetic.

You type in your own cards, up to three. Nothing you type leaves the page.

## How the math works

- Rewards = monthly spending × 12 × the card's rate, plus perks you used.
- Interest is worked out month by month: balance × rate ÷ 12, then take off the payment.
- A fee is worth it if the card adds at least that much over your other cards.

## Run it

```
npx serve .        # open the site
node --test test.mjs    # run the tests
```

## Files

- `core.js`: the math and the made-up people
- `app.js`: puts the numbers on the page and runs the form
- `stage.js`: the big card, the flip and the receipt
- `art.js`: the drawings on each card, and the receipt's dot numbers
- `motion.js`: what moves when you scroll
- `index.html`, `style.css`: the page and how it looks
- `grain.png`: the fine speckle on the big card
- `test.mjs`: tests, including interest worked out by hand
- `_headers`: security settings for the web host

The flip is worked out from the time in seconds, so any moment can be drawn. For filming, `__scene.seek(2.1)` in the browser console shows the flip 2.1 seconds in, and `__scene.duration` is its length.

## Limits

- It leaves out spending caps, sign-up bonuses, late fees and foreign fees.
- It assumes new purchases are paid in full. If you carry a balance, real interest is often higher.
- The people and cards on the page are made up.
- It isn't financial advice.

## Credits

Built with help from Claude, an AI assistant by Anthropic. The card drawings were made for this project in code.

Fonts, all under the SIL Open Font License: Gasoek One, Red Hat Display and Red Hat Mono.
