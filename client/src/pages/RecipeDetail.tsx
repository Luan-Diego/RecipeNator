import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CookedIt from '../components/CookedIt';
import GuidedMode from '../components/GuidedMode';
import HeartButton from '../components/HeartButton';
import PlateIllustration from '../components/PlateIllustration';
import RecipeCost from '../components/RecipeCost';
import ReportButton from '../components/ReportButton';
import RecipeNutrition from '../components/RecipeNutrition';
import Reviews from '../components/Reviews';
import SaveToCollection from '../components/SaveToCollection';
import ShareButton from '../components/ShareButton';
import Substitutions from '../components/Substitutions';
import RecommendedRecipes from '../components/RecommendedRecipes';
import { categoryName, dietOf, fetchRecipe, fetchSimilar, formatMinutes } from '../services/api';
import type { RecipeDetail as Recipe } from '../types';
import { optimizeImage } from '../utils/image';
import { plateFor } from '../utils/plate';
import { BASE_SERVINGS, scaleMeasure } from '../utils/scale';
import { convertMeasure, type UnitMode } from '../utils/units';
import NotFound from './NotFound';

const container = 'mx-auto max-w-7xl px-5 sm:px-10';

const unitModes: [UnitMode, string][] = [
  ['original', 'Da receita'],
  ['metric', 'Gramas e ml'],
  ['cups', 'Xícaras e colheres'],
];

