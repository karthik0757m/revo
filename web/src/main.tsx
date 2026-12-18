import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import "./styles/tokens.css";
import "./styles/animations.css";
import "./styles/app.css";
import "./styles/site.css";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import { Catalogue, Product, Compare } from "./pages/Insurance";
import Claims from "./pages/Claims";
import { Learn, Guide, Glossary } from "./pages/Learn";
import Advisors from "./pages/Advisors";
import { Hub, NeedCalc, TermCalc, UlipCalc } from "./pages/calculators/Calculators";
import { SignIn, AccountLayout, Overview, Plans, Policies, Renewals, Consultations, Profile } from "./pages/account/Account";
import Buy from "./pages/Buy";
import NotFound from "./pages/NotFound";
import Journey from "./journey/Journey";
import Story from "./journey/Story";
import Shield from "./journey/Shield";
import Sandbox from "./journey/Sandbox";
import Lounge from "./journey/Lounge";
import Chatbot from "./components/Chatbot";

const TITLES: [RegExp, string][] = [[/^\/$/, "Life cover that starts with your story"], [/^\/plan/, "Your cover plan"], [/^\/insurance\/./, "Plan details"], [/^\/insurance/, "Life insurance plans"],
  [/^\/compare/, "Compare plans"], [/^\/calculators/, "Calculators"], [/^\/learn\/glossary/, "Glossary"], [/^\/learn/, "Learn"], [/^\/advisors/, "Advisors"], [/^\/claims/, "Claims & support"],
  [/^\/signin/, "Sign in"], [/^\/account/, "My account"], [/^\/buy/, "Buy (demo)"]];

const router = createBrowserRouter([{
  path: "/", element: <Layout />, children: [
    { index: true, element: <Home /> },
    { path: "insurance", element: <Catalogue /> },
    { path: "insurance/:slug", element: <Product /> },
    { path: "compare", element: <Compare /> },
    { path: "calculators", element: <Hub /> },
    { path: "calculators/life-cover", element: <NeedCalc method="net_needs" key="nn" /> },
    { path: "calculators/hlv", element: <NeedCalc method="hlv" key="hlv" /> },
    { path: "calculators/term-premium", element: <TermCalc /> },
    { path: "calculators/ulip", element: <UlipCalc /> },
    { path: "learn", element: <Learn /> },
    { path: "learn/glossary", element: <Glossary /> },
    { path: "learn/:slug", element: <Guide /> },
    { path: "claims", element: <Claims /> },
    { path: "advisors", element: <Advisors /> },
    { path: "signin", element: <SignIn /> },
    { path: "account", element: <AccountLayout />, children: [
      { index: true, element: <Overview /> }, { path: "plans", element: <Plans /> }, { path: "policies", element: <Policies /> },
      { path: "renewals", element: <Renewals /> }, { path: "consultations", element: <Consultations /> }, { path: "profile", element: <Profile /> }] },
    { path: "buy/:ids", element: <Buy /> },
    { path: "plan", element: <Journey />, children: [
      { index: true, element: <Navigate to="/plan/story" replace /> },
      { path: "story", element: <Story /> }, { path: "shield", element: <Shield /> }, { path: "sandbox", element: <Sandbox /> }, { path: "advisor", element: <Lounge /> }] },
    { path: "*", element: <NotFound /> },
  ],
}]);

router.subscribe((s) => {
  const t = TITLES.find(([r]) => r.test(s.location.pathname));
  document.title = `revo · ${t ? t[1] : "Page not found"}`;
});

document.title = `revo · ${(TITLES.find(([r]) => r.test(location.pathname)) || [0, "Page not found"])[1]}`;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <>
      <RouterProvider router={router} />
      <Chatbot />
    </>
  </StrictMode>
);
