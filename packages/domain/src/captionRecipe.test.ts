import test from "node:test";
import assert from "node:assert/strict";
import { captionRecipe } from "./captionRecipe.js";
import { Recipe } from "./Recipe.js";

const FULL_POST = `🍝🔥 Lemony chilli bean pasta with crispy crumbs
Weeknight dinner sorted in 25 minutes, and it all happens in one pan 🙌

🧾 Ingredients (Serves 3):
• 250g dried linguine
• 2 tbsp olive oil
• 1 x 400g tin butter beans, drained
• 1.5 tsp chilli flakes
• Zest and juice of 1 lemon
• Salt & pepper, to taste

👩‍🍳 Method:
1. Cook the linguine in salted water until just tender, then drain.
2. Warm the oil in a wide pan and fry the beans until they start to split.
3. Add the chilli flakes, lemon zest and juice, then toss through the pasta.

Enjoy! 😋
Save this for later 📌
#pasta #easydinner #tastyfood @someone`;

test("a post laid out as a recipe arrives whole, cleaned of its emoji, bullets and numbers", () => {
  const recipe = captionRecipe(FULL_POST);
  assert.doesNotThrow(() => Recipe.parse(recipe));
  assert.deepEqual(recipe, {
    ingredients: [
      "250g dried linguine",
      "2 tbsp olive oil",
      "1 x 400g tin butter beans, drained",
      "1.5 tsp chilli flakes",
      "Zest and juice of 1 lemon",
      "Salt & pepper, to taste",
    ],
    steps: [
      { text: "Cook the linguine in salted water until just tender, then drain.", group: null },
      { text: "Warm the oil in a wide pan and fry the beans until they start to split.", group: null },
      { text: "Add the chilli flakes, lemon zest and juice, then toss through the pasta.", group: null },
    ],
    prepMinutes: null,
    cookMinutes: null,
    totalMinutes: null,
    yield: "Serves 3",
  });
});

test("keycap numbers, labelled times on one line and a Serves line are read", () => {
  const recipe = captionRecipe(`Smoky chickpea traybake
Serves 4 | Prep: 10 mins | Cook: 35 mins

INGREDIENTS
- 2 x 400g cans chickpeas
- 1 tbsp smoked paprika
- 3 peppers, sliced

INSTRUCTIONS
1️⃣ Heat the oven to 200C and line a large tray.
2️⃣ Toss everything with the paprika and a good glug of oil.
3️⃣ Roast for 35 minutes, shaking the tray halfway through.`);
  assert.deepEqual(
    recipe?.steps.map(({ text }) => text),
    [
      "Heat the oven to 200C and line a large tray.",
      "Toss everything with the paprika and a good glug of oil.",
      "Roast for 35 minutes, shaking the tray halfway through.",
    ],
  );
  assert.equal(recipe?.yield, "Serves 4");
  assert.equal(recipe?.prepMinutes, 10);
  assert.equal(recipe?.cookMinutes, 35);
});

test("a part named with a colon groups the steps under it, and is never an ingredient", () => {
  const recipe = captionRecipe(`Ingredients:
For the halloumi:
225g halloumi, sliced
1 tbsp honey
For the mushrooms:
300g chestnut mushrooms
Method:
For the halloumi:
1) Fry the halloumi in a dry pan until golden on both sides.
2) Drizzle over the honey and let it bubble for a minute.
For the mushrooms:
3) Fry the mushrooms in the same pan until they are well browned.`);
  assert.deepEqual(recipe?.ingredients, ["225g halloumi, sliced", "1 tbsp honey", "300g chestnut mushrooms"]);
  assert.deepEqual(
    recipe?.steps.map(({ group }) => group),
    ["For the halloumi", "For the halloumi", "For the mushrooms"],
  );
});

test("a numbered step's next line joins it, and a sign-off after a blank line is left out", () => {
  const recipe = captionRecipe(`Ingredients
2 eggs
100g flour
Method
1. Whisk the eggs and flour together until smooth.
Rest the batter for ten minutes.
2. Fry ladlefuls in a hot buttered pan until golden.

Tag a friend who needs these!`);
  assert.deepEqual(
    recipe?.steps.map(({ text }) => text),
    [
      "Whisk the eggs and flour together until smooth. Rest the batter for ten minutes.",
      "Fry ladlefuls in a hot buttered pan until golden.",
    ],
  );
});

test("an unnumbered method takes each line as a step, and drops a short sign-off at its end", () => {
  const recipe = captionRecipe(`Ingredients
1 tin coconut milk
2 tbsp curry paste
Method
Fry the curry paste in a splash of oil for a minute.
Pour in the coconut milk and simmer for ten minutes.
So good!`);
  assert.equal(recipe?.steps.length, 2);
});

test("notes after the method are not steps", () => {
  const recipe = captionRecipe(`Ingredients
1 tbsp butter
2 eggs
Method
1. Melt the butter in a small pan over a low heat.
2. Stir the eggs gently until just set and creamy.
Notes:
Use the freshest eggs you can find for the best result here.`);
  assert.equal(recipe?.steps.length, 2);
});

test("two recipes in one post are a round-up, not a recipe", () => {
  const recipe = captionRecipe(`Two quick lunches 👇
Ingredients
1 wrap
50g hummus
Method
1. Spread the hummus over the wrap and roll it up tightly.
Ingredients
2 slices bread
1 tomato
Method
1. Toast the bread and pile the sliced tomato on top.`);
  assert.equal(recipe, null);
});

test("a food review that names dishes is not a recipe", () => {
  assert.equal(
    captionRecipe(`Tried the new ramen spot in town 🍜
The broth was rich and the noodles had real bite. 10/10 would go back.
Steps from the station, open till late. #foodie #ramen`),
    null,
  );
});

test("a method before its ingredients is not read", () => {
  assert.equal(
    captionRecipe(`Method
1. Mix everything together in a large bowl until combined.
Ingredients
200g oats
2 tbsp honey`),
    null,
  );
});

test("a list without amounts is not an ingredients list", () => {
  assert.equal(
    captionRecipe(`Ingredients
Love
Patience
Good company
Method
1. Gather everyone around the table and share the food.`),
    null,
  );
});
