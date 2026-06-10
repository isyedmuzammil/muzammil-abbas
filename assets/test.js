/*
  Test Grid - handles popup open/close, variant rendering,
  and add to cart including the special Black+Medium rule
*/

(() => {
  'use strict';

  // grab all the DOM elements we need once at the top
  const overlay       = document.getElementById('product-popup-overlay');
  const popup         = document.getElementById('product-popup');
  const closeBtn      = document.getElementById('popup-close-btn');
  const popupImage    = document.getElementById('popup-product-image');
  const popupTitle    = document.getElementById('popup-product-title');
  const popupPrice    = document.getElementById('popup-product-price');
  const popupDesc     = document.getElementById('popup-product-desc');
  const popupVariants = document.getElementById('popup-variants');
  const atcBtn        = document.getElementById('popup-atc-btn');
  const feedback      = document.getElementById('popup-feedback');

  // these three track what product/variant is currently open
  let currentProduct    = null;
  let selectedVariantId = null;
  let selectedOptions   = {};

  /*
    Shopify sometimes returns options as objects {name, position, values}
    and sometimes as plain strings — this handles both cases
  */
  const getOptionName = (option) =>
    typeof option === 'object' && option !== null ? option.name : String(option);

  // converts Shopify's price-in-cents to a readable string like "70,00€"
  const formatMoney = (cents) =>
    (cents / 100).toFixed(2).replace('.', ',') + '€';

  // shows a green/red message under the ATC button for 3.5 seconds
  const showFeedback = (message, type) => {
    feedback.textContent = message;
    feedback.className   = `test-grid__popup-feedback is-${type}`;
    feedback.hidden      = false;
    setTimeout(() => { feedback.hidden = true; }, 3500);
  };

  // fetches full product data from Shopify's storefront JSON endpoint
  const fetchProduct = async (handle) => {
    const res = await fetch(`/products/${handle}.js`);
    if (!res.ok) throw new Error(`Failed to fetch: ${handle}`);
    return res.json();
  };

  /*
    Looks through all variants to find one that matches every
    currently selected option. Returns null if anything is missing.
  */
  const resolveVariant = () => {
    if (!currentProduct) return null;

    const optionNames = currentProduct.options.map(getOptionName);

    // make sure every option group has been selected before trying to match
    const allSelected = optionNames.every((name) => selectedOptions[name] !== undefined);
    if (!allSelected) return null;

    return currentProduct.variants.find((variant) =>
      optionNames.every((name, idx) => variant.options[idx] === selectedOptions[name])
    ) || null;
  };

  /*
    After any selection change, re-check if a valid variant exists
    and update the price/image/ATC button accordingly
  */
  const syncAtcButton = () => {
    const variant     = resolveVariant();
    selectedVariantId = variant ? variant.id : null;

    if (variant) {
      popupPrice.textContent = formatMoney(variant.price);

      // swap the image if this variant has its own photo
      if (variant.featured_image) {
        popupImage.src = variant.featured_image.src;
        popupImage.alt = variant.featured_image.alt || currentProduct.title;
      }
    }

    // only disable ATC if we couldn't find a matching available variant
    atcBtn.disabled = !variant || !variant.available;
  };

  /*
    Tries to guess a matching CSS color for a given color name string.
    Used to draw the left border on color buttons.
    Falls back to #ccc if no match found.
  */
  const resolveColorValue = (colorName) => {
    const map = {
      black:  '#000000',
      white:  '#ffffff',
      blue:   '#2563eb',
      red:    '#dc2626',
      grey:   '#9ca3af',
      gray:   '#9ca3af',
      green:  '#16a34a',
      yellow: '#facc15',
      pink:   '#ec4899',
      purple: '#9333ea',
      orange: '#f97316',
      brown:  '#92400e',
      navy:   '#1e3a5f',
    };
    return map[colorName.toLowerCase().trim()] || '#cccccc';
  };

  /*
    Builds the variant UI. Figma order is: Color first, then Size.
    - Color: horizontal bordered boxes with a left color-strip
    - Size: full-width dropdown select
    We sort options so Color always comes before Size.
  */
  const renderVariants = () => {
    popupVariants.innerHTML = '';

    // sort so Color appears above Size, matching the Figma design
    const sortedOptions = [...currentProduct.options].sort((a, b) => {
      const nameA = getOptionName(a).toLowerCase();
      const nameB = getOptionName(b).toLowerCase();
      if (nameA === 'color') return -1;
      if (nameB === 'color') return 1;
      if (nameA === 'size')  return 1;
      if (nameB === 'size')  return -1;
      return 0;
    });

    sortedOptions.forEach((rawOption) => {
      // find this option's original index so we read the right variant.options[idx]
      const optionIndex = currentProduct.options.findIndex(
        (o) => getOptionName(o) === getOptionName(rawOption)
      );
      const optionName = getOptionName(rawOption);

      // unique values for this option across all variants
      const values = [...new Set(
        currentProduct.variants.map((v) => v.options[optionIndex])
      )];

      const isSize  = optionName.toLowerCase() === 'size';
      const isColor = optionName.toLowerCase() === 'color';

      // wrapper div for this option group
      const group = document.createElement('div');
      group.className = 'test-grid__variant-group';
      group.dataset.optionName = optionName;

      // label above the options e.g. "Color" or "Size"
      const label = document.createElement('span');
      label.className   = 'test-grid__variant-label';
      label.textContent = optionName;
      group.appendChild(label);

      if (isSize) {
        // SIZE: render as a dropdown so user can pick from a list
        const select = document.createElement('select');
        select.className          = 'test-grid__variant-select--size';
        select.dataset.optionName = optionName;

        // placeholder shown before a size is chosen
        const placeholder = document.createElement('option');
        placeholder.value       = '';
        placeholder.textContent = 'Choose your size';
        placeholder.disabled    = true;
        placeholder.selected    = selectedOptions[optionName] === undefined;
        select.appendChild(placeholder);

        values.forEach((value) => {
          const opt = document.createElement('option');
          opt.value       = value;
          opt.textContent = value;

          // grey out sizes that have no available variants
          const hasAvailable = currentProduct.variants.some(
            (v) => v.options[optionIndex] === value && v.available
          );
          if (!hasAvailable) opt.disabled = true;

          // pre-select whatever the default variant uses
          if (selectedOptions[optionName] === value) opt.selected = true;

          select.appendChild(opt);
        });

        // when user picks a size, update state and re-check ATC
        select.addEventListener('change', () => {
          if (select.value) {
            selectedOptions[optionName] = select.value;
            syncAtcButton();
          }
        });

        group.appendChild(select);

      } else {
        // COLOR (and any other option type): render as side-by-side boxes
        const row = document.createElement('div');
        row.className = isColor
          ? 'test-grid__variant-options--color'
          : 'test-grid__variant-options';

        values.forEach((value) => {
          const btn = document.createElement('button');
          btn.type      = 'button';
          btn.className = isColor
            ? 'test-grid__variant-btn--color'
            : 'test-grid__variant-btn';
          btn.textContent         = value;
          btn.dataset.optionName  = optionName;
          btn.dataset.optionValue = value;

          // for color buttons: add a left border strip that matches the actual color
          if (isColor) {
            const colorHex = resolveColorValue(value);
            btn.style.borderLeft = `4px solid ${colorHex}`;
          }

          // highlight the pre-selected option
          if (selectedOptions[optionName] === value) {
            btn.classList.add('is-selected');
          }

          // disable options that have no available variants at all
          const hasAvailable = currentProduct.variants.some(
            (v) => v.options[optionIndex] === value && v.available
          );
          if (!hasAvailable) btn.disabled = true;

          btn.addEventListener('click', () => onOptionClick(optionName, value));
          row.appendChild(btn);
        });

        group.appendChild(row);
      }

      popupVariants.appendChild(group);
    });
  };

  /*
    Called when user clicks a color/option button.
    Only updates the group that was clicked — other groups stay as-is.
  */
  const onOptionClick = (optionName, optionValue) => {
    selectedOptions[optionName] = optionValue;

    // find just this group's buttons and update their selected state
    const group = popupVariants.querySelector(
      `.test-grid__variant-group[data-option-name="${optionName}"]`
    );
    if (group) {
      group.querySelectorAll('.test-grid__variant-btn--color, .test-grid__variant-btn').forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.optionValue === optionValue);
      });
    }

    syncAtcButton();
  };

  /*
    Fills the popup with data from the fetched product.
    Pre-selects every option from the first available variant
    so the ATC button starts enabled.
  */
  const populatePopup = (product) => {
    currentProduct = product;

    // prefer first available variant; fall back to first variant if all sold out
    const defaultVariant =
      product.variants.find((v) => v.available) || product.variants[0];

    selectedVariantId = defaultVariant.id;
    selectedOptions   = {};

    // pre-fill every option so resolveVariant() works immediately
    product.options.forEach((rawOption, i) => {
      selectedOptions[getOptionName(rawOption)] = defaultVariant.options[i];
    });

    popupTitle.textContent = product.title;
    popupPrice.textContent = formatMoney(defaultVariant.price);

    // strip HTML tags from description before displaying
    popupDesc.textContent = product.description
      ? product.description.replace(/<[^>]+>/g, '').trim()
      : '';

    // use variant-specific image if available, otherwise product featured image
    popupImage.src = defaultVariant.featured_image
      ? defaultVariant.featured_image.src
      : (product.featured_image || '');
    popupImage.alt = product.title;

    renderVariants();

    atcBtn.disabled = !defaultVariant.available;
    feedback.hidden = true;
  };

  // sends items to the Shopify cart using the AJAX API
  const addToCart = async (items) => {
    const res = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.description || 'Could not add to cart');
    }
    return res.json();
  };

  /*
    Searches for "Soft Winter Jacket" using Shopify's suggest API
    and returns its first available variant ID.
    Returns null silently if the product isn't found.
  */
  const findSoftWinterJacketVariantId = async () => {
    try {
      const res  = await fetch(
        '/search/suggest.json?q=Soft+Winter+Jacket&resources[type]=product&resources[limit]=5'
      );
      const data = await res.json();
      const products = data?.resources?.results?.products || [];

      const jacket = products.find((p) =>
        p.title.toLowerCase().includes('soft winter jacket')
      );
      if (!jacket) return null;

      const full      = await fetchProduct(jacket.handle);
      const available = full.variants.find((v) => v.available);
      return available ? available.id : (full.variants[0]?.id || null);
    } catch {
      // don't block the main cart add if this search fails
      return null;
    }
  };

  /*
    Special business rule: if the user picks Black color AND Medium size,
    the Soft Winter Jacket must also be added to the cart automatically
  */
  const isBlackAndMedium = () => {
    const values = Object.values(selectedOptions).map((v) => v.toLowerCase().trim());
    return values.includes('black') && (values.includes('medium') || values.includes('m'));
  };

  // handles the ADD TO CART button click
  atcBtn.addEventListener('click', async () => {
    if (!selectedVariantId) return;

    atcBtn.disabled    = true;
    atcBtn.textContent = 'ADDING...';

    try {
      const itemsToAdd = [{ id: selectedVariantId, quantity: 1 }];

      // check the special rule before sending to cart
      if (isBlackAndMedium()) {
        const jacketId = await findSoftWinterJacketVariantId();
        if (jacketId) itemsToAdd.push({ id: jacketId, quantity: 1 });
      }

      await addToCart(itemsToAdd);

      showFeedback(
        itemsToAdd.length > 1
          ? 'Added to cart! Soft Winter Jacket also added 🧥'
          : 'Added to cart!',
        'success'
      );

      // tell the theme's cart drawer to refresh its count
      document.dispatchEvent(new CustomEvent('cart:refresh'));

    } catch (err) {
      showFeedback(err.message || 'Something went wrong.', 'error');
    } finally {
      atcBtn.textContent = 'ADD TO CART →';
      syncAtcButton();
    }
  });

  // opens the popup: shows loading state immediately then fetches product data
  const openPopup = async (item) => {
    const handle = item.dataset.productHandle;
    if (!handle) return;

    // reset everything to a clean loading state before fetching
    popupTitle.textContent  = 'Loading...';
    popupPrice.textContent  = '';
    popupDesc.textContent   = '';
    popupVariants.innerHTML = '';
    popupImage.src          = '';
    atcBtn.disabled         = true;
    feedback.hidden         = true;

    overlay.hidden               = false;
    document.body.style.overflow = 'hidden'; // prevent page scroll while popup is open

    try {
      const product = await fetchProduct(handle);
      populatePopup(product);
    } catch {
      popupTitle.textContent = 'Error loading product.';
      showFeedback('Could not load product data.', 'error');
    }
  };

  // closes the popup and restores normal page scrolling
  const closePopup = () => {
    overlay.hidden               = true;
    document.body.style.overflow = '';
    currentProduct    = null;
    selectedVariantId = null;
    selectedOptions   = {};
  };

  // attach click + keyboard events to every grid item
  document.querySelectorAll('.test-grid__item[data-product-handle]').forEach((item) => {
    item.addEventListener('click', () => openPopup(item));

    // allow keyboard users to open popup with Enter or Space
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPopup(item);
      }
    });
  });

  closeBtn.addEventListener('click', closePopup);

  // clicking the dark overlay outside the popup closes it
  overlay.addEventListener('click', (e) => {
    if (!popup.contains(e.target)) closePopup();
  });

  // Escape key closes the popup for keyboard accessibility
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlay.hidden) closePopup();
  });

})();