export default function RecipeDetail() {
  const { slug = '' } = useParams();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined); // undefined = carregando
  const [error, setError] = useState(false);
  const [servings, setServings] = useState(BASE_SERVINGS);
  const [unitMode, setUnitMode] = useState<UnitMode>('original');
  const [done, setDone] = useState<Set<number>>(new Set());
  const [guided, setGuided] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setRecipe(undefined);
    setError(false);
    setServings(BASE_SERVINGS);
    setDone(new Set());
    setGuided(false);
    fetchRecipe(slug)
      .then((r) => !cancelled && setRecipe(r))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (error) {
    return (
      <section className={`${container} py-20`}>
        <p className="rounded-card bg-sand p-8 text-lg text-roast">
          Não consegui falar com a API. Confira se o servidor está rodando.
        </p>
      </section>
    );
  }
  if (recipe === undefined) {
    return (
      <section className={`${container} py-20`}>
        <p className="text-lg text-cacau">Carregando receita…</p>
      </section>
    );
  }
  if (recipe === null) return <NotFound />;

  const diet = dietOf(recipe.diets);
  const factor = servings / BASE_SERVINGS;
  const toggle = (i: number) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <article className={`${container} py-12`}>
      <nav aria-label="Você está em" className="mb-8 text-[15px] text-cacau">
        <Link to="/recipes" className="hover:text-tomato">
          Receitas
        </Link>
        <span aria-hidden="true"> / </span>
        <Link to={`/recipes?category=${recipe.category}`} className="hover:text-tomato">
          {categoryName(recipe.category)}
        </Link>
      </nav>

      <header className="flex flex-wrap items-center gap-10">
        <div className="min-w-0 flex-[1_1_420px]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-sand">
          {recipe.imageUrl ? (
            <img src={optimizeImage(recipe.imageUrl, 'detail')} alt={recipe.title} className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-10">
              <div className="aspect-square h-full max-h-full">
                <PlateIllustration {...plateFor(recipe.slug, diet, recipe.category)} />
              </div>
            </div>
          )}
        </div>
        {recipe.imageUrl && recipe.imageCredit && (
          <p className="mt-2 text-[13px] text-cacau">
            Foto de{' '}
            {recipe.imageCreditUrl ? (
              <a href={recipe.imageCreditUrl} target="_blank" rel="noreferrer" className="underline">
                {recipe.imageCredit}
              </a>
            ) : (
              recipe.imageCredit
            )}
          </p>
        )}
        </div>
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            {diet === 'vegana' && (
              <span className="rounded-full bg-herb-deep px-3.5 py-1.5 text-[13px] font-bold text-mint">Vegana</span>
            )}
            {(diet === 'vegana' || diet === 'vegetariana') && (
              <span className="rounded-full bg-herb px-3.5 py-1.5 text-[13px] font-bold text-white">Vegetariana</span>
            )}
          </div>
          <div className="eyebrow">
            {[recipe.cuisine, categoryName(recipe.category)].filter(Boolean).join(' · ')}
          </div>
          <h1 className="text-[clamp(36px,5vw,64px)] leading-[1.02] tracking-[-0.03em]">{recipe.title}</h1>
          {recipe.prepMinutes && (
            <p className="text-lg font-semibold text-roast">
              Tempo total: {formatMinutes(recipe.prepMinutes)} <span className="text-[14px] font-normal text-cacau">(estimado)</span>
            </p>
          )}
          {recipe.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-[15px] text-cacau">
              {recipe.tags.map((t) => (
                <li key={t}>#{t.replace(/\s+/g, '')}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3 print:hidden">
            <HeartButton
              recipeId={recipe._id}
              label="Salvar nos favoritos"
              className="flex w-fit items-center gap-2 rounded-full border-[1.5px] border-espresso px-5 py-2.5"
            />
            <SaveToCollection recipeId={recipe._id} />
            <ShareButton title={recipe.title} />
          </div>
          {recipe.source === 'recipenator' ? (
            <p className="text-cacau">
              Receita da casa · <span className="font-semibold text-espresso">Seleção do RecipeNator</span>
            </p>
          ) : recipe.author ? (
            <p className="text-cacau">
              Receita de <span className="font-semibold text-espresso">{recipe.author.name}</span>
            </p>
          ) : (
            <p className="max-w-md rounded-2xl bg-sand px-4 py-3 text-sm text-roast">
              Receita importada em inglês. Fonte:{' '}
              {recipe.sourceUrl ? (
                <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
                  TheMealDB
                </a>
              ) : (
                recipe.source
              )}
              .
            </p>
          )}
          <ReportButton kind="recipe" targetId={recipe._id} label="Denunciar esta receita" />
        </div>
      </header>

      <div className="mt-14 flex flex-wrap items-start gap-10">
        <section className="min-w-0 flex-[1_1_340px] rounded-card border border-line bg-paper p-7">
          <h2 className="text-3xl tracking-[-0.02em]">Ingredientes</h2>

          <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3">
            <span id="porcoes-label" className="font-semibold">
              Porções
            </span>
            <div className="flex items-center gap-3" role="group" aria-labelledby="porcoes-label">
              <button
                type="button"
                aria-label="Diminuir porções"
                disabled={servings <= 1}
                onClick={() => setServings((s) => Math.max(1, s - 1))}
                className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-espresso text-xl font-semibold disabled:opacity-40"
              >
                −
              </button>
              <output className="min-w-8 text-center text-xl font-semibold" aria-live="polite">
                {servings}
              </output>
              <button
                type="button"
                aria-label="Aumentar porções"
                disabled={servings >= 50}
                onClick={() => setServings((s) => Math.min(50, s + 1))}
                className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-espresso text-xl font-semibold disabled:opacity-40"
              >
                +
              </button>
            </div>
          </div>
          <p className="mt-2 text-[13px] text-cacau">
            Quantidades recalculadas a partir de {BASE_SERVINGS} porções (valor estimado).
          </p>

          <div role="group" aria-labelledby="medidas-label" className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
            <span id="medidas-label" className="mr-1 text-[15px] font-semibold">
              Medidas
            </span>
            {unitModes.map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={unitMode === mode}
                onClick={() => setUnitMode(mode)}
                className={`rounded-full border-[1.5px] px-4 py-1.5 text-[15px] font-semibold ${
                  unitMode === mode ? 'border-espresso bg-espresso text-cream' : 'border-[#C9AE8E] text-roast'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {unitMode !== 'original' && (
            <p className="mt-2 text-[13px] text-cacau">
              Conversões aproximadas: o símbolo ≈ indica que o peso depende do ingrediente e de como ele é medido.
            </p>
          )}

          <ul className="mt-5 divide-y divide-line">
            {recipe.ingredients.map((ing, i) => {
              const shown = convertMeasure(scaleMeasure(ing.measure, factor), ing.name, unitMode);
              return (
                <li key={`${ing.name}-${i}`} className="py-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <span>{ing.name}</span>
                    <span className="shrink-0 font-semibold text-caramel">
                      {shown.approx ? '≈ ' : ''}
                      {shown.text}
                    </span>
                  </div>
                  <Substitutions name={ing.name} />
                </li>
              );
            })}
          </ul>

          <RecipeCost ingredients={recipe.ingredients} factor={factor} servings={servings} />
          <RecipeNutrition ingredients={recipe.ingredients} factor={factor} servings={servings} language={recipe.language} />
        </section>

        <section className="min-w-0 flex-[2_1_480px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-3xl tracking-[-0.02em]">Modo de preparo</h2>
            {recipe.steps.length > 0 && (
              <button type="button" onClick={() => setGuided(true)} className="btn-primary print:hidden">
                Cozinhar passo a passo
              </button>
            )}
          </div>
          <ol className="mt-5 flex flex-col gap-4">
            {recipe.steps.map((step, i) => {
              const checked = done.has(i);
              return (
                <li key={i} className="flex gap-4 rounded-card border border-line bg-paper p-5">
                  <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-semibold ${
                      checked ? 'bg-espresso text-cream' : 'bg-saffron text-espresso'
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="flex min-w-0 flex-col gap-3">
                    <p className={checked ? 'text-cacau line-through' : ''}>{step}</p>
                    <label className="flex w-fit cursor-pointer items-center gap-2 text-[15px] font-medium text-cacau">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(i)}
                        className="h-5 w-5 accent-tomato"
                      />
                      Passo {i + 1} concluído
                    </label>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      <RecommendedRecipes
        key={recipe.slug}
        title="Você também pode gostar"
        subtitle="Parecidas com esta: mesma categoria, estilo ou ingredientes."
        load={() => fetchSimilar(recipe.slug)}
      />
      {guided && (
        <GuidedMode
          title={recipe.title}
          steps={recipe.steps}
          ingredients={recipe.ingredients.map((ing) => {
            const shown = convertMeasure(scaleMeasure(ing.measure, factor), ing.name, unitMode);
            return { name: ing.name, text: `${shown.approx ? '≈ ' : ''}${shown.text}` };
          })}
          onClose={() => setGuided(false)}
        />
      )}
      <CookedIt slug={recipe.slug} />
      <Reviews slug={recipe.slug} />
    </article>
  );
}
