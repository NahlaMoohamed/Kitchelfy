import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { BottomNav } from './components/BottomNav.tsx'
import { LanguageSelect } from './components/LanguageSelect.tsx'
import { Logo } from './components/Logo.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { HouseholdProvider, useHouseholdState } from './household.tsx'
import { isConfigured } from './lib/supabase.ts'
import { Account } from './screens/Account.tsx'
import { ChoosePassword, ForgotPassword, Login, SignUp } from './screens/Auth.tsx'
import { AddItem } from './screens/AddItem.tsx'
import { Cake } from './screens/Cake.tsx'
import { Cook, Cooked } from './screens/Cook.tsx'
import { EditItem } from './screens/EditItem.tsx'
import { Home } from './screens/Home.tsx'
import { Import } from './screens/Import.tsx'
import { Locations } from './screens/Locations.tsx'
import { Pantry } from './screens/Pantry.tsx'
import { EditRecipe, NewRecipe, Recipe } from './screens/Recipe.tsx'
import { Recipes } from './screens/Recipes.tsx'
import { AlreadyIn, Welcome } from './screens/Welcome.tsx'
import { SessionProvider, useSession } from './session.tsx'
import { Spending } from './screens/Spending.tsx'
import { SettingsProvider, useSettings } from './settings.tsx'
import { TimerBar, TimersProvider } from './timers.tsx'

function Screens() {
  const { t } = useSettings()
  const { loading, user, choosingPassword } = useSession()

  if (loading) {
    return (
      <main>
        <Logo />
        <p className="empty">{t('common.loading')}</p>
      </main>
    )
  }

  if (!user || choosingPassword) {
    return (
      <main>
        <div className="setting auth-top">
          <Logo />
          <LanguageSelect />
        </div>
        {user ? (
          <ChoosePassword />
        ) : (
          <Routes>
            <Route path="/signup" element={<SignUp />} />
            <Route path="/forgot" element={<ForgotPassword />} />
            <Route path="*" element={<Login />} />
          </Routes>
        )}
      </main>
    )
  }

  // The key starts fresh when another person logs in on the same device.
  return (
    <HouseholdProvider key={user.id}>
      <SignedIn />
    </HouseholdProvider>
  )
}

function SignedIn() {
  const { t } = useSettings()
  const { household, error, refresh } = useHouseholdState()

  if (household === undefined) {
    return (
      <main>
        <Logo />
        {error ? (
          <>
            <p role="alert" className="error">
              {t(error)}
            </p>
            <button type="button" className="secondary" onClick={() => void refresh()}>
              {t('common.retry')}
            </button>
          </>
        ) : (
          <p className="empty">{t('common.loading')}</p>
        )}
      </main>
    )
  }

  return (
    <TimersProvider>
      <TimerBar />
      <main>
        <Logo />
        <Routes>
          <Route path="/account" element={<Account />} />
          {household ? (
            <>
              <Route path="/" element={<Home />} />
              <Route path="/pantry" element={<Pantry />} />
              <Route path="/import" element={<Import />} />
              <Route path="/add" element={<AddItem />} />
              <Route path="/items/:id" element={<EditItem />} />
              <Route path="/recipes" element={<Recipes />} />
              <Route path="/recipes/new" element={<NewRecipe />} />
              <Route path="/recipes/:id" element={<Recipe />} />
              <Route path="/recipes/:id/edit" element={<EditRecipe />} />
              <Route path="/recipes/:id/cook" element={<Cook />} />
              <Route path="/recipes/:id/cooked" element={<Cooked />} />
              <Route path="/cakes/:id" element={<Cake />} />
              <Route path="/spending" element={<Spending />} />
              <Route path="/locations" element={<Locations />} />
              <Route path="/join" element={<AlreadyIn />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          ) : (
            <Route path="*" element={<Welcome />} />
          )}
        </Routes>
      </main>
      <BottomNav />
    </TimersProvider>
  )
}

function NotConfigured() {
  const { t } = useSettings()
  return (
    <main>
      <Logo />
      <h1>{t('setup.title')}</h1>
      <p>{t('setup.help')}</p>
    </main>
  )
}

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <StatusBar />
        {isConfigured ? (
          <SessionProvider>
            <Screens />
          </SessionProvider>
        ) : (
          <NotConfigured />
        )}
      </BrowserRouter>
    </SettingsProvider>
  )
}
