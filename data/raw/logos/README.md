# Bank logos (originals)

Official lender logos, downloaded from each bank's own website for **nominative
use** — identifying the real banks the mortgage "send to bank" feature contacts.
These are the ORIGINALS as downloaded; web-served copies live in
`packages/web/public/banks/<id>.<ext>` (Vite copies them into the build, served
at `/banks/<id>.svg|png`). `BankLogo` uses the real file when present and falls
back to a brand emblem otherwise.

| id | file | source (bank's own site) |
|----|------|--------------------------|
| mizrahi | `mizrahi.svg` | mizrahi-tefahot.co.il |
| leumi | `leumi.png` | leumi.co.il |
| hapoalim | `hapoalim.svg` | bankhapoalim.co.il |
| discount | `discount.svg` | discountbank.co.il |
| mercantile | `mercantile.png` | mercantile.co.il |
| beinleumi | _missing_ | fibi.co.il — asset not fetchable here; drop a file in to enable |
| jerusalem | _missing_ | bankjerusalem.co.il — asset not fetchable here; drop a file in to enable |

## To add a missing logo

Drop a transparent `<id>.svg` (preferred) or `<id>.png` into
`packages/web/public/banks/`, then rebuild the web app. No code change needed —
`BankLogo` tries `/banks/<id>.svg` then `/banks/<id>.png`, then the emblem.
