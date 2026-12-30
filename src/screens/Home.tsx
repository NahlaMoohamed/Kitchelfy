import { Link } from 'react-router'
import { ItemList } from '../components/ItemList.tsx'
import { RecipeList } from '../components/RecipeList.tsx'
import type { TextKey } from '../i18n/en.ts'
import { isBirthday } from '../lib/birthday.ts'
import { builtInCakes } from '../lib/cakes.ts'
import { freshness, today } from '../lib/expiry.ts'
import { listItems } from '../lib/pantry.ts'
import { listRecipes } from '../lib/recipes.ts'
import { listPurchases, money, sumUp } from '../lib/spending.ts'
import { suggest, suggestCakes } from '../lib/suggest.ts'
import { useList } from '../lib/useList.ts'
import { useSession } from '../session.tsx'
import { useSettings } from '../settings.tsx'

const listThisMonth = () => listPurchases(today().slice(0, 7))

function greeting(hour: number): TextKey {
  if (hour >= 4 && hour < 12) return 'home.morning'
  return hour >= 12 && hour < 17 ? 'home.afternoon' : 'home.evening'
}

export function Home() {
  const { t, language, locale } = useSettings()
  const { profile, birthday } = useSession()
  const celebrate = Boolean(birthday && isBirthday(birthday))
  const hello = t(celebrate ? 'home.birthday' : greeting(new Date().getHours()))
  const { rows: items, error, reload } = useList(listItems)
  // Expired items stay here too, until someone marks them used or thrown away.
  const soon = items?.filter((item) => freshness(item.expiry_date) !== 'fine')
  // Extras: if one can't load, Home simply leaves it out.
  const { rows: purchases } = useList(listThisMonth)
  const { rows: recipes, reload: reloadRecipes } = useList(listRecipes)
  const tonight = items && recipes && suggest(celebrate ? recipes.filter((recipe) => !recipe.is_cake) : recipes, items).slice(0, 1)
  const cakes = celebrate && items && recipes && suggestCakes(recipes, builtInCakes(language), items)

  return (
    <>
      <h1>
        {profile?.display_name ? t('home.named', { greeting: hello, name: profile.display_name }) : hello}
        {celebrate && <span aria-hidden="true"> 🎂</span>}
      </h1>
      <Link to="/add" state={{ back: '/' }} className="primary">
        {t('item.add')}
      </Link>
      {cakes && (
        <>
          <h2>{t('home.cakes')}</h2>
          <RecipeList recipes={cakes} items={items} reload={reloadRecipes} />
        </>
      )}
      <h2>{t('home.useSoon')}</h2>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!items && !error && <p className="empty">{t('common.loading')}</p>}
      {soon?.length === 0 && <p className="empty">{t('home.nothingSoon')}</p>}
      {soon && <ItemList items={soon} reload={reload} />}
      {tonight && tonight.length > 0 && (
        <>
          <h2>{t('home.cookTonight')}</h2>
          <RecipeList recipes={tonight} items={items} reload={reloadRecipes} />
        </>
      )}
      {purchases && (
        <Link to="/spending" className="card row spent">
          {t('home.spent')}
          <span className="sum">{money(sumUp(purchases).total, locale)}</span>
        </Link>
      )}
    </>
  )
}
