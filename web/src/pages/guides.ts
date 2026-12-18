/* Short guides written for revo. Facts follow the IRDAI rules quoted in the glossary; Saffron details are fictional. */
export const GUIDES: { slug: string; title: string; lead: string; body: [string, string][] }[] = [
  { slug: "how-much-cover", title: "How much life cover do I need?", lead: "Two ways to put a number on it, and why revo shows you both.",
    body: [
      ["Start from what your family would need", "The needs approach adds up the money your family would have to find: loans still owed, living costs for the years until your children are independent, goals like school and college fees, a few months of emergency money and final expenses. Then it subtracts what's already there: savings and any life cover you hold. What's left is your gap."],
      ["Or start from what you would have earned", "Human Life Value looks at your future income instead: what you'd earn until retirement, minus what you'd spend on yourself, brought back to today's money. It is a good cross-check, especially early in your career, but it doesn't see your loans or goals directly."],
      ["Allow for inflation", "A ₹20 lakh college fee today could cost far more in fifteen years. revo grows each goal by its own inflation rate (education costs rise faster) and then discounts it back, so the cover you buy today is worth the right amount later."],
      ["Check it every few years", "Your need changes when you marry, have a child, take a home loan or pay one off. A plan that was right at 30 can be too small at 35."],
    ] },
  { slug: "term-vs-whole-life", title: "Term, whole life, savings or ULIP?", lead: "What each type does, and who it suits.",
    body: [
      ["Term insurance", "Pure protection: it pays if you die during the term and nothing if you survive. It gives the most cover for each rupee, which is why it is the starting point for most families."],
      ["Whole life", "Cover to age 99 or 100, so a payout is almost certain. It costs much more each year and is often used to leave money to the next generation."],
      ["Savings plans (endowments)", "Life cover plus a lump sum at maturity. Some are guaranteed; participating plans add bonuses that are not guaranteed. The cover per rupee is far lower than term."],
      ["ULIPs", "Life cover plus money invested in funds you choose. The value goes up and down with the markets, there are charges, and your money is locked in for five years."],
      ["A common mix", "Many families buy enough term cover to close the gap, then use savings plans or ULIPs only for specific goals if the budget allows. revo's recommendation follows that order."],
    ] },
  { slug: "riders", title: "What riders add to a plan", lead: "Optional extras, what they pay, and the limits on them.",
    body: [
      ["Accidental death", "Pays extra if death is caused by an accident. Cheap, but only adds to accidental deaths."],
      ["Accidental disability", "Pays if an accident leaves you totally and permanently disabled."],
      ["Critical illness", "Pays a lump sum when you are diagnosed with one of a list of serious illnesses, after a waiting period. Useful because treatment and lost income come together."],
      ["Waiver of premium", "If you fall critically ill or are disabled, your future premiums are paid for you and the cover continues."],
      ["The limits", "IRDAI caps riders: health riders can cost up to the base premium, and all other riders together up to 30% of it. Riders aren't available when you pay once, and most stop at age 70."],
    ] },
  { slug: "ulip-charges", title: "How ULIP charges work", lead: "Where your premium goes before it is invested.",
    body: [
      ["Premium allocation charge", "A percentage taken from each premium before it buys units. Usually highest in the first years."],
      ["Policy administration charge", "A fixed monthly amount for running the policy."],
      ["Mortality charge", "The cost of the life cover, charged each month only on the sum at risk: the death benefit minus your fund value."],
      ["Fund management charge", "A yearly percentage of the fund, taken through the unit price."],
      ["The 5-year lock-in", "You can't withdraw for five years. If you stop paying in that time, the money moves to a discontinued policy fund and is paid out after the lock-in."],
    ] },
  { slug: "nominees-and-claims", title: "Nominees and claims", lead: "Make sure the money reaches the right people, quickly.",
    body: [
      ["Name a nominee", "Nomination is mandatory. You can name several people and split the payout in shares, and change them any time."],
      ["Tell them where the policy is", "Your nominee needs the policy number and the insurer's contact to make a claim."],
      ["How long a claim takes", "Death claims must be settled within 15 days of being reported, or 45 days if the insurer needs to investigate."],
      ["The 3-year rule", "Once a policy has run for 3 years, it can't be challenged on any ground, including mistakes in the application."],
    ] },
  { slug: "nri-and-homemakers", title: "Cover for NRIs and homemakers", lead: "Two situations with their own rules.",
    body: [
      ["If you live abroad", "NRIs can buy most Saffron Life plans, but not Kesaro Mini, Nanhika Child Plan or Sanvela Money Back. revo hides those automatically."],
      ["If you look after the home", "A homemaker's work has real value: someone would have to be paid to do it. revo values it at ₹3 lakh a year by default."],
      ["The rules for non-earners", "People with no income can buy only some plans, only when their spouse earns, and only up to a cap. On Kesaro Term the cap is the lower of 10 times the spouse's income and ₹1 crore."],
    ] },
];
