# Phase 2 plan: recipes and spending

Based on sections 3.3, 3.5 and 3.6 of the [BRD](BRD.md), and its designs. No code is written until Nahla approves this plan.

## What you will be able to do

- Write your own recipes: title, photo, time, servings, optional video link, ingredients and steps.
- See suggestions from what is at home, search all recipes, and keep your own favorites.
- Follow a recipe step by step on the phone, with timers.
- See what you spent each month, in total and by store.
- Get cake suggestions on your birthday.

Not in this phase: scanning receipts, and sharing videos from Instagram or YouTube straight into the app. Those are Phase 3. In Phase 2 you can paste a video link by hand.

## Questions, with my suggestions

| # | Question | Suggestion |
| --- | --- | --- |
| 1 | Where do the birthday cakes come from? The app starts with no recipes, so there is nothing to suggest. | I write 3 simple cake recipes in English and Arabic, included in the app. You can save one to your recipes and change it. Your own recipes can also be ticked as "cake". |
| 2 | The design has four buttons in the bottom bar and Account as an icon on Home. You asked for Account in the bar. | Keep Account in the bar: Home, Pantry, Recipes, Spending, Account. |
| 3 | After cooking, should the app reduce what is in the pantry? The BRD doesn't say. | Not automatically, because a wrong guess would spoil the pantry list. The last cooking step lists the pantry items the recipe used, each with the tick for "used up". Changed later at Nahla's request: "I cooked this" and the last cooking step now propose the amounts, and take them off once someone confirms. |

## How suggestions work

- A recipe's ingredient matches a pantry item when the names are the same, ignoring capital letters and Arabic spelling variants. "Milk" doesn't match "Fresh milk", so the ingredient box offers the names already in your pantry.
- Recipes with the most ingredients at home come first. Between equals, the one that uses more items expiring soon wins.
- Expired items don't count.
- Each recipe says "All in stock", or what is missing or not enough.
- "To taste" ingredients, such as salt, are never counted as missing.
- Plain water always counts as being at home. Rose water and similar do not.
- Grams and kilograms convert to each other. So do ml, liters, cups (240 ml, as in your design), tablespoons (15 ml) and teaspoons (5 ml). Cups never convert to grams. If the units can't be compared, the app says "check the amount".

## Photos

- Free Supabase includes 1 GB of files ([pricing](https://supabase.com/pricing)). The phone shrinks each photo before sending it. At roughly 300 KB each, that is about 3,000 photos.
- Shrinking also removes the hidden location that phones store in photos.
- Photos are private: only your household can open them.
- Deleting a recipe also deletes its photo.

## Spending

- The month's total and each store's total, with arrows to earlier months. Purchases without a store are listed as "No store".
- It counts the price of everything bought that month, including items already used up or thrown away.
- Items without a price can't be counted, so the screen says how many there are.

## Database changes

The recipe tables already exist and are protected. Three small migrations are added, and the privacy test grows with them:

1. A function that saves a recipe with its ingredients and steps together, so a lost connection never leaves half a recipe.
2. A private photo store that only the household can use.
3. A "cake" mark on recipes.

## Pull requests

1. **Write and read recipes**: the Recipes button, the list with search, and adding, editing, reordering and deleting.
2. **Photos**.
3. **Suggestions and favorites**: the three tabs, and "Cook tonight" on Home.
4. **Cooking view**: one step at a time, large text, timers, and the screen stays on where the phone allows it. A timer only rings while the app is open.
5. **Birthday cakes**.
6. **Spending**: the screen, and this month's total on Home.
7. **Final checks**: both languages, both color modes, and the privacy test.

## Good to know

- Free Supabase projects pause after a week without use, and have no automatic backups ([pricing](https://supabase.com/pricing)). Data export stays in the [queue](PLAN.md#queue).
