sections/header.liquid — site header with custom top bar (desktop: logo + description + button; mobile: hamburger + logo + dropdown panel), hides default Shopify header row when custom bar is active

sections/test-banner.liquid — gift guide hero section with full-width top image and left text + right image on desktop, heading above bg-image with button overlay on mobile

sections/test-grid.liquid — 3×2 product grid (2×2 mobile) with customizable heading, clicking any product opens a popup with dynamic variants and add to cart

assets/test.js — all popup logic: fetches product JSON, renders color buttons and size dropdowns, resolves variants, handles add to cart including the auto-add Soft Winter Jacket rule for Black + Medium

assets/test.css — all styles for the banner, grid, and popup across desktop and mobile breakpoints

templates/page.gift-guide-test.json — page template that wires up the banner, sustainability text strip, and product grid sections in order
