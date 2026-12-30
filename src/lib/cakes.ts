import type { Recipe, RecipeUnit } from './recipes.ts'

/** A cake recipe that comes with the app, so that birthdays never start empty. */
export type BuiltInCake = Pick<Recipe, 'id' | 'title' | 'time_minutes' | 'servings' | 'ingredients' | 'steps'>

type Text = Record<'en' | 'ar', string>
interface Cake {
  id: string
  title: Text
  minutes: number
  servings: number
  ingredients: [Text, number | null, RecipeUnit][]
  /** The number is the timer, in minutes. */
  steps: [Text, number?][]
}

const flour = { en: 'Flour', ar: 'دقيق' }
const sugar = { en: 'Sugar', ar: 'سكر' }
const eggs = { en: 'Eggs', ar: 'بيض' }
const milk = { en: 'Milk', ar: 'حليب' }
const oil = { en: 'Vegetable oil', ar: 'زيت نباتي' }
const yogurt = { en: 'Yogurt', ar: 'زبادي' }
const bakingPowder = { en: 'Baking powder', ar: 'بيكنج بودر' }
const vanilla = { en: 'Vanilla extract', ar: 'فانيليا سائلة' }
const water = { en: 'Water', ar: 'ماء' }
const lemon = { en: 'Lemon', ar: 'ليمون' }

