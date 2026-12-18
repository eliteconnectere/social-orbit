export const pricingConfig = {
  currency: "NGN",
  services: {
    profile_discovery: {
      name: "TikTok Profile Discovery",
      baseQuantity: 450,
      basePrice: 1200,
      urlLabel: "TikTok profile URL",
      urlPlaceholder: "https://www.tiktok.com/@username",
      discounts: [
        { minQuantity: 450, percent: 0 },
        { minQuantity: 1000, percent: 5 },
        { minQuantity: 2500, percent: 10 },
        { minQuantity: 4500, percent: 100 / 6 }
      ]
    },
    video_reach: {
      name: "Video Reach Promotion",
      urlLabel: "TikTok video URL",
      urlPlaceholder: "https://www.tiktok.com/@username/video/...",
      quoteOnly: true
    },
    engagement_strategy: {
      name: "Engagement Strategy",
      urlLabel: "TikTok profile or video URL",
      urlPlaceholder: "Paste your public TikTok profile or video link",
      quoteOnly: true
    }
  }
};

export function calculatePrice(service, quantity) {
  const config = pricingConfig.services[service];
  if (!config || config.quoteOnly) {
    throw new Error("This service requires a custom quote.");
  }
  if (!Number.isInteger(quantity) || quantity < config.baseQuantity) {
    throw new Error(`Minimum quantity is ${config.baseQuantity.toLocaleString("en-NG")}.`);
  }

  const unitPrice = config.basePrice / config.baseQuantity;
  const basePrice = unitPrice * quantity;
  const tier = [...config.discounts].reverse().find(item => quantity >= item.minQuantity);
  const discountPercent = tier?.percent ?? 0;
  const rawDiscount = basePrice * discountPercent / 100;
  const discountAmount = Math.round(rawDiscount);
  const totalPrice = Math.round(basePrice - rawDiscount);

  return {
    quantity,
    unitPrice: Number(unitPrice.toFixed(4)),
    basePrice: Math.round(basePrice),
    discountPercent: Number(discountPercent.toFixed(2)),
    discountAmount,
    totalPrice,
    currency: "NGN"
  };
}
