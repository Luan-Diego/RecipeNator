/**
 * Como procurar cada ingrediente (em português) na USDA FoodData Central, que é em inglês.
 * `keys`: palavras do ingrediente, sem acentos (casa por palavra inteira, aceita plural).
 * `query`: termo de busca na USDA. `cooked`: termo usado quando o nome diz "cozido".
 * Os mais específicos vêm antes dos genéricos ("leite condensado" antes de "leite").
 */
export type FoodQuery = { keys: string[]; query: string; cooked?: string };

export const foodQueries: FoodQuery[] = [
  // Farinhas, amidos e açúcares
  { keys: ['farinha de rosca'], query: 'Bread crumbs, dry, grated, plain' },
  { keys: ['farinha de trigo', 'farinha'], query: 'Wheat flour, white, all-purpose, enriched, bleached' },
  { keys: ['polvilho', 'goma de tapioca', 'tapioca'], query: 'Tapioca, pearl, dry' },
  { keys: ['amido de milho', 'maisena'], query: 'Cornstarch' },
  { keys: ['fecula de batata'], query: 'Potato starch' },
  { keys: ['acucar de confeiteiro', 'acucar impalpavel'], query: 'Sugars, powdered' },
  { keys: ['acucar mascavo', 'acucar demerara'], query: 'Sugars, brown' },
  { keys: ['acucar'], query: 'Sugars, granulated' },
  { keys: ['mel'], query: 'Honey' },
  { keys: ['sal'], query: 'Salt, table' },
  { keys: ['fermento em po'], query: 'Leavening agents, baking powder, double-acting, sodium aluminum sulfate' },
  { keys: ['fermento biologico'], query: "Leavening agents, yeast, baker's, active dry" },
  // Gorduras
  { keys: ['azeite de dende'], query: 'Oil, palm' },
  { keys: ['azeite'], query: 'Oil, olive, salad or cooking' },
  { keys: ['oleo'], query: 'Oil, soybean, salad or cooking' },
  { keys: ['manteiga'], query: 'Butter, salted' },
  { keys: ['margarina'], query: 'Margarine, regular, 80% fat, composite, stick, with salt' },
  // Laticínios e ovos
  { keys: ['leite condensado'], query: 'Milk, canned, condensed, sweetened' },
  { keys: ['creme de leite'], query: 'Cream, fluid, light (coffee cream or table cream)' },
  { keys: ['leite de coco'], query: 'Nuts, coconut milk, canned (liquid expressed from grated meat and water)' },
  { keys: ['coco ralado'], query: 'Nuts, coconut meat, dried (desiccated), not sweetened' },
  { keys: ['leite'], query: 'Milk, whole, 3.25% milkfat, without added vitamin A and vitamin D' },
  { keys: ['iogurte'], query: 'Yogurt, plain, whole milk' },
  { keys: ['parmesao'], query: 'Cheese, parmesan, hard' },
  { keys: ['ricota'], query: 'Cheese, ricotta, whole milk' },
  { keys: ['queijo', 'mucarela'], query: 'Cheese, mozzarella, whole milk' },
  { keys: ['ovo'], query: 'Egg, whole, raw, fresh' },
  // Legumes, verduras e frutas
  { keys: ['cenoura'], query: 'Carrots, raw' },
  { keys: ['cebola'], query: 'Onions, raw' },
  { keys: ['alho'], query: 'Garlic, raw' },
  { keys: ['tomate'], query: 'Tomatoes, red, ripe, raw, year round average' },
  { keys: ['pimentao'], query: 'Peppers, sweet, red, raw' },
  { keys: ['espinafre'], query: 'Spinach, raw' },
  { keys: ['batata'], query: 'Potatoes, white, flesh and skin, raw' },
  { keys: ['abobrinha'], query: 'Squash, summer, zucchini, includes skin, raw' },
  { keys: ['cogumelo', 'champignon', 'shiitake'], query: 'Mushrooms, white, raw' },
  { keys: ['abacate'], query: 'Avocados, raw, all commercial varieties' },
  { keys: ['limao'], query: 'Lemon juice, raw' },
  { keys: ['banana'], query: 'Bananas, raw' },
  { keys: ['maca'], query: 'Apples, raw, with skin' },
  { keys: ['gengibre'], query: 'Ginger root, raw' },
  { keys: ['manjericao'], query: 'Basil, fresh' },
  { keys: ['salsinha', 'salsa'], query: 'Parsley, fresh' },
  { keys: ['coentro'], query: 'Coriander (cilantro) leaves, raw' },
  // Grãos, massas e leguminosas
  {
    keys: ['arroz'],
    query: 'Rice, white, long-grain, regular, raw, enriched',
    cooked: 'Rice, white, long-grain, regular, enriched, cooked',
  },
  { keys: ['espaguete', 'macarrao', 'penne', 'talharim', 'massa'], query: 'Pasta, dry, enriched' },
  {
    keys: ['grao de bico'],
    query: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, raw',
    cooked: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt',
  },
  { keys: ['lentilha'], query: 'Lentils, raw', cooked: 'Lentils, mature seeds, cooked, boiled, without salt' },
  { keys: ['feijao'], query: 'Beans, black, mature seeds, raw', cooked: 'Beans, black, mature seeds, cooked, boiled, without salt' },
  { keys: ['aveia'], query: 'Cereals, oats, regular and quick, not fully cooked, dry' },
  { keys: ['tortilha'], query: 'Tortillas, ready-to-bake or -fry, corn' },
  // Carnes e peixes
  { keys: ['peito de frango', 'frango'], query: 'Chicken, broilers or fryers, breast, meat only, raw' },
  { keys: ['carne moida', 'carne'], query: 'Beef, ground, 85% lean meat / 15% fat, raw' },
  { keys: ['camarao'], query: 'Crustaceans, shrimp, raw' },
  { keys: ['peixe', 'tilapia', 'robalo', 'badejo'], query: 'Fish, tilapia, raw' },
  // Molhos, temperos e outros
  { keys: ['molho de tomate'], query: 'Tomato products, canned, sauce' },
  { keys: ['ketchup'], query: 'Catsup' },
  { keys: ['mostarda'], query: 'Mustard, prepared, yellow' },
  { keys: ['vinho'], query: 'Alcoholic beverage, wine, table, white' },
  { keys: ['chocolate em po', 'cacau em po', 'achocolatado'], query: 'Cocoa, dry powder, unsweetened' },
  { keys: ['chocolate granulado', 'granulado'], query: 'Candies, milk chocolate' },
  { keys: ['curry'], query: 'Spices, curry powder' },
  { keys: ['paprica'], query: 'Spices, paprika' },
  { keys: ['cominho'], query: 'Spices, cumin seed' },
  { keys: ['pimenta do reino', 'pimenta'], query: 'Spices, pepper, black' },
];
