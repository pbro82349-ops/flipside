# Flipside

Is your credit card paying you, or are you paying it?

Card apps show your rewards. Flipside turns the card over and adds up the fees and interest too, then tells you what to fix first. It's made for people with their first card or two.

## What it does

- **Both sides of the card:** what your cards pay you in a year, what you pay them, and the difference.
- **What to fix first:** interest, wasted fees and using the wrong card, biggest first.
- **Pay it off sooner:** drag a slider to see how many months and how much interest a bigger payment saves.
- **Which card to use:** every card ranked for one purchase. It never picks a card that carries a balance.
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
- `app.js`, `index.html`, `style.css`: the site
- `test.mjs`: tests, including interest worked out by hand
- `_headers`: security settings for the web host

## Limits

- It leaves out spending caps, sign-up bonuses, late fees and foreign fees.
- It assumes new purchases are paid in full. If you carry a balance, real interest is often higher.
- The people and cards on the page are made up.
- It isn't financial advice.

## Credits

The idea of counting a card's true cost was inspired by [Monte](https://devpost.com/software/monte-calygj), by Adrian Erlikhman and Michael Tarekegn. No code or design was copied from it.

Built with help from Claude, an AI assistant by Anthropic. Font: Red Hat Display, under the SIL Open Font License.
