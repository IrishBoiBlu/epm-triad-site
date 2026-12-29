-- Starter articles. Applied by `npx supabase db reset` (local).
-- On the hosted project, add them once in the staff page or run this file in the
-- Supabase SQL editor. Delete this block if you do not want them.

insert into public.posts (title, slug, category, excerpt, cover_url, body, published, published_at)
values
  (
    'New Updates on Innago''s Maintenance Module',
    'new-updates-on-innagos-maintenance-module',
    'Tools',
    'A short look at how maintenance software can keep repair requests, photos, and vendor updates in one place.',
    'assets/img/building.jpg',
    E'Maintenance is one of the busiest parts of managing a rental. A clear request process helps owners, tenants, and vendors stay on the same page.\n\nGood property management software lets a tenant describe the problem, add photos, and follow the status of the work. It also gives the owner a record of what was reported and when.\n\nBefore you change tools, list the tasks your team repeats each week. Then check that the new system handles those tasks without extra steps. A simple process that people use is better than a complex one they avoid.\n\nThis article is general information, not legal or accounting advice.',
    true,
    '2025-02-19T12:00:00Z'
  ),
  (
    'Why You Should Require a 60-Day Notice of Non-Renewal',
    'why-you-should-require-a-60-day-notice-of-non-renewal',
    'Owner Tips',
    'Early notice gives owners time to plan turns, updates, and the next lease without lost rent.',
    'assets/img/interior.webp',
    E'A lease should say how much notice a tenant must give before moving out. Sixty days is a common choice for owners who want time to prepare.\n\nWith early notice, you can schedule repairs, order materials, and market the home before the current lease ends. That can shorten the gap between tenants.\n\nPut the rule in writing and explain it at move-in. Send a friendly reminder before the notice window opens. Clear dates prevent most disputes.\n\nRules differ by state and lease type. Check your local rules and talk to a qualified professional before you change a lease.',
    true,
    '2025-02-25T12:00:00Z'
  ),
  (
    '7 Reasons to Rent Instead of Buy Furniture for Your Apartment',
    '7-reasons-to-rent-instead-of-buy-furniture-for-your-apartment',
    'Renting',
    'Furniture rental can suit short leases, small budgets, and plans that may change.',
    'assets/img/interior.webp',
    E'A new apartment often needs furniture fast. Buying everything at once can be costly, mainly when the lease is short.\n\nRenting furniture can spread the cost over time and reduce the work of moving. It can also help when your next home is smaller or in another city.\n\nBefore you decide, compare the total cost of renting with buying used items. Check delivery, assembly, and return fees. Read the contract and confirm what happens if you move early.\n\nThis article is general information. Your budget and lease terms should guide the choice.',
    true,
    '2025-03-30T12:00:00Z'
  )
on conflict (slug) do nothing;