const CAKES: Cake[] = [
  {
    id: 'chocolate',
    title: { en: 'Chocolate birthday cake', ar: 'كعكة عيد الميلاد بالشوكولاتة' },
    minutes: 60,
    servings: 12,
    ingredients: [
      [flour, 220, 'g'],
      [sugar, 300, 'g'],
      [{ en: 'Cocoa powder', ar: 'كاكاو' }, 70, 'g'],
      [bakingPowder, 1.5, 'tsp'],
      [{ en: 'Baking soda', ar: 'بيكربونات الصوديوم' }, 1.5, 'tsp'],
      [eggs, 2, 'piece'],
      [milk, 240, 'ml'],
      [oil, 120, 'ml'],
      [vanilla, 2, 'tsp'],
      [water, 240, 'ml'],
    ],
    steps: [
      [{
        en: 'Heat the oven to 180 °C. Line a 23 × 33 cm tin with baking paper.',
        ar: 'سخّن الفرن على 180 درجة مئوية. افرش صينية 23 × 33 سم بورق الخبز.',
      }],
      [{
        en: 'Mix the flour, sugar, cocoa, baking powder and baking soda in a large bowl.',
        ar: 'اخلط الدقيق والسكر والكاكاو والبيكنج بودر وبيكربونات الصوديوم في وعاء كبير.',
      }],
      [{
        en: 'Add the eggs, milk, oil and vanilla. Whisk until smooth.',
        ar: 'أضف البيض والحليب والزيت والفانيليا، واخفق حتى يصبح الخليط ناعمًا.',
      }],
      [{
        en: 'Boil the water and stir it in slowly. The batter will be thin, and that is right.',
        ar: 'اغلِ الماء وأضفه ببطء مع التحريك. سيكون الخليط سائلًا، وهذا هو المطلوب.',
      }],
      [{
        en: 'Pour into the tin and bake. It is done when a toothpick in the middle comes out clean. If not, give it 5 more minutes.',
        ar: 'صبّ الخليط في الصينية واخبزه. ينضج عندما يخرج عود الأسنان من الوسط نظيفًا، وإلا فاتركه 5 دقائق أخرى.',
      }, 35],
      [{
        en: 'Leave to cool completely before you decorate it.',
        ar: 'اتركها حتى تبرد تمامًا قبل التزيين.',
      }],
    ],
  },
  {
    id: 'yogurt',
    title: { en: 'Lemon yogurt cake', ar: 'كعكة الزبادي بالليمون' },
    minutes: 60,
    servings: 8,
    ingredients: [
      [yogurt, 125, 'g'],
      [sugar, 200, 'g'],
      [eggs, 3, 'piece'],
      [oil, 100, 'ml'],
      [flour, 250, 'g'],
      [bakingPowder, 2, 'tsp'],
      [lemon, 1, 'piece'],
    ],
    steps: [
      [{
        en: 'Heat the oven to 180 °C. Grease a round 23 cm tin.',
        ar: 'سخّن الفرن على 180 درجة مئوية. ادهن قالبًا دائريًا قطره 23 سم.',
      }],
      [{
        en: 'Grate the yellow skin of the lemon and squeeze out the juice.',
        ar: 'ابشر قشر الليمون الأصفر واعصر الليمونة.',
      }],
      [{
        en: 'Whisk the yogurt, sugar and eggs. Then whisk in the oil, lemon skin and juice.',
        ar: 'اخفق الزبادي والسكر والبيض، ثم أضف الزيت وبشر الليمون وعصيره واخفق.',
      }],
      [{
        en: 'Add the flour and baking powder. Stir only until no dry flour is left.',
        ar: 'أضف الدقيق والبيكنج بودر، وقلّب فقط حتى يختفي الدقيق الجاف.',
      }],
      [{
        en: 'Bake. It is done when a toothpick in the middle comes out clean. If not, give it 5 more minutes.',
        ar: 'اخبزها. تنضج عندما يخرج عود الأسنان من الوسط نظيفًا، وإلا فاتركها 5 دقائق أخرى.',
      }, 40],
      [{
        en: 'Leave in the tin for a few minutes, then turn it out to cool.',
        ar: 'اتركها في القالب بضع دقائق، ثم اقلبها واتركها تبرد.',
      }, 10],
    ],
  },
  {
    id: 'basbousa',
    title: { en: 'Basbousa (semolina cake)', ar: 'بسبوسة' },
    minutes: 90,
    servings: 12,
    ingredients: [
      [{ en: 'Semolina', ar: 'سميد' }, 350, 'g'],
      [sugar, 400, 'g'],
      [yogurt, 200, 'g'],
      [{ en: 'Butter', ar: 'زبدة' }, 120, 'g'],
      [bakingPowder, 1.5, 'tsp'],
      [water, 250, 'ml'],
      [lemon, 1, 'piece'],
      [{ en: 'Almonds', ar: 'لوز' }, null, 'to_taste'],
    ],
    steps: [
      [{
        en: 'Make the syrup first: boil 250 g of the sugar with the water and a squeeze of lemon on low heat. Leave it to cool.',
        ar: 'حضّر القطر أولًا: اغلِ 250 غ من السكر مع الماء وقليل من عصير الليمون على نار هادئة، ثم اتركه ليبرد.',
      }, 10],
      [{
        en: 'Heat the oven to 180 °C. Grease a 20 × 30 cm tin.',
        ar: 'سخّن الفرن على 180 درجة مئوية. ادهن صينية 20 × 30 سم.',
      }],
      [{
        en: 'Melt the butter. Mix it with the semolina, then add the other 150 g of sugar, the yogurt and the baking powder.',
        ar: 'ذوّب الزبدة واخلطها مع السميد، ثم أضف باقي السكر (150 غ) والزبادي والبيكنج بودر.',
      }],
      [{
        en: 'Spread it in the tin and leave it to rest.',
        ar: 'افرد الخليط في الصينية واتركه يرتاح.',
      }, 15],
      [{
        en: 'Cut into squares, press an almond into each one and bake until golden.',
        ar: 'قطّعها مربعات، وضع حبة لوز على كل قطعة، واخبزها حتى تصبح ذهبية.',
      }, 35],
      [{
        en: 'Pour the cool syrup over the hot cake. Leave it to soak in before serving.',
        ar: 'اسكب القطر البارد فوق البسبوسة الساخنة، واتركها تتشربه قبل التقديم.',
      }, 30],
    ],
  },
]

export const builtInCakes = (language: keyof Text): BuiltInCake[] =>
  CAKES.map(({ id, title, minutes, servings, ingredients, steps }) => ({
    id,
    title: title[language],
    time_minutes: minutes,
    servings,
    ingredients: ingredients.map(([name, quantity, unit], index) => ({
      id: String(index),
      name: name[language],
      quantity,
      unit,
    })),
    steps: steps.map(([instruction, timer], index) => ({
      id: String(index),
      instruction: instruction[language],
      timer_seconds: timer ? timer * 60 : null,
    })),
  }))